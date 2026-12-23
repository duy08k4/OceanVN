//  ================================================= Admin auth ====================================================

use std::time::{SystemTime, UNIX_EPOCH};

use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use axum::{
    Json,
    extract::{Extension, State},
    http::{HeaderMap, StatusCode},
};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use jsonwebtoken::{DecodingKey, EncodingKey, Header, Validation, decode, encode};
use rand::{Rng, rngs::OsRng};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sha2::{Digest, Sha256};
use sqlx::{FromRow, Postgres, Transaction};

use crate::{
    config::{
        r#enum::{AccountStatus, AuthTokenPurpose, UserRole, UserSex},
        state::AppState,
    },
    modules::{
        audit::service::{AuditContext, AuditEntry, record_audit_log_in_tx},
        auth::{
            dto::{
                AdminRequestLogin, AdminRequestRegister, ChangePasswordRequest, EmailActionRequest,
                ResetPasswordRequest, UpdateMeRequest, VerifyEmailRequest,
            },
            middleware::{AuthUser, resolve_effective_permissions},
        },
    },
    utils::{mail, password_validation::validate_password},
};

const MAX_FAILED_LOGIN_ATTEMPTS: i32 = 5;
const MAX_OTP_ATTEMPTS: i32 = 5;
const OTP_LENGTH: usize = 6;

#[derive(FromRow)]
struct AccountLoginRow {
    id: String,
    password_hash: String,
    status: AccountStatus,
    must_change_password: bool,
    is_locked: bool,
}

#[derive(FromRow)]
struct RefreshTokenSessionRow {
    token_id: String,
    session_id: String,
    token_family_id: String,
    token_not_expired: bool,
    token_used: bool,
    token_revoked: bool,
    session_revoked: bool,
    session_not_expired: bool,
    session_after_pwd_change: bool,
    account_status: AccountStatus,
}

#[derive(FromRow)]
struct AccountVerificationLookupRow {
    id: String,
    email: Option<String>,
    status: AccountStatus,
    email_verified: bool,
}

#[derive(FromRow)]
struct VerificationTokenLockRow {
    id: String,
    recipient: String,
    token_hash: String,
    attempts: i32,
    is_used: bool,
    is_expired: bool,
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

#[derive(FromRow)]
struct UserAuthSnapshotRow {
    id: String,
    account_id: String,
    name: String,
    email: Option<String>,
    phone: Option<String>,
    address: Option<String>,
    sex: Option<UserSex>,
    role: Option<UserRole>,
    avatar_media_id: Option<String>,
    user_permissions: Vec<String>,
    group_permissions: Vec<String>,
}

async fn load_user_profile_and_permissions(
    db: &sqlx::PgPool,
    account_id: &str,
) -> Result<(UserProfileRow, Vec<String>), (StatusCode, Json<Value>)> {
    let snapshot = sqlx::query_as::<_, UserAuthSnapshotRow>(
        "SELECT
            u.id::text AS id,
            u.account_id::text AS account_id,
            u.name,
            u.email,
            u.phone,
            u.address,
            u.sex,
            u.role,
            u.avatar_media_id::text AS avatar_media_id,
            COALESCE(up.permissions, '{}') AS user_permissions,
            COALESCE(pg.permissions, '{}') AS group_permissions
         FROM users u
         LEFT JOIN user_permissions up ON up.user_id = u.id
         LEFT JOIN permission_groups pg ON pg.id = up.group_id
         WHERE u.account_id = $1::uuid
         LIMIT 1",
    )
    .bind(account_id)
    .fetch_optional(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to load user profile snapshot: {e:?}");
        internal_server_error()
    })?;

    let Some(snapshot) = snapshot else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "User profile not found" })),
        ));
    };

    let permissions =
        resolve_effective_permissions(snapshot.user_permissions, snapshot.group_permissions);
    let profile = UserProfileRow {
        id: snapshot.id,
        account_id: snapshot.account_id,
        name: snapshot.name,
        email: snapshot.email,
        phone: snapshot.phone,
        address: snapshot.address,
        sex: snapshot.sex,
        role: snapshot.role,
        avatar_media_id: snapshot.avatar_media_id,
    };

    Ok((profile, permissions))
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

fn make_auth_cookie(
    name: &'static str,
    value: String,
    max_age: time::Duration,
) -> Cookie<'static> {
    let secure = std::env::var("COOKIE_SECURE")
        .map(|v| !v.eq_ignore_ascii_case("false"))
        .unwrap_or(true);
    let same_site = if secure { SameSite::None } else { SameSite::Lax };

    Cookie::build((name, value))
        .http_only(true)
        .secure(secure)
        .same_site(same_site)
        .path("/")
        .max_age(max_age)
        .build()
}

fn build_access_cookie(access_token: String) -> Cookie<'static> {
    make_auth_cookie("access_token", access_token, time::Duration::minutes(15))
}

fn clear_access_cookie() -> Cookie<'static> {
    make_auth_cookie("access_token", String::new(), time::Duration::ZERO)
}

fn build_refresh_cookie(refresh_token: String) -> Cookie<'static> {
    make_auth_cookie("refresh_token", refresh_token, time::Duration::days(7))
}

fn clear_refresh_cookie() -> Cookie<'static> {
    make_auth_cookie("refresh_token", String::new(), time::Duration::ZERO)
}

