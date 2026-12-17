//  ================================================= Admin auth ====================================================

use std::time::{SystemTime, UNIX_EPOCH};

use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use axum::{
    Json,
    extract::{Extension, State},
    http::StatusCode,
};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use jsonwebtoken::{DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::FromRow;

use crate::{
    config::{
        r#enum::{AccountStatus, UserRole, UserSex},
        state::AppState,
    },
    modules::auth::{
        dto::{
            AdminRequestLogin, AdminRequestRegister, ChangePasswordRequest, UpdateMeRequest,
        },
        middleware::AuthUser,
    },
    utils::password_validation::validate_password,
};

const MAX_FAILED_LOGIN_ATTEMPTS: i32 = 5;

#[derive(FromRow)]
struct AccountLoginRow {
    id: String,
    password_hash: String,
    status: AccountStatus,
    is_locked: bool,
}

#[derive(FromRow)]
struct RefreshSessionRow {
    status: AccountStatus,
}

#[derive(Serialize, FromRow)]
struct UserProfileRow {
    id: String,
    account_id: String,
    name: String,
    email: Option<String>,
    phone: Option<String>,
    address: Option<String>,
    sex: Option<UserSex>,
    role: Option<UserRole>,
    avatar_media_id: Option<String>,
}

fn internal_server_error() -> (StatusCode, Json<Value>) {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "message": "Internal server error" })),
    )
}

pub(super) fn ensure_account_active(status: AccountStatus) -> Result<(), (StatusCode, Json<Value>)> {
    match status {
        AccountStatus::Blocked => Err((
            StatusCode::FORBIDDEN,
            Json(json!({ "message": "Account is blocked" })),
        )),
        AccountStatus::PendingVerification => Err((
            StatusCode::FORBIDDEN,
            Json(json!({ "message": "Account is pending verification" })),
        )),
        AccountStatus::Active => Ok(()),
    }
}

fn make_refresh_cookie(value: String, max_age: time::Duration) -> Cookie<'static> {
    let secure = std::env::var("COOKIE_SECURE")
        .map(|v| !v.eq_ignore_ascii_case("false"))
        .unwrap_or(true);
    let same_site = if secure { SameSite::None } else { SameSite::Lax };

    Cookie::build(("refresh_token", value))
        .http_only(true)
        .secure(secure)
        .same_site(same_site)
        .path("/")
        .max_age(max_age)
        .build()
}

fn build_refresh_cookie(refresh_token: String) -> Cookie<'static> {
    make_refresh_cookie(refresh_token, time::Duration::days(7))
}

fn clear_refresh_cookie() -> Cookie<'static> {
    make_refresh_cookie(String::new(), time::Duration::ZERO)
}

