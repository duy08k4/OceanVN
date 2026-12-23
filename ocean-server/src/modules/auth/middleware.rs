use std::{
    convert::Infallible,
    future::Future,
    pin::Pin,
    task::{Context, Poll},
};

use axum::{
    Json,
    extract::Request,
    http::{
        HeaderMap, Method, StatusCode,
        header::{AUTHORIZATION, COOKIE, ORIGIN, REFERER},
    },
    response::{IntoResponse, Response},
};
use jsonwebtoken::{DecodingKey, Validation, decode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::FromRow;
use tower::{Layer, Service};

use crate::{
    config::{
        r#enum::{AccountStatus, UserRole},
        state::AppState,
    },
    middleware::cors::collect_allowed_origins,
};

/// Authenticated user context attached to request extensions by `require_auth()`.
#[derive(Debug, Clone)]
pub struct AuthUser {
    pub account_id: String,
    pub user_id: String,
    pub role: Option<UserRole>,
    pub permissions: Vec<String>,
    pub must_change_password: bool,
}

impl AuthUser {
    /// Returns `true` if the user holds a full-access role (`LeadDeveloper`/`Superadmin`)
    /// or one of `allowed_roles`.
    pub fn has_any_role(&self, allowed_roles: &[UserRole]) -> bool {
        match self.role {
            Some(role) if role.is_full_access() => true,
            Some(role) => allowed_roles.contains(&role),
            None => false,
        }
    }

    /// Returns `true` if the user holds a full-access role or a matching permission
    /// (supporting exact match, `*`, and `<resource>:*` / `<resource>.*` wildcards).
    pub fn has_permission(&self, required: &str) -> bool {
        if self.role.is_some_and(UserRole::is_full_access) {
            return true;
        }
        self.permissions
            .iter()
            .any(|granted| permission_matches(granted, required))
    }

    /// Returns `true` if the user satisfies every permission in `required`.
    pub fn has_all_permissions(&self, required: &[&str]) -> bool {
        if self.role.is_some_and(UserRole::is_full_access) {
            return true;
        }
        required.iter().all(|perm| self.has_permission(perm))
    }

    /// Returns `true` if the user satisfies at least one permission in `required`.
    pub fn has_any_permission(&self, required: &[&str]) -> bool {
        if self.role.is_some_and(UserRole::is_full_access) {
            return true;
        }
        required.iter().any(|perm| self.has_permission(perm))
    }
}

fn forbidden_json(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::FORBIDDEN, Json(json!({ "message": message })))
}

/// Validates role hierarchy before modifying a user's account, role, or permissions.
pub fn ensure_role_hierarchy_guard(
    actor_role: Option<UserRole>,
    target_role: Option<UserRole>,
    new_role: Option<UserRole>,
) -> Result<(), (StatusCode, Json<Value>)> {
    if new_role == Some(UserRole::LeadDeveloper) {
        return Err(forbidden_json(
            "Lead developer role cannot be assigned through the admin API",
        ));
    }

    let Some(actor) = actor_role else {
        return Err(forbidden_json("Insufficient role permissions"));
    };

    if target_role == Some(UserRole::LeadDeveloper) && actor != UserRole::LeadDeveloper {
        return Err(forbidden_json(
            "Only lead developer can modify a lead developer account",
        ));
    }

    let involves_superadmin =
        target_role == Some(UserRole::Superadmin) || new_role == Some(UserRole::Superadmin);
    if involves_superadmin && !actor.is_full_access() {
        return Err(forbidden_json(
            "Only lead developer or superadmin can modify or assign a superadmin account",
        ));
    }

    if !actor.is_full_access() {
        if target_role.is_some_and(|role| role.rank() > actor.rank()) {
            return Err(forbidden_json("Cannot modify a user with a higher role"));
        }
        if new_role.is_some_and(|role| role.rank() > actor.rank()) {
            return Err(forbidden_json("Cannot assign a role higher than your own"));
        }
    }

    Ok(())
}

#[derive(Serialize, Deserialize)]
pub(super) struct AccessTokenClaims {
    pub(super) sub: String,
    pub(super) token_type: String,
    pub(super) exp: u64,
}

#[derive(FromRow)]
struct AuthUserRow {
    account_id: String,
    status: AccountStatus,
    must_change_password: bool,
    user_id: String,
    role: Option<UserRole>,
    user_permissions: Vec<String>,
    group_permissions: Vec<String>,
}

fn error_response(status: StatusCode, message: &str) -> Response {
    (status, Json(json!({ "message": message }))).into_response()
}

enum AuthTokenSource {
    Bearer(String),
    Cookie(String),
}