fn clear_auth_cookies(jar: CookieJar) -> CookieJar {
    jar.add(clear_refresh_cookie()).add(clear_access_cookie())
}

fn bad_request(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::BAD_REQUEST, Json(json!({ "message": message })))
}

pub(super) fn normalize_and_validate_email(
    raw: &str,
) -> Result<String, (StatusCode, Json<Value>)> {
    let normalized = raw.trim().to_ascii_lowercase();
    if normalized.is_empty() {
        return Err(bad_request("Email is required"));
    }
    if normalized.chars().any(char::is_whitespace) {
        return Err(bad_request("Invalid email format"));
    }
    let Some((local, domain)) = normalized.split_once('@') else {
        return Err(bad_request("Invalid email format"));
    };
    if local.is_empty()
        || domain.is_empty()
        || domain.contains('@')
        || domain.starts_with('.')
        || domain.ends_with('.')
        || !domain.contains('.')
    {
        return Err(bad_request("Invalid email format"));
    }
    Ok(normalized)
}

pub(super) fn validate_otp_code(raw: &str) -> Result<String, (StatusCode, Json<Value>)> {
    let trimmed = raw.trim();
    if trimmed.len() != OTP_LENGTH || !trimmed.bytes().all(|b| b.is_ascii_digit()) {
        return Err(bad_request("OTP code must be 6 digits"));
    }
    Ok(trimmed.to_string())
}

pub(super) fn sha256_hex(input: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(input.as_bytes());
    hex::encode(hasher.finalize())
}

fn generate_random_jti() -> String {
    let mut bytes = [0u8; 16];
    OsRng.fill(&mut bytes);
    hex::encode(bytes)
}

pub(super) fn generate_otp_code() -> String {
    let code: u32 = OsRng.gen_range(0..1_000_000);
    format!("{code:06}")
}

fn purpose_str(purpose: AuthTokenPurpose) -> &'static str {
    match purpose {
        AuthTokenPurpose::EmailVerification => "email_verification",
        AuthTokenPurpose::PhoneVerification => "phone_verification",
        AuthTokenPurpose::PasswordReset => "password_reset",
    }
}

pub(super) fn hash_verification_otp(
    secret: &str,
    account_id: &str,
    purpose: AuthTokenPurpose,
    recipient: &str,
    otp: &str,
) -> String {
    // Bind OTP hash to server secret, account, purpose, and recipient so 6-digit codes
    // cannot collide across accounts or be brute-forced offline from token_hash alone.
    sha256_hex(&format!(
        "verify:{secret}:{account_id}:{}:{recipient}:{otp}",
        purpose_str(purpose)
    ))
}

fn hash_password(raw: &str) -> Result<String, (StatusCode, Json<Value>)> {
    Argon2::default()
        .hash_password(raw.as_bytes())
        .map_err(|e| {
            eprintln!("Failed to hash password: {e:?}");
            internal_server_error()
        })
        .map(|h| h.to_string())
}

fn verify_password_hash(raw: &str, stored_hash: &str) -> Result<bool, (StatusCode, Json<Value>)> {
    let parsed_hash = PasswordHash::new(stored_hash).map_err(|e| {
        eprintln!("Invalid stored password hash: {e:?}");
        internal_server_error()
    })?;
    Ok(Argon2::default()
        .verify_password(raw.as_bytes(), &parsed_hash)
        .is_ok())
}

pub(crate) async fn revoke_all_account_sessions(
    tx: &mut Transaction<'_, Postgres>,
    account_id: &str,
) -> Result<(), (StatusCode, Json<Value>)> {
    sqlx::query(
        "UPDATE auth_sessions
         SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE account_id = $1::uuid AND revoked_at IS NULL",
    )
    .bind(account_id)
    .execute(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to revoke account sessions: {e:?}");
        internal_server_error()
    })?;

    sqlx::query(
        "UPDATE auth_refresh_tokens
         SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE session_id IN (SELECT id FROM auth_sessions WHERE account_id = $1::uuid)
           AND revoked_at IS NULL",
    )
    .bind(account_id)
    .execute(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to revoke account refresh tokens: {e:?}");
        internal_server_error()
    })?;

    Ok(())
}

async fn revoke_token_family(
    tx: &mut Transaction<'_, Postgres>,
    token_family_id: &str,
) -> Result<(), (StatusCode, Json<Value>)> {
    sqlx::query(
        "UPDATE auth_sessions
         SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE token_family_id = $1::uuid AND revoked_at IS NULL",
    )
    .bind(token_family_id)
    .execute(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to revoke compromised session family: {e:?}");
        internal_server_error()
    })?;

    sqlx::query(
        "UPDATE auth_refresh_tokens
         SET revoked_at = COALESCE(revoked_at, NOW())
         WHERE session_id IN (SELECT id FROM auth_sessions WHERE token_family_id = $1::uuid)
           AND revoked_at IS NULL",
    )
    .bind(token_family_id)
    .execute(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to revoke compromised family refresh tokens: {e:?}");
        internal_server_error()
    })?;

    Ok(())
}