// Login
#[utoipa::path(
    post,
    path = "/auth/admin/login",
    tag = "Auth",
    summary = "Login admin account",
    request_body = AdminRequestLogin,
    responses(
        (status = 200, description = "Login successfully", content_type = "application/json", example = json!({ "message": "Login successfully", "access_token": "<jwt>" })),
        (status = 401, description = "Invalid email or password", content_type = "application/json", example = json!({ "message": "Invalid email or password" })),
        (status = 403, description = "Account is pending verification or blocked", content_type = "application/json", example = json!({ "message": "Account is blocked" })),
        (status = 429, description = "Account is temporarily locked", content_type = "application/json", example = json!({ "message": "Account is temporarily locked. Try again later" })),
        (status = 500, description = "Internal server error", content_type = "application/json", example = json!({ "message": "Internal server error" })),
    )
)]
#[axum::debug_handler]
pub async fn admin_login(
    State(state): State<AppState>,
    jar: CookieJar,
    Json(body): Json<AdminRequestLogin>,
) -> Result<(StatusCode, CookieJar, Json<Value>), (StatusCode, Json<Value>)> {
    let db = &state.db;
    let AdminRequestLogin { email, password } = body;
    let email = email.trim().to_string();

    // 1. Find account by email
    let account = sqlx::query_as::<_, AccountLoginRow>(
        "SELECT id::text, password_hash, status,
                (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked
         FROM accounts
         WHERE email = $1
         LIMIT 1",
    )
    .bind(&email)
    .fetch_optional(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query account: {e:?}");
        internal_server_error()
    })?;

    let Some(account) = account else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid email or password" })),
        ));
    };

    if account.is_locked {
        return Err((
            StatusCode::TOO_MANY_REQUESTS,
            Json(json!({ "message": "Account is temporarily locked. Try again later" })),
        ));
    }

    // 2. Verify password
    let parsed_hash = PasswordHash::new(&account.password_hash).map_err(|e| {
        eprintln!("Invalid stored password hash: {e:?}");
        internal_server_error()
    })?;

    if Argon2::default()
        .verify_password(password.as_bytes(), &parsed_hash)
        .is_err()
    {
        if let Err(e) = sqlx::query(
            "UPDATE accounts
             SET failed_login_attempts = failed_login_attempts + 1,
                 locked_until = CASE
                     WHEN failed_login_attempts + 1 >= $2 THEN NOW() + INTERVAL '15 minutes'
                     ELSE locked_until
                 END,
                 updated_at = NOW()
             WHERE id = $1::uuid",
        )
        .bind(&account.id)
        .bind(MAX_FAILED_LOGIN_ATTEMPTS)
        .execute(db)
        .await
        {
            eprintln!("Failed to record failed login attempt: {e:?}");
        }

        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid email or password" })),
        ));
    }

    // 3. Check account status
    ensure_account_active(account.status)?;

    // 4. Reset failed attempts and create auth session
    let mut tx = db.begin().await.map_err(|e| {
        eprintln!("Failed to start login transaction: {e:?}");
        internal_server_error()
    })?;

    sqlx::query(
        "UPDATE accounts
         SET failed_login_attempts = 0,
             locked_until = NULL,
             last_login_at = NOW(),
             updated_at = NOW()
         WHERE id = $1::uuid",
    )
    .bind(&account.id)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update last login: {e:?}");
        internal_server_error()
    })?;

    let session_id = sqlx::query_scalar::<_, String>(
        "INSERT INTO auth_sessions (account_id, token_family_id, last_used_at, expires_at)
         VALUES ($1::uuid, gen_random_uuid(), NOW(), NOW() + INTERVAL '7 days')
         RETURNING id::text",
    )
    .bind(&account.id)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to create auth session: {e:?}");
        internal_server_error()
    })?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit login transaction: {e:?}");
        internal_server_error()
    })?;

    // 5. Generate access & refresh tokens
    let tokens = generate_token(
        &state.jwt_secret,
        TokenParameter {
            account_id: &account.id,
            session_id: Some(&session_id),
            require_access_token_secs: Some(15 * 60),
            require_refresh_token_secs: Some(7 * 24 * 3600),
        },
    )?;

    let refresh_token = tokens.refresh_token.ok_or_else(internal_server_error)?;
    let access_token = tokens.access_token.ok_or_else(internal_server_error)?;

    // 6. Attach refresh token to HttpOnly cookie
    let jar = jar.add(build_refresh_cookie(refresh_token));

    Ok((
        StatusCode::OK,
        jar,
        Json(json!({
            "message": "Login successfully",
            "access_token": access_token,
        })),
    ))
}