fn extract_bearer_token(req: &Request) -> Option<&str> {
    let header_value = req.headers().get(AUTHORIZATION)?.to_str().ok()?;
    let (scheme, token) = header_value.split_once(' ')?;
    if !scheme.eq_ignore_ascii_case("bearer") {
        return None;
    }
    let token = token.trim();
    if token.is_empty() { None } else { Some(token) }
}

fn extract_cookie_value(headers: &HeaderMap, target_name: &str) -> Option<String> {
    for header_val in headers.get_all(COOKIE) {
        let Ok(raw) = header_val.to_str() else {
            continue;
        };
        for pair in raw.split(';') {
            let trimmed = pair.trim();
            if let Some((name, val)) = trimmed.split_once('=')
                && name.trim() == target_name
            {
                let token = val.trim();
                if !token.is_empty() {
                    return Some(token.to_string());
                }
            }
        }
    }
    None
}

fn extract_origin_from_referer(referer: &str) -> Option<String> {
    let trimmed = referer.trim();
    let scheme_end = trimmed.find("://")?;
    let after_scheme = &trimmed[scheme_end + 3..];
    let host_end = after_scheme
        .find(['/', '?', '#'])
        .unwrap_or(after_scheme.len());
    if host_end == 0 {
        return None;
    }
    Some(trimmed[..scheme_end + 3 + host_end].to_string())
}

fn extract_request_origin(headers: &HeaderMap) -> Option<String> {
    if let Some(origin_val) = headers.get(ORIGIN)
        && let Ok(raw) = origin_val.to_str()
    {
        let normalized = raw.trim().trim_end_matches('/');
        if !normalized.is_empty() {
            return Some(normalized.to_string());
        }
    }

    if let Some(referer_val) = headers.get(REFERER)
        && let Ok(raw) = referer_val.to_str()
    {
        return extract_origin_from_referer(raw);
    }

    None
}

pub(super) fn verify_cookie_origin_with_env(
    headers: &HeaderMap,
    fe_local: Option<&str>,
    fe_production: Option<&str>,
    extra_origins: Option<&str>,
) -> bool {
    let Some(req_origin) = extract_request_origin(headers) else {
        return true;
    };
    if req_origin.eq_ignore_ascii_case("null") {
        return false;
    }

    let allowed = collect_allowed_origins(fe_local, fe_production, extra_origins);
    if allowed.is_empty() {
        return false;
    }

    allowed
        .iter()
        .any(|item| item.to_str().ok() == Some(req_origin.as_str()))
}

pub(super) fn verify_cookie_origin(headers: &HeaderMap) -> bool {
    let fe_local = std::env::var("FE_LOCAL").ok();
    let fe_production = std::env::var("FE_PRODUCTION").ok();
    let extra_origins = std::env::var("CORS_ALLOWED_ORIGINS").ok();
    verify_cookie_origin_with_env(
        headers,
        fe_local.as_deref(),
        fe_production.as_deref(),
        extra_origins.as_deref(),
    )
}

fn extract_auth_token(req: &Request) -> Option<AuthTokenSource> {
    if let Some(bearer) = extract_bearer_token(req) {
        return Some(AuthTokenSource::Bearer(bearer.to_string()));
    }
    extract_cookie_value(req.headers(), "access_token").map(AuthTokenSource::Cookie)
}

pub(super) fn decode_access_token(token: &str, secret_key: &str) -> Option<AccessTokenClaims> {
    let decoding_key = DecodingKey::from_secret(secret_key.as_bytes()).ok()?;
    let claims = decode::<AccessTokenClaims>(token, &decoding_key, &Validation::default())
        .ok()?
        .claims;
    if claims.token_type != "access" {
        return None;
    }
    Some(claims)
}

pub(super) fn resolve_effective_permissions(
    user_permissions: Vec<String>,
    group_permissions: Vec<String>,
) -> Vec<String> {
    let mut effective = group_permissions;
    for perm in user_permissions {
        if !effective.contains(&perm) {
            effective.push(perm);
        }
    }
    effective
}

pub(super) fn permission_matches(granted: &str, required: &str) -> bool {
    if granted == "*" || granted == required {
        return true;
    }
    if granted.ends_with(":*") || granted.ends_with(".*") {
        let prefix = &granted[..granted.len() - 1];
        return required.starts_with(prefix);
    }
    false
}