async fn issue_verification_otp_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    jwt_secret: &str,
    account_id: &str,
    purpose: AuthTokenPurpose,
    recipient: &str,
    enforce_cooldown: bool,
) -> Result<String, (StatusCode, Json<Value>)> {
    if enforce_cooldown {
        let in_cooldown = sqlx::query_scalar::<_, bool>(
            "SELECT EXISTS(
                SELECT 1
                FROM auth_verification_tokens
                WHERE account_id = $1::uuid
                  AND purpose = $2
                  AND created_at > NOW() - INTERVAL '60 seconds'
            )",
        )
        .bind(account_id)
        .bind(purpose)
        .fetch_one(&mut **tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to check verification token cooldown: {e:?}");
            internal_server_error()
        })?;

        if in_cooldown {
            return Err((
                StatusCode::TOO_MANY_REQUESTS,
                Json(json!({ "message": "Please wait 60 seconds before requesting a new code" })),
            ));
        }
    }

    sqlx::query(
        "DELETE FROM auth_verification_tokens
         WHERE account_id = $1::uuid AND purpose = $2",
    )
    .bind(account_id)
    .bind(purpose)
    .execute(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to clear old verification tokens: {e:?}");
        internal_server_error()
    })?;

    let otp = generate_otp_code();
    let token_hash = hash_verification_otp(jwt_secret, account_id, purpose, recipient, &otp);

    sqlx::query(
        "INSERT INTO auth_verification_tokens (account_id, purpose, recipient, token_hash, expires_at)
         VALUES ($1::uuid, $2, $3, $4, NOW() + INTERVAL '15 minutes')",
    )
    .bind(account_id)
    .bind(purpose)
    .bind(recipient)
    .bind(&token_hash)
    .execute(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to store verification token: {e:?}");
        internal_server_error()
    })?;

    Ok(otp)
}

async fn verify_and_consume_otp_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    jwt_secret: &str,
    account_id: &str,
    purpose: AuthTokenPurpose,
    otp: &str,
) -> Result<bool, (StatusCode, Json<Value>)> {
    let row = sqlx::query_as::<_, VerificationTokenLockRow>(
        "SELECT
            id::text AS id,
            recipient,
            token_hash,
            attempts,
            (used_at IS NOT NULL) AS is_used,
            (expires_at <= NOW()) AS is_expired
         FROM auth_verification_tokens
         WHERE account_id = $1::uuid AND purpose = $2
         ORDER BY created_at DESC
         LIMIT 1
         FOR UPDATE",
    )
    .bind(account_id)
    .bind(purpose)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to query verification token: {e:?}");
        internal_server_error()
    })?;

    let Some(row) = row else {
        return Ok(false);
    };

    if row.is_used || row.is_expired || row.attempts >= MAX_OTP_ATTEMPTS {
        return Ok(false);
    }

    let expected_hash =
        hash_verification_otp(jwt_secret, account_id, purpose, &row.recipient, otp);
    if expected_hash != row.token_hash {
        sqlx::query(
            "UPDATE auth_verification_tokens
             SET attempts = attempts + 1,
                 expires_at = CASE
                     WHEN attempts + 1 >= $2 THEN NOW()
                     ELSE expires_at
                 END
             WHERE id = $1::uuid",
        )
        .bind(&row.id)
        .bind(MAX_OTP_ATTEMPTS)
        .execute(&mut **tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to record invalid OTP attempt: {e:?}");
            internal_server_error()
        })?;
        return Ok(false);
    }

    sqlx::query("UPDATE auth_verification_tokens SET used_at = NOW() WHERE id = $1::uuid")
        .bind(&row.id)
        .execute(&mut **tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to mark verification token as used: {e:?}");
            internal_server_error()
        })?;

    Ok(true)
}

/// Dispatches an OTP verification code.
/// Logs to stderr in debug builds or when `AUTH_LOG_VERIFICATION_CODE=true`,
/// and sends the email via `MAIL_RELAY_URL` (`ocean-vn` WorkerMailer relay) when configured.
async fn deliver_verification_code(recipient: &str, purpose: AuthTokenPurpose, otp: &str) {
    let should_log = cfg!(debug_assertions)
        || std::env::var("AUTH_LOG_VERIFICATION_CODE")
            .is_ok_and(|v| v.eq_ignore_ascii_case("true"));
    if should_log {
        eprintln!(
            "[DEV AUTH OTP] purpose={} recipient={} code={} (valid 15m)",
            purpose_str(purpose),
            recipient,
            otp
        );
    }

    match mail::MailRelayConfig::from_env() {
        Ok(Some(config)) => {
            if let Err(err) = mail::send_verification_otp(&config, recipient, purpose, otp).await {
                eprintln!(
                    "[MAIL ERROR] Failed to deliver {} OTP to {}: {}",
                    purpose_str(purpose),
                    recipient,
                    err
                );
            }
        }
        Ok(None) => {
            if !should_log {
                eprintln!(
                    "[MAIL WARN] Mail relay is not configured (set MAIL_RELAY_URL and MAIL_RELAY_SECRET) for {} OTP delivery",
                    purpose_str(purpose)
                );
            }
        }
        Err(err) => {
            eprintln!("[MAIL CONFIG ERROR] {err}");
        }
    }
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
    let email = email.trim().to_ascii_lowercase();
    if email.is_empty() || password.is_empty() {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid email or password" })),
        ));
    }

    // 1. Find account by email
    let account = sqlx::query_as::<_, AccountLoginRow>(
        "SELECT id::text, password_hash, status, must_change_password,
                (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked
         FROM accounts
         WHERE LOWER(email) = LOWER($1)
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
    if !verify_password_hash(&password, &account.password_hash)? {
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

    // 4. Reset failed attempts, create auth session, and store hashed refresh token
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
    let refresh_hash = sha256_hex(&refresh_token);

    sqlx::query(
        "INSERT INTO auth_refresh_tokens (session_id, token_hash, expires_at)
         VALUES ($1::uuid, $2, NOW() + INTERVAL '7 days')",
    )
    .bind(&session_id)
    .bind(&refresh_hash)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to store refresh token hash: {e:?}");
        internal_server_error()
    })?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit login transaction: {e:?}");
        internal_server_error()
    })?;

    let (profile, permissions) =
        load_user_profile_and_permissions(db, &account.id).await?;

    // 6. Attach HttpOnly access & refresh cookies
    let jar = jar
        .add(build_refresh_cookie(refresh_token))
        .add(build_access_cookie(access_token.clone()));

    Ok((
        StatusCode::OK,
        jar,
        Json(json!({
            "message": "Login successfully",
            "access_token": access_token,
            "must_change_password": account.must_change_password,
            "user": profile,
            "permissions": permissions,
        })),
    ))
}