// Refresh token
#[utoipa::path(
    post,
    path = "/auth/admin/refresh",
    tag = "Auth",
    summary = "Refresh access token using refresh_token cookie",
    responses(
        (status = 200, description = "Token refreshed successfully", content_type = "application/json", example = json!({ "message": "Token refreshed successfully", "access_token": "<jwt>" })),
        (status = 401, description = "Missing, invalid, or expired refresh token", content_type = "application/json", example = json!({ "message": "Invalid or expired refresh token" })),
        (status = 403, description = "Account is pending verification or blocked", content_type = "application/json", example = json!({ "message": "Account is blocked" })),
        (status = 500, description = "Internal server error", content_type = "application/json", example = json!({ "message": "Internal server error" })),
    )
)]
#[axum::debug_handler]
pub async fn admin_refresh(
    State(state): State<AppState>,
    jar: CookieJar,
) -> Result<(StatusCode, CookieJar, Json<Value>), (StatusCode, Json<Value>)> {
    // 1. Read refresh_token from cookie
    let Some(refresh_cookie) = jar.get("refresh_token") else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Missing refresh token" })),
        ));
    };

    // 2. Verify refresh token & ensure token_type == "refresh"
    let Some(claims) = decode_token(refresh_cookie.value(), &state.jwt_secret) else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid or expired refresh token" })),
        ));
    };

    if claims.token_type != "refresh" {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid token type" })),
        ));
    }

    let Some(session_id) = claims.sid.as_deref() else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid refresh session" })),
        ));
    };

    // 3. Ensure session is active/unrevoked and account is active
    let row = sqlx::query_as::<_, RefreshSessionRow>(
        "SELECT a.status
         FROM auth_sessions s
         INNER JOIN accounts a ON a.id = s.account_id
         WHERE s.id = $1::uuid
           AND s.account_id = $2::uuid
           AND s.revoked_at IS NULL
           AND s.expires_at > NOW()
           AND (a.password_changed_at IS NULL OR s.created_at >= a.password_changed_at)
         LIMIT 1",
    )
    .bind(session_id)
    .bind(&claims.sub)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        if let Some(db_err) = e.as_database_error()
            && db_err.code().as_deref() == Some("22P02")
        {
            return (
                StatusCode::UNAUTHORIZED,
                Json(json!({ "message": "Invalid refresh session" })),
            );
        }
        eprintln!("Failed to query refresh session: {e:?}");
        internal_server_error()
    })?;

    let Some(row) = row else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Session expired or revoked" })),
        ));
    };

    ensure_account_active(row.status)?;

    if let Err(e) = sqlx::query(
        "UPDATE auth_sessions
         SET last_used_at = NOW(), expires_at = NOW() + INTERVAL '7 days'
         WHERE id = $1::uuid",
    )
    .bind(session_id)
    .execute(&state.db)
    .await
    {
        eprintln!("Failed to update session last_used_at: {e:?}");
    }

    // 4. Issue new access_token & rotate refresh_token
    let tokens = generate_token(
        &state.jwt_secret,
        TokenParameter {
            account_id: &claims.sub,
            session_id: Some(session_id),
            require_access_token_secs: Some(15 * 60),
            require_refresh_token_secs: Some(7 * 24 * 3600),
        },
    )?;

    let access_token = tokens.access_token.ok_or_else(internal_server_error)?;
    let new_refresh_token = tokens.refresh_token.ok_or_else(internal_server_error)?;

    let jar = jar.add(build_refresh_cookie(new_refresh_token));

    Ok((
        StatusCode::OK,
        jar,
        Json(json!({
            "message": "Token refreshed successfully",
            "access_token": access_token,
        })),
    ))
}

// Logout
#[utoipa::path(
    post,
    path = "/auth/logout",
    tag = "Auth",
    summary = "Logout current session and clear refresh_token cookie",
    responses(
        (status = 200, description = "Logged out successfully", content_type = "application/json", example = json!({ "message": "Logged out successfully" })),
    )
)]
#[axum::debug_handler]
pub async fn logout(
    State(state): State<AppState>,
    jar: CookieJar,
) -> Result<(StatusCode, CookieJar, Json<Value>), (StatusCode, Json<Value>)> {
    if let Some(refresh_cookie) = jar.get("refresh_token")
        && let Some(claims) = decode_token(refresh_cookie.value(), &state.jwt_secret)
        && claims.token_type == "refresh"
        && let Some(session_id) = claims.sid.as_deref()
        && let Err(e) = sqlx::query(
            "UPDATE auth_sessions
             SET revoked_at = NOW()
             WHERE id = $1::uuid AND account_id = $2::uuid AND revoked_at IS NULL",
        )
        .bind(session_id)
        .bind(&claims.sub)
        .execute(&state.db)
        .await
    {
        eprintln!("Failed to revoke session on logout: {e:?}");
    }

    let jar = jar.add(clear_refresh_cookie());

    Ok((
        StatusCode::OK,
        jar,
        Json(json!({ "message": "Logged out successfully" })),
    ))
}