async fn authenticate_request(state: &AppState, req: &mut Request) -> Result<(), Response> {
    let claims = {
        let Some(token_source) = extract_auth_token(req) else {
            return Err(error_response(
                StatusCode::UNAUTHORIZED,
                "Missing or invalid Authorization header",
            ));
        };

        let token = match &token_source {
            AuthTokenSource::Bearer(t) => t.as_str(),
            AuthTokenSource::Cookie(t) => {
                if matches!(
                    *req.method(),
                    Method::POST | Method::PUT | Method::PATCH | Method::DELETE
                ) && !verify_cookie_origin(req.headers())
                {
                    return Err(error_response(
                        StatusCode::FORBIDDEN,
                        "Invalid request origin",
                    ));
                }
                t.as_str()
            }
        };

        let Some(claims) = decode_access_token(token, &state.jwt_secret) else {
            return Err(error_response(
                StatusCode::UNAUTHORIZED,
                "Invalid or expired access token",
            ));
        };

        claims
    };

    let row = sqlx::query_as::<_, AuthUserRow>(
        r#"
        SELECT
            a.id::text AS account_id,
            a.status AS status,
            a.must_change_password AS must_change_password,
            u.id::text AS user_id,
            u.role AS role,
            COALESCE(up.permissions, '{}') AS user_permissions,
            COALESCE(pg.permissions, '{}') AS group_permissions
        FROM accounts a
        INNER JOIN users u ON u.account_id = a.id
        LEFT JOIN user_permissions up ON up.user_id = u.id
        LEFT JOIN permission_groups pg ON pg.id = up.group_id
        WHERE a.id = $1::uuid
        LIMIT 1
        "#,
    )
    .bind(&claims.sub)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        if let Some(db_err) = e.as_database_error()
            && db_err.code().as_deref() == Some("22P02")
        {
            return error_response(StatusCode::UNAUTHORIZED, "Invalid access token subject");
        }
        eprintln!("Failed to query authenticated user: {e:?}");
        error_response(StatusCode::INTERNAL_SERVER_ERROR, "Internal server error")
    })?;

    let Some(row) = row else {
        return Err(error_response(
            StatusCode::UNAUTHORIZED,
            "Account or user profile not found",
        ));
    };

    match row.status {
        AccountStatus::Blocked => {
            return Err(error_response(StatusCode::FORBIDDEN, "Account is blocked"));
        }
        AccountStatus::PendingVerification => {
            return Err(error_response(
                StatusCode::FORBIDDEN,
                "Account is pending verification",
            ));
        }
        AccountStatus::Active => {}
    }

    let permissions =
        resolve_effective_permissions(row.user_permissions, row.group_permissions);

    req.extensions_mut().insert(AuthUser {
        account_id: row.account_id,
        user_id: row.user_id,
        role: row.role,
        permissions,
        must_change_password: row.must_change_password,
    });

    Ok(())
}

/// 1. Authentication middleware layer:
/// Verifies the Bearer access JWT, checks that the account exists, is `active`,
/// has a linked `users` record, and loads effective permissions into `AuthUser`.
#[derive(Clone, Copy)]
pub struct AuthLayer;

/// Creates an authentication middleware layer. Requires `Extension<AppState>` on the router.
pub fn require_auth() -> AuthLayer {
    AuthLayer
}

impl<S> Layer<S> for AuthLayer {
    type Service = AuthMiddleware<S>;

    fn layer(&self, inner: S) -> Self::Service {
        AuthMiddleware { inner }
    }
}

#[derive(Clone)]
pub struct AuthMiddleware<S> {
    inner: S,
}

impl<S> Service<Request> for AuthMiddleware<S>
where
    S: Service<Request, Response = Response, Error = Infallible> + Clone + Send + 'static,
    S::Future: Send + 'static,
{
    type Response = Response;
    type Error = Infallible;
    type Future = Pin<Box<dyn Future<Output = Result<Self::Response, Self::Error>> + Send>>;

    fn poll_ready(&mut self, cx: &mut Context<'_>) -> Poll<Result<(), Self::Error>> {
        self.inner.poll_ready(cx)
    }

    fn call(&mut self, mut req: Request) -> Self::Future {
        let state = req.extensions().get::<AppState>().cloned();
        let mut inner = self.inner.clone();

        Box::pin(async move {
            let Some(state) = state else {
                eprintln!("Missing AppState extension in AuthMiddleware");
                return Ok(error_response(
                    StatusCode::INTERNAL_SERVER_ERROR,
                    "Internal server error",
                ));
            };

            if let Err(err_resp) = authenticate_request(&state, &mut req).await {
                return Ok(err_resp);
            }

            inner.call(req).await
        })
    }
}

/// 2. Role authorization middleware layer:
///
/// Allows full-access roles (`LeadDeveloper`, `Superadmin`) by default or any user whose role is in `allowed_roles`.
#[derive(Clone, Copy)]
pub struct RoleLayer {
    allowed_roles: &'static [UserRole],
}

/// Creates a role-checking middleware layer for routes already protected by `require_auth()`.
pub fn require_roles(allowed_roles: &'static [UserRole]) -> RoleLayer {
    RoleLayer { allowed_roles }
}