fn jar_err(jar: &CookieJar, err: (StatusCode, Json<Value>)) -> (StatusCode, CookieJar, Json<Value>) {
    (err.0, jar.clone(), err.1)
}

fn clear_jar_err(
    jar: &CookieJar,
    status: StatusCode,
    message: &str,
) -> (StatusCode, CookieJar, Json<Value>) {
    (
        status,
        clear_auth_cookies(jar.clone()),
        Json(json!({ "message": message })),
    )
}

// Refresh token
#[utoipa::path(
    post,
    path = "/auth/admin/refresh",
    tag = "Auth",
    summary = "Refresh access token with refresh token rotation & reuse detection",
    responses(
        (status = 200, description = "Token refreshed successfully", content_type = "application/json", example = json!({ "message": "Token refreshed successfully", "access_token": "<jwt>" })),
        (status = 401, description = "Missing, invalid, expired, or reused refresh token", content_type = "application/json", example = json!({ "message": "Invalid or expired refresh token" })),
        (status = 403, description = "Account is pending verification or blocked", content_type = "application/json", example = json!({ "message": "Account is blocked" })),
        (status = 500, description = "Internal server error", content_type = "application/json", example = json!({ "message": "Internal server error" })),
    )
)]
#[axum::debug_handler]
pub async fn admin_refresh(
    State(state): State<AppState>,
    headers: HeaderMap,
    jar: CookieJar,
) -> Result<(StatusCode, CookieJar, Json<Value>), (StatusCode, CookieJar, Json<Value>)> {
    if !super::middleware::verify_cookie_origin(&headers) {
        return Err((
            StatusCode::FORBIDDEN,
            jar,
            Json(json!({ "message": "Invalid request origin" })),
        ));
    }

    // 1. Read refresh_token from cookie
    let Some(refresh_cookie) = jar.get("refresh_token") else {
        return Err((
            StatusCode::UNAUTHORIZED,
            jar,
            Json(json!({ "message": "Missing refresh token" })),
        ));
    };

    // 2. Verify refresh token & ensure token_type == "refresh"
    let Some(claims) = decode_token(refresh_cookie.value(), &state.jwt_secret) else {
        return Err(clear_jar_err(
            &jar,
            StatusCode::UNAUTHORIZED,
            "Invalid or expired refresh token",
        ));
    };

    if claims.token_type != "refresh" {
        return Err(clear_jar_err(
            &jar,
            StatusCode::UNAUTHORIZED,
            "Invalid token type",
        ));
    }

    let Some(session_id) = claims.sid.as_deref() else {
        return Err(clear_jar_err(
            &jar,
            StatusCode::UNAUTHORIZED,
            "Invalid refresh session",
        ));
    };

    let presented_hash = sha256_hex(refresh_cookie.value());

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start refresh transaction: {e:?}");
        jar_err(&jar, internal_server_error())
    })?;

    // 3. Lock the presented refresh token and its session for rotation & reuse detection
    let row = sqlx::query_as::<_, RefreshTokenSessionRow>(
        "SELECT
            rt.id::text AS token_id,
            rt.session_id::text AS session_id,
            s.token_family_id::text AS token_family_id,
            (rt.expires_at > NOW()) AS token_not_expired,
            (rt.used_at IS NOT NULL) AS token_used,
            (rt.revoked_at IS NOT NULL) AS token_revoked,
            (s.revoked_at IS NOT NULL) AS session_revoked,
            (s.expires_at > NOW()) AS session_not_expired,
            (a.password_changed_at IS NULL OR s.created_at >= a.password_changed_at) AS session_after_pwd_change,
            a.status AS account_status
         FROM auth_refresh_tokens rt
         INNER JOIN auth_sessions s ON s.id = rt.session_id
         INNER JOIN accounts a ON a.id = s.account_id
         WHERE rt.token_hash = $1
           AND rt.session_id = $2::uuid
           AND s.account_id = $3::uuid
         LIMIT 1
         FOR UPDATE OF rt, s",
    )
    .bind(&presented_hash)
    .bind(session_id)
    .bind(&claims.sub)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if let Some(db_err) = e.as_database_error()
            && db_err.code().as_deref() == Some("22P02")
        {
            return clear_jar_err(&jar, StatusCode::UNAUTHORIZED, "Invalid refresh session");
        }
        eprintln!("Failed to query refresh token session: {e:?}");
        jar_err(&jar, internal_server_error())
    })?;

    let Some(row) = row else {
        return Err(clear_jar_err(
            &jar,
            StatusCode::UNAUTHORIZED,
            "Session expired or revoked",
        ));
    };

    // Reuse detection: any replay of an already-used or revoked token revokes its entire family.
    if row.token_used || row.token_revoked {
        revoke_token_family(&mut tx, &row.token_family_id)
            .await
            .map_err(|err| jar_err(&jar, err))?;
        tx.commit().await.map_err(|e| {
            eprintln!("Failed to commit family revocation: {e:?}");
            jar_err(&jar, internal_server_error())
        })?;
        return Err(clear_jar_err(
            &jar,
            StatusCode::UNAUTHORIZED,
            "Refresh token reuse detected. Session revoked",
        ));
    }

    if !row.token_not_expired
        || row.session_revoked
        || !row.session_not_expired
        || !row.session_after_pwd_change
    {
        return Err(clear_jar_err(
            &jar,
            StatusCode::UNAUTHORIZED,
            "Session expired or revoked",
        ));
    }

    ensure_account_active(row.account_status)
        .map_err(|(status, body)| (status, clear_auth_cookies(jar.clone()), body))?;

    // 4. Mark old token used, extend session, issue and store rotated refresh token
    sqlx::query(
        "UPDATE auth_refresh_tokens
         SET used_at = NOW()
         WHERE id = $1::uuid AND used_at IS NULL",
    )
    .bind(&row.token_id)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to mark refresh token used: {e:?}");
        jar_err(&jar, internal_server_error())
    })?;

    sqlx::query(
        "UPDATE auth_sessions
         SET last_used_at = NOW(), expires_at = NOW() + INTERVAL '7 days'
         WHERE id = $1::uuid",
    )
    .bind(&row.session_id)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update session last_used_at: {e:?}");
        jar_err(&jar, internal_server_error())
    })?;

    let tokens = generate_token(
        &state.jwt_secret,
        TokenParameter {
            account_id: &claims.sub,
            session_id: Some(&row.session_id),
            require_access_token_secs: Some(15 * 60),
            require_refresh_token_secs: Some(7 * 24 * 3600),
        },
    )
    .map_err(|err| jar_err(&jar, err))?;

    let access_token = tokens
        .access_token
        .ok_or_else(|| jar_err(&jar, internal_server_error()))?;
    let new_refresh_token = tokens
        .refresh_token
        .ok_or_else(|| jar_err(&jar, internal_server_error()))?;
    let new_refresh_hash = sha256_hex(&new_refresh_token);

    sqlx::query(
        "INSERT INTO auth_refresh_tokens (session_id, token_hash, expires_at)
         VALUES ($1::uuid, $2, NOW() + INTERVAL '7 days')",
    )
    .bind(&row.session_id)
    .bind(&new_refresh_hash)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to store rotated refresh token hash: {e:?}");
        jar_err(&jar, internal_server_error())
    })?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit refresh transaction: {e:?}");
        jar_err(&jar, internal_server_error())
    })?;

    let jar = jar
        .add(build_refresh_cookie(new_refresh_token))
        .add(build_access_cookie(access_token.clone()));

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
    summary = "Logout current session, revoke refresh tokens, and clear cookie",
    responses(
        (status = 200, description = "Logged out successfully", content_type = "application/json", example = json!({ "message": "Logged out successfully" })),
    )
)]
#[axum::debug_handler]
pub async fn logout(
    State(state): State<AppState>,
    headers: HeaderMap,
    jar: CookieJar,
) -> Result<(StatusCode, CookieJar, Json<Value>), (StatusCode, Json<Value>)> {
    if !super::middleware::verify_cookie_origin(&headers) {
        return Err((
            StatusCode::FORBIDDEN,
            Json(json!({ "message": "Invalid request origin" })),
        ));
    }

    if let Some(refresh_cookie) = jar.get("refresh_token")
        && let Some(claims) = decode_token(refresh_cookie.value(), &state.jwt_secret)
        && claims.token_type == "refresh"
        && let Some(session_id) = claims.sid.as_deref()
        && let Ok(mut tx) = state.db.begin().await
    {
        if let Err(e) = sqlx::query(
            "UPDATE auth_sessions
             SET revoked_at = NOW()
             WHERE id = $1::uuid AND account_id = $2::uuid AND revoked_at IS NULL",
        )
        .bind(session_id)
        .bind(&claims.sub)
        .execute(&mut *tx)
        .await
        {
            eprintln!("Failed to revoke session on logout: {e:?}");
        } else if let Err(e) = sqlx::query(
            "UPDATE auth_refresh_tokens
             SET revoked_at = NOW()
             WHERE session_id = $1::uuid AND revoked_at IS NULL AND used_at IS NULL",
        )
        .bind(session_id)
        .execute(&mut *tx)
        .await
        {
            eprintln!("Failed to revoke refresh tokens on logout: {e:?}");
        } else if let Err(e) = tx.commit().await {
            eprintln!("Failed to commit logout transaction: {e:?}");
        }
    }

    let jar = clear_auth_cookies(jar);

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
    summary = "Create a new account and issue a 6-digit email verification OTP (Lead Developer / Superadmin)",
    security(("bearer_auth" = [])),
    request_body = AdminRequestRegister,
    responses(
        (status = 201, description = "Registered successfully", content_type = "application/json", example = json!({ "message": "Registered successfully. Please verify your email with the OTP code" })),
        (status = 400, description = "Invalid input, restricted role, or weak password", content_type = "application/json", example = json!({ "message": "Weak password" })),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden — Lead Developer or Superadmin role required", content_type = "application/json"),
        (status = 409, description = "Email or phone already exists", content_type = "application/json", example = json!({ "message": "Email already exists" })),
        (status = 500, description = "Internal server error", content_type = "application/json", example = json!({ "message": "Internal server error" })),
    )
)]
#[axum::debug_handler]
pub async fn admin_register(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Json(body): Json<AdminRequestRegister>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let AdminRequestRegister {
        name,
        email,
        phone,
        role,
        password,
        confirm_password,
    } = body;

    let target_role = role.unwrap_or(UserRole::Operator);
    if target_role == UserRole::LeadDeveloper {
        return Err(bad_request("Cannot assign lead_developer role during registration"));
    }
    if target_role == UserRole::Superadmin && auth_user.role != Some(UserRole::LeadDeveloper) {
        return Err(bad_request("Cannot assign superadmin role during registration"));
    }

    let name = name.trim().to_string();
    if name.is_empty() {
        return Err(bad_request("Name is required"));
    }

    let email = normalize_and_validate_email(&email)?;

    if !validate_password(&password) || password != confirm_password {
        return Err(bad_request("Weak password"));
    }

    let db = &state.db;

    let email_exists: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM accounts WHERE LOWER(email) = LOWER($1))")
            .bind(&email)
            .fetch_one(db)
            .await
            .map_err(|e| {
                eprintln!("Failed to check email existence: {e:?}");
                internal_server_error()
            })?;

    if email_exists {
        return Err((
            StatusCode::CONFLICT,
            Json(json!({ "message": "Email already exists" })),
        ));
    }

    let hashed_password = hash_password(&password)?;
    let phone = phone
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty());

    let mut tx = db.begin().await.map_err(|e| {
        eprintln!("Failed to start transaction: {e:?}");
        internal_server_error()
    })?;

    let account_id = sqlx::query_scalar::<_, String>(
        "INSERT INTO accounts (email, phone, password_hash, status, must_change_password)
         VALUES ($1, $2, $3, $4, true)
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

    let user_id = sqlx::query_scalar::<_, String>(
        "INSERT INTO users (account_id, name, email, phone, role)
         VALUES ($1::uuid, $2, $3, $4, $5)
         RETURNING id::text",
    )
    .bind(&account_id)
    .bind(&name)
    .bind(&email)
    .bind(&phone)
    .bind(target_role)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to create user profile: {e:?}");
        internal_server_error()
    })?;

    let otp = issue_verification_otp_in_tx(
        &mut tx,
        &state.jwt_secret,
        &account_id,
        AuthTokenPurpose::EmailVerification,
        &email,
        false,
    )
    .await?;

    let actor_audit = audit.with_actor(Some(account_id.clone()), Some(user_id));
    record_audit_log_in_tx(
        &mut tx,
        &actor_audit,
        AuditEntry {
            action: "auth.register",
            target_table: "accounts",
            target_id: &account_id,
            before_state: None,
            after_state: Some(json!({
                "email": email,
                "name": name,
                "phone": phone,
                "status": AccountStatus::PendingVerification,
                "must_change_password": true,
                "role": target_role,
            })),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit registration transaction: {e:?}");
        internal_server_error()
    })?;

    deliver_verification_code(&email, AuthTokenPurpose::EmailVerification, &otp).await;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Registered successfully. Please verify your email with the OTP code"
        })),
    ))
}