// Register 
#[utoipa::path(
    post,
    path = "/auth/admin/register",
    tag = "Auth",
    summary = "Register a new admin account",
    request_body = AdminRequestRegister,
    responses(
        (status = 201, description = "Registered successfully", content_type = "application/json", example = json!({ "message": "Registered successfully" })),
        (status = 400, description = "Invalid input or weak password", content_type = "application/json", example = json!({ "message": "Weak password" })),
        (status = 409, description = "Email or phone already exists", content_type = "application/json", example = json!({ "message": "Email already exists" })),
        (status = 500, description = "Internal server error", content_type = "application/json", example = json!({ "message": "Internal server error" })),
    )
)]
#[axum::debug_handler]
pub async fn admin_register (
    State(state): State<AppState>,
    Json(body): Json<AdminRequestRegister>
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let AdminRequestRegister {
        name, email, password, confirm_password, phone
    } = body;

    let name = name.trim().to_string();
    if name.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "message": "Name is required" })),
        ));
    }

    let email = email.trim().to_string();
    if email.is_empty() {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "message": "Email is required" })),
        ));
    }

    let db = &state.db;

    // Check email existance
    let email_exists: bool = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM accounts WHERE email = $1)"
    )
    .bind(&email)
    .fetch_one(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to check email existence: {e:?}");
        internal_server_error()
    })?;

    if email_exists {
        return Err((
            StatusCode::CONFLICT, // 409 (hoặc StatusCode::BAD_REQUEST)
            Json(json!({ "message": "Email already exists" })),
        ));
    }
    // Validate password, phone
    let isvalid_password = validate_password(&password) && (&password == &confirm_password);

    if !isvalid_password {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({
                "message": "Weak password"
            }))
        ));
    }

    // Hash password
    let argon2 = Argon2::default();
    let hashed_password = argon2
        .hash_password(password.as_bytes())
        .map_err(|e| {
            eprintln!("Failed to hash password: {e:?}");
            internal_server_error()
        })?
        .to_string();

    // Create account with pending_verification type and matching user record in one transaction
    let phone = phone
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty());

    let mut tx = db.begin().await.map_err(|e| {
        eprintln!("Failed to start transaction: {e:?}");
        internal_server_error()
    })?;

    let account_id = sqlx::query_scalar::<_, String>(
        "INSERT INTO accounts (email, phone, password_hash, status)
         VALUES ($1, $2, $3, $4)
         RETURNING id::text",
    )
    .bind(&email)
    .bind(&phone)
    .bind(&hashed_password)
    .bind(AccountStatus::PendingVerification)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        if let Some(db_err) = e.as_database_error()
            && db_err.code().as_deref() == Some("23505")
        {
            return (
                StatusCode::CONFLICT,
                Json(json!({ "message": "Email or phone already exists" })),
            );
        }
        eprintln!("Failed to create account: {e:?}");
        internal_server_error()
    })?;

    sqlx::query(
        "INSERT INTO users (account_id, name, email, phone, role)
         VALUES ($1::uuid, $2, $3, $4, $5)",
    )
    .bind(&account_id)
    .bind(&name)
    .bind(&email)
    .bind(&phone)
    .bind(UserRole::User)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to create user profile: {e:?}");
        internal_server_error()
    })?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit registration transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({ "message": "Registered successfully" })),
    ))
}