impl<S> Layer<S> for RoleLayer {
    type Service = RoleMiddleware<S>;

    fn layer(&self, inner: S) -> Self::Service {
        RoleMiddleware {
            inner,
            allowed_roles: self.allowed_roles,
        }
    }
}

#[derive(Clone)]
pub struct RoleMiddleware<S> {
    inner: S,
    allowed_roles: &'static [UserRole],
}

impl<S> Service<Request> for RoleMiddleware<S>
where
    S: Service<Request, Response = Response, Error = Infallible> + Clone + Send + 'static,
    S::Future: Send + 'static,
{
    type Response = Response;
    type Error = Infallible;
    type Future = Pin<Box<dyn Future<Output = Result<Self::Response, Self::Error>> + Send>>;

    fn poll_ready(&mut self, cx: &mut Context<'_>) -> Poll<Result<(), Self::Error>> {
        self.inner.poll_ready(cx)
    }

    fn call(&mut self, req: Request) -> Self::Future {
        let allowed_roles = self.allowed_roles;
        let auth_user = req.extensions().get::<AuthUser>().cloned();
        let mut inner = self.inner.clone();

        Box::pin(async move {
            let Some(user) = auth_user else {
                return Ok(error_response(
                    StatusCode::UNAUTHORIZED,
                    "Authentication required",
                ));
            };

            if user.must_change_password {
                return Ok(error_response(
                    StatusCode::FORBIDDEN,
                    "Password change required before accessing this resource",
                ));
            }

            if !user.has_any_role(allowed_roles) {
                return Ok(error_response(
                    StatusCode::FORBIDDEN,
                    "Insufficient role permissions",
                ));
            }

            inner.call(req).await
        })
    }
}

/// Matching mode for permission middleware checks.
#[derive(Clone, Copy)]
enum PermissionMatchMode {
    All,
    Any,
}

/// 3. Permission authorization middleware layer:
/// Checks effective permissions on `AuthUser` (with `Superadmin` bypass).
#[derive(Clone, Copy)]
pub struct PermissionLayer {
    required_permissions: &'static [&'static str],
    mode: PermissionMatchMode,
}

/// Requires the authenticated user to possess ALL specified permissions.
pub fn require_permissions(required_permissions: &'static [&'static str]) -> PermissionLayer {
    PermissionLayer {
        required_permissions,
        mode: PermissionMatchMode::All,
    }
}

/// Requires the authenticated user to possess AT LEAST ONE of the specified permissions.
pub fn require_any_permissions(required_permissions: &'static [&'static str]) -> PermissionLayer {
    PermissionLayer {
        required_permissions,
        mode: PermissionMatchMode::Any,
    }
}

impl<S> Layer<S> for PermissionLayer {
    type Service = PermissionMiddleware<S>;

    fn layer(&self, inner: S) -> Self::Service {
        PermissionMiddleware {
            inner,
            required_permissions: self.required_permissions,
            mode: self.mode,
        }
    }
}

#[derive(Clone)]
pub struct PermissionMiddleware<S> {
    inner: S,
    required_permissions: &'static [&'static str],
    mode: PermissionMatchMode,
}

impl<S> Service<Request> for PermissionMiddleware<S>
where
    S: Service<Request, Response = Response, Error = Infallible> + Clone + Send + 'static,
    S::Future: Send + 'static,
{
    type Response = Response;
    type Error = Infallible;
    type Future = Pin<Box<dyn Future<Output = Result<Self::Response, Self::Error>> + Send>>;

    fn poll_ready(&mut self, cx: &mut Context<'_>) -> Poll<Result<(), Self::Error>> {
        self.inner.poll_ready(cx)
    }

    fn call(&mut self, req: Request) -> Self::Future {
        let required = self.required_permissions;
        let mode = self.mode;
        let auth_user = req.extensions().get::<AuthUser>().cloned();
        let mut inner = self.inner.clone();

        Box::pin(async move {
            let Some(user) = auth_user else {
                return Ok(error_response(
                    StatusCode::UNAUTHORIZED,
                    "Authentication required",
                ));
            };

            if user.must_change_password {
                return Ok(error_response(
                    StatusCode::FORBIDDEN,
                    "Password change required before accessing this resource",
                ));
            }

            let authorized = match mode {
                PermissionMatchMode::All => user.has_all_permissions(required),
                PermissionMatchMode::Any => user.has_any_permission(required),
            };

            if !authorized {
                return Ok(error_response(
                    StatusCode::FORBIDDEN,
                    "Insufficient permissions",
                ));
            }

            inner.call(req).await
        })
    }
}