#[utoipa::path(
    post,
    path = "/auth/verify-email",
    tag = "Auth",
    summary = "Verify account email with 6-digit OTP and activate account",
    request_body = VerifyEmailRequest,
    responses(
        (status = 200, description = "Email verified successfully", content_type = "application/json"),
        (status = 400, description = "Invalid or expired verification code", content_type = "application/json"),
        (status = 403, description = "Account is blocked", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn verify_email(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<VerifyEmailRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let email = normalize_and_validate_email(&body.email)?;
    let otp = validate_otp_code(&body.otp)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start verify email transaction: {e:?}");
        internal_server_error()
    })?;

    let account = sqlx::query_as::<_, AccountVerificationLookupRow>(
        "SELECT id::text, email, status, (email_verified_at IS NOT NULL) AS email_verified
         FROM accounts
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to query account for email verification: {e:?}");
        internal_server_error()
    })?;

    let Some(account) = account else {
        return Err(bad_request("Invalid or expired verification code"));
    };

    if account.status == AccountStatus::Blocked {
        return Err((
            StatusCode::FORBIDDEN,
            Json(json!({ "message": "Account is blocked" })),
        ));
    }

    if account.status == AccountStatus::Active && account.email_verified {
        return Err(bad_request("Email is already verified"));
    }

    let verified = verify_and_consume_otp_in_tx(
        &mut tx,
        &state.jwt_secret,
        &account.id,
        AuthTokenPurpose::EmailVerification,
        &otp,
    )
    .await?;

    if !verified {
        tx.commit().await.map_err(|e| {
            eprintln!("Failed to commit invalid OTP attempt: {e:?}");
            internal_server_error()
        })?;
        return Err(bad_request("Invalid or expired verification code"));
    }

    sqlx::query(
        "UPDATE accounts
         SET status = CASE
                 WHEN status = 'pending_verification'::account_status THEN 'active'::account_status
                 ELSE status
             END,
             email_verified_at = COALESCE(email_verified_at, NOW()),
             updated_at = NOW()
         WHERE id = $1::uuid",
    )
    .bind(&account.id)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to activate verified account: {e:?}");
        internal_server_error()
    })?;

    let linked_user_id = sqlx::query_scalar::<_, String>(
        "SELECT id::text FROM users WHERE account_id = $1::uuid LIMIT 1",
    )
    .bind(&account.id)
    .fetch_optional(&mut *tx)
    .await
    .ok()
    .flatten();

    let actor_audit = audit.with_actor(Some(account.id.clone()), linked_user_id);
    record_audit_log_in_tx(
        &mut tx,
        &actor_audit,
        AuditEntry {
            action: "auth.verify_email",
            target_table: "accounts",
            target_id: &account.id,
            before_state: Some(json!({
                "status": account.status,
                "email_verified": account.email_verified,
            })),
            after_state: Some(json!({
                "status": AccountStatus::Active,
                "email_verified": true,
            })),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit email verification transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({ "message": "Email verified successfully" })),
    ))
}