// Get current authenticated user profile
#[utoipa::path(
    get,
    path = "/auth/me",
    tag = "Auth",
    summary = "Get current user profile and effective permissions",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "User profile", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_me(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let profile = sqlx::query_as::<_, UserProfileRow>(
        "SELECT id::text, account_id::text, name, email, phone, address, sex, role,
                avatar_media_id::text
         FROM users
         WHERE id = $1::uuid
         LIMIT 1",
    )
    .bind(&auth_user.user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query current user profile: {e:?}");
        internal_server_error()
    })?;

    let Some(profile) = profile else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "User profile not found" })),
        ));
    };

    Ok((
        StatusCode::OK,
        Json(json!({
            "user": profile,
            "permissions": auth_user.permissions,
        })),
    ))
}

// Update current authenticated user profile
#[utoipa::path(
    patch,
    path = "/auth/me",
    tag = "Auth",
    summary = "Update current user basic profile",
    security(("bearer_auth" = [])),
    request_body = UpdateMeRequest,
    responses(
        (status = 200, description = "Profile updated successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_me(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    Json(body): Json<UpdateMeRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let name = match body.name {
        Some(n) => {
            let trimmed = n.trim().to_string();
            if trimmed.is_empty() {
                return Err((
                    StatusCode::BAD_REQUEST,
                    Json(json!({ "message": "Name cannot be empty" })),
                ));
            }
            Some(trimmed)
        }
        None => None,
    };

    let phone = body
        .phone
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty());

    let address = body
        .address
        .map(|a| a.trim().to_string())
        .filter(|a| !a.is_empty());

    let profile = sqlx::query_as::<_, UserProfileRow>(
        "UPDATE users
         SET name = COALESCE($2, name),
             phone = COALESCE($3, phone),
             address = COALESCE($4, address),
             sex = COALESCE($5, sex),
             updated_at = NOW()
         WHERE id = $1::uuid
         RETURNING id::text, account_id::text, name, email, phone, address, sex, role,
                   avatar_media_id::text",
    )
    .bind(&auth_user.user_id)
    .bind(&name)
    .bind(&phone)
    .bind(&address)
    .bind(body.sex)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to update user profile: {e:?}");
        internal_server_error()
    })?;

    let Some(profile) = profile else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "User profile not found" })),
        ));
    };

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Profile updated successfully",
            "user": profile,
        })),
    ))
}

// Change password
#[utoipa::path(
    post,
    path = "/auth/change-password",
    tag = "Auth",
    summary = "Change current account password",
    security(("bearer_auth" = [])),
    request_body = ChangePasswordRequest,
    responses(
        (status = 200, description = "Password changed successfully", content_type = "application/json"),
        (status = 400, description = "Invalid current password or weak new password", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn change_password(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    jar: CookieJar,
    Json(body): Json<ChangePasswordRequest>,
) -> Result<(StatusCode, CookieJar, Json<Value>), (StatusCode, Json<Value>)> {
    let ChangePasswordRequest {
        current_password,
        new_password,
        confirm_password,
    } = body;

    if !validate_password(&new_password) || new_password != confirm_password {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "message": "Weak password or passwords do not match" })),
        ));
    }

    if new_password == current_password {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "message": "New password must be different from current password" })),
        ));
    }

    let stored_hash = sqlx::query_scalar::<_, String>(
        "SELECT password_hash FROM accounts WHERE id = $1::uuid LIMIT 1",
    )
    .bind(&auth_user.account_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query password hash: {e:?}");
        internal_server_error()
    })?;

    let Some(stored_hash) = stored_hash else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Account not found" })),
        ));
    };

    let parsed_hash = PasswordHash::new(&stored_hash).map_err(|e| {
        eprintln!("Invalid stored password hash: {e:?}");
        internal_server_error()
    })?;

    if Argon2::default()
        .verify_password(current_password.as_bytes(), &parsed_hash)
        .is_err()
    {
        return Err((
            StatusCode::BAD_REQUEST,
            Json(json!({ "message": "Current password is incorrect" })),
        ));
    }

    let new_hash = Argon2::default()
        .hash_password(new_password.as_bytes())
        .map_err(|e| {
            eprintln!("Failed to hash new password: {e:?}");
            internal_server_error()
        })?
        .to_string();

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start change password transaction: {e:?}");
        internal_server_error()
    })?;

    sqlx::query(
        "UPDATE accounts
         SET password_hash = $2,
             password_changed_at = NOW(),
             updated_at = NOW()
         WHERE id = $1::uuid",
    )
    .bind(&auth_user.account_id)
    .bind(&new_hash)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update password hash: {e:?}");
        internal_server_error()
    })?;

    sqlx::query(
        "UPDATE auth_sessions
         SET revoked_at = NOW()
         WHERE account_id = $1::uuid AND revoked_at IS NULL",
    )
    .bind(&auth_user.account_id)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to revoke sessions: {e:?}");
        internal_server_error()
    })?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit change password transaction: {e:?}");
        internal_server_error()
    })?;

    let jar = jar.add(clear_refresh_cookie());

    Ok((
        StatusCode::OK,
        jar,
        Json(json!({ "message": "Password changed successfully" })),
    ))
}