#[utoipa::path(
    post,
    path = "/auth/resend-verification",
    tag = "Auth",
    summary = "Resend 6-digit email verification OTP for pending accounts",
    request_body = EmailActionRequest,
    responses(
        (status = 200, description = "Generic response to avoid account enumeration", content_type = "application/json"),
        (status = 400, description = "Invalid email format", content_type = "application/json"),
        (status = 429, description = "Cooldown active before requesting another code", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn resend_verification(
    State(state): State<AppState>,
    Json(body): Json<EmailActionRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let email = normalize_and_validate_email(&body.email)?;
    let generic_ok = || {
        (
            StatusCode::OK,
            Json(json!({
                "message": "If the email exists and requires verification, a new verification code has been sent"
            })),
        )
    };

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start resend verification transaction: {e:?}");
        internal_server_error()
    })?;

    let account = sqlx::query_as::<_, AccountVerificationLookupRow>(
        "SELECT id::text, email, status, (email_verified_at IS NOT NULL) AS email_verified
         FROM accounts
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to query account for resend verification: {e:?}");
        internal_server_error()
    })?;

    let Some(account) = account else {
        return Ok(generic_ok());
    };

    if account.status == AccountStatus::Blocked
        || (account.status == AccountStatus::Active && account.email_verified)
    {
        return Ok(generic_ok());
    }

    let recipient = account.email.unwrap_or(email);
    let otp = issue_verification_otp_in_tx(
        &mut tx,
        &state.jwt_secret,
        &account.id,
        AuthTokenPurpose::EmailVerification,
        &recipient,
        true,
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit resend verification transaction: {e:?}");
        internal_server_error()
    })?;

    deliver_verification_code(&recipient, AuthTokenPurpose::EmailVerification, &otp).await;

    Ok(generic_ok())
}

#[utoipa::path(
    post,
    path = "/auth/forgot-password",
    tag = "Auth",
    summary = "Request a 6-digit password reset OTP for an account email",
    request_body = EmailActionRequest,
    responses(
        (status = 200, description = "Generic response to avoid account enumeration", content_type = "application/json"),
        (status = 400, description = "Invalid email format", content_type = "application/json"),
        (status = 429, description = "Cooldown active before requesting another code", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn forgot_password(
    State(state): State<AppState>,
    Json(body): Json<EmailActionRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let email = normalize_and_validate_email(&body.email)?;
    let generic_ok = || {
        (
            StatusCode::OK,
            Json(json!({
                "message": "If an account with that email exists, a password reset code has been sent"
            })),
        )
    };

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start forgot password transaction: {e:?}");
        internal_server_error()
    })?;

    let account = sqlx::query_as::<_, AccountVerificationLookupRow>(
        "SELECT id::text, email, status, (email_verified_at IS NOT NULL) AS email_verified
         FROM accounts
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to query account for forgot password: {e:?}");
        internal_server_error()
    })?;

    let Some(account) = account else {
        return Ok(generic_ok());
    };

    if account.status == AccountStatus::Blocked {
        return Ok(generic_ok());
    }

    let recipient = account.email.unwrap_or(email);
    let otp = issue_verification_otp_in_tx(
        &mut tx,
        &state.jwt_secret,
        &account.id,
        AuthTokenPurpose::PasswordReset,
        &recipient,
        true,
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit forgot password transaction: {e:?}");
        internal_server_error()
    })?;

    deliver_verification_code(&recipient, AuthTokenPurpose::PasswordReset, &otp).await;

    Ok(generic_ok())
}