// Create token
pub(super) struct TokenParameter<'a> {
    pub(super) account_id: &'a str,
    pub(super) session_id: Option<&'a str>,
    pub(super) require_access_token_secs: Option<u64>,
    pub(super) require_refresh_token_secs: Option<u64>,
}

pub(super) struct TokenResponse {
    pub(super) access_token: Option<String>,
    pub(super) refresh_token: Option<String>,
}

#[derive(Serialize, Deserialize)]
pub(super) struct TokenClaims {
    pub(super) sub: String,
    pub(super) token_type: String,
    #[serde(default)]
    pub(super) sid: Option<String>,
    pub(super) exp: u64,
}

fn sign_jwt(
    account_id: &str,
    token_type: &str,
    session_id: Option<&str>,
    encoding_key: &EncodingKey,
    exp: u64,
) -> Result<String, (StatusCode, Json<Value>)> {
    let claims = TokenClaims {
        sub: account_id.to_owned(),
        token_type: token_type.to_owned(),
        sid: session_id.map(str::to_owned),
        exp,
    };

    encode(&Header::default(), &claims, encoding_key).map_err(|e| {
        eprintln!("Failed to generate JWT token: {e:?}");
        internal_server_error()
    })
}

pub(super) fn generate_token(
    secret_key: &str,
    params: TokenParameter<'_>,
) -> Result<TokenResponse, (StatusCode, Json<Value>)> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| {
            eprintln!("SystemTime error: {e:?}");
            internal_server_error()
        })?
        .as_secs();

    let encoding_key = EncodingKey::from_secret(secret_key.as_bytes()).map_err(|e| {
        eprintln!("Invalid JWT secret key: {e:?}");
        internal_server_error()
    })?;

    let access_token = match params.require_access_token_secs {
        Some(duration) => Some(sign_jwt(
            params.account_id,
            "access",
            params.session_id,
            &encoding_key,
            now + duration,
        )?),
        None => None,
    };

    let refresh_token = match params.require_refresh_token_secs {
        Some(duration) => Some(sign_jwt(
            params.account_id,
            "refresh",
            params.session_id,
            &encoding_key,
            now + duration,
        )?),
        None => None,
    };

    Ok(TokenResponse {
        access_token,
        refresh_token,
    })
}

pub(super) fn decode_token(token: &str, secret_key: &str) -> Option<TokenClaims> {
    let decoding_key = DecodingKey::from_secret(secret_key.as_bytes()).ok()?;
    decode::<TokenClaims>(token, &decoding_key, &Validation::default())
        .ok()
        .map(|data| data.claims)
}

pub fn verify_token(token: &str, secret_key: &str) -> bool {
    decode_token(token, secret_key).is_some()
}