#[utoipa::path(
    post,
    path = "/auth/reset-password",
    tag = "Auth",
    summary = "Reset account password using email + 6-digit OTP and revoke active sessions",
    request_body = ResetPasswordRequest,
    responses(
        (status = 200, description = "Password reset successfully", content_type = "application/json"),
        (status = 400, description = "Invalid OTP, invalid email, or weak password", content_type = "application/json"),
        (status = 403, description = "Account is blocked", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn reset_password(
    State(state): State<AppState>,
    audit: AuditContext,
    jar: CookieJar,
    Json(body): Json<ResetPasswordRequest>,
) -> Result<(StatusCode, CookieJar, Json<Value>), (StatusCode, Json<Value>)> {
    let email = normalize_and_validate_email(&body.email)?;
    let otp = validate_otp_code(&body.otp)?;

    if !validate_password(&body.new_password) || body.new_password != body.confirm_password {
        return Err(bad_request("Weak password or passwords do not match"));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start reset password transaction: {e:?}");
        internal_server_error()
    })?;

    let account = sqlx::query_as::<_, AccountVerificationLookupRow>(
        "SELECT id::text, email, status, (email_verified_at IS NOT NULL) AS email_verified
         FROM accounts
         WHERE LOWER(email) = LOWER($1)
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&email)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to query account for reset password: {e:?}");
        internal_server_error()
    })?;

    let Some(account) = account else {
        return Err(bad_request("Invalid or expired reset code"));
    };

    if account.status == AccountStatus::Blocked {
        return Err((
            StatusCode::FORBIDDEN,
            Json(json!({ "message": "Account is blocked" })),
        ));
    }

    let verified = verify_and_consume_otp_in_tx(
        &mut tx,
        &state.jwt_secret,
        &account.id,
        AuthTokenPurpose::PasswordReset,
        &otp,
    )
    .await?;

    if !verified {
        tx.commit().await.map_err(|e| {
            eprintln!("Failed to commit invalid reset OTP attempt: {e:?}");
            internal_server_error()
        })?;
        return Err(bad_request("Invalid or expired reset code"));
    }

    let new_hash = hash_password(&body.new_password)?;

    sqlx::query(
        "UPDATE accounts
         SET password_hash = $2,
             password_changed_at = NOW(),
             must_change_password = false,
             failed_login_attempts = 0,
             locked_until = NULL,
             updated_at = NOW()
         WHERE id = $1::uuid",
    )
    .bind(&account.id)
    .bind(&new_hash)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update password hash: {e:?}");
        internal_server_error()
    })?;

    revoke_all_account_sessions(&mut tx, &account.id).await?;

    let linked_user_id = sqlx::query_scalar::<_, String>(
        "SELECT id::text FROM users WHERE account_id = $1::uuid LIMIT 1",
    )
    .bind(&account.id)
    .fetch_optional(&mut *tx)
    .await
    .ok()
    .flatten();

    let actor_audit = audit.with_actor(Some(account.id.clone()), linked_user_id);
    record_audit_log_in_tx(
        &mut tx,
        &actor_audit,
        AuditEntry {
            action: "auth.reset_password",
            target_table: "accounts",
            target_id: &account.id,
            before_state: None,
            after_state: Some(json!({ "password_reset": true })),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit reset password transaction: {e:?}");
        internal_server_error()
    })?;

    let jar = clear_auth_cookies(jar);

    Ok((
        StatusCode::OK,
        jar,
        Json(json!({ "message": "Password reset successfully" })),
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
            "must_change_password": auth_user.must_change_password,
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
        (status = 403, description = "Password change required", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_me(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Json(body): Json<UpdateMeRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    if auth_user.must_change_password {
        return Err((
            StatusCode::FORBIDDEN,
            Json(json!({ "message": "Password change required before updating profile" })),
        ));
    }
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

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update profile transaction: {e:?}");
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, UserProfileRow>(
        "SELECT id::text, account_id::text, name, email, phone, address, sex, role,
                avatar_media_id::text
         FROM users
         WHERE id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&auth_user.user_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to query user profile before update: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = before else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "User profile not found" })),
        ));
    };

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
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update user profile: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "auth.profile.update",
            target_table: "users",
            target_id: &profile.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&profile).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update profile transaction: {e:?}");
        internal_server_error()
    })?;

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
    audit: AuditContext,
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

    if !verify_password_hash(&current_password, &stored_hash)? {
        return Err(bad_request("Current password is incorrect"));
    }

    let new_hash = hash_password(&new_password)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start change password transaction: {e:?}");
        internal_server_error()
    })?;

    sqlx::query(
        "UPDATE accounts
         SET password_hash = $2,
             password_changed_at = NOW(),
             must_change_password = false,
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

    revoke_all_account_sessions(&mut tx, &auth_user.account_id).await?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "auth.change_password",
            target_table: "accounts",
            target_id: &auth_user.account_id,
            before_state: None,
            after_state: Some(json!({ "password_changed": true })),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit change password transaction: {e:?}");
        internal_server_error()
    })?;

    let jar = clear_auth_cookies(jar);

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
    #[serde(default)]
    pub(super) jti: Option<String>,
    pub(super) exp: u64,
}

fn sign_jwt(
    account_id: &str,
    token_type: &str,
    session_id: Option<&str>,
    jti: Option<String>,
    encoding_key: &EncodingKey,
    exp: u64,
) -> Result<String, (StatusCode, Json<Value>)> {
    let claims = TokenClaims {
        sub: account_id.to_owned(),
        token_type: token_type.to_owned(),
        sid: session_id.map(str::to_owned),
        jti,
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
            None,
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
            Some(generate_random_jti()),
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