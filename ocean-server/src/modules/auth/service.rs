//  ================================================= Admin auth ====================================================

use std::time::{SystemTime, UNIX_EPOCH};

use argon2::{Argon2, PasswordHash, PasswordHasher, PasswordVerifier};
use axum::{Json, extract::State, http::StatusCode};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use jsonwebtoken::{DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use sqlx::FromRow;

use crate::{
    config::{r#enum::AccountStatus, state::AppState},
    modules::auth::dto::{AdminRequestLogin, AdminRequestRegister},
    utils::password_validation::validate_password,
};

#[derive(FromRow)]
struct AccountLoginRow {
    id: String,
    password_hash: String,
    status: AccountStatus,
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

    // 1. Find account by email
    let account = sqlx::query_as::<_, AccountLoginRow>(
        "SELECT id::text, password_hash, status FROM accounts WHERE email = $1 LIMIT 1",
    )
    .bind(&email)
    .fetch_optional(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query account: {e:?}");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })?;

    let Some(account) = account else {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid email or password" })),
        ));
    };

    // 2. Verify password
    let parsed_hash = PasswordHash::new(&account.password_hash).map_err(|e| {
        eprintln!("Invalid stored password hash: {e:?}");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })?;

    if Argon2::default()
        .verify_password(password.as_bytes(), &parsed_hash)
        .is_err()
    {
        return Err((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "message": "Invalid email or password" })),
        ));
    }

    // 3. Check account status
    match account.status {
        AccountStatus::Blocked => {
            return Err((
                StatusCode::FORBIDDEN,
                Json(json!({ "message": "Account is blocked" })),
            ));
        }
        AccountStatus::PendingVerification => {
            return Err((
                StatusCode::FORBIDDEN,
                Json(json!({ "message": "Account is pending verification" })),
            ));
        }
        AccountStatus::Active => {}
    }

    // 4. Generate access & refresh tokens
    let tokens = generate_token(
        &state.jwt_secret,
        TokenParameter {
            account_id: &account.id,
            require_access_token_secs: Some(15 * 60),
            require_refresh_token_secs: Some(7 * 24 * 3600),
        },
    )?;

    let refresh_token = tokens.refresh_token.ok_or_else(|| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })?;

    let access_token = tokens.access_token.ok_or_else(|| {
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })?;

    // 5. Attach refresh token to HttpOnly cookie
    let refresh_cookie = Cookie::build(("refresh_token", refresh_token))
        .http_only(true)
        .secure(true)
        .same_site(SameSite::None)
        .path("/")
        .max_age(time::Duration::days(7))
        .build();

    let jar = jar.add(refresh_cookie);

    Ok((
        StatusCode::OK,
        jar,
        Json(json!({
            "message": "Login successfully",
            "access_token": access_token,
        })),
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
        email, password, confirm_password, phone
    } = body;

    let db = state.db;

    // Check email existance
    let email_exists: bool = sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM accounts WHERE email = $1)"
    )
    .bind(&email)
    .fetch_one(&db)
    .await
    .map_err(|e| {
        eprintln!("Failed to check email existence: {e:?}");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })?;

    if email_exists {
        return Err((
            StatusCode::CONFLICT, // 409 (hoặc StatusCode::BAD_REQUEST)
            Json(json!({ "message": "Email already exists" })),
        ));
    }
    // Validate password, phone
    let isvalid_password: bool = if validate_password(&password) && (&password == &confirm_password) { true } else { false };

    if !isvalid_password {
        return Ok((
            StatusCode::BAD_REQUEST,
            Json(json!({
                "message": "Weak password"
            }))
        ))
    }

    // Hash password
    let argon2 = Argon2::default();
    let hashed_password = argon2
        .hash_password(password.as_bytes())
        .map_err(|e| {
            eprintln!("Failed to hash password: {e:?}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "message": "Internal server error" })),
            )
        })?
        .to_string();

    // Create account with pending_verification type
    let phone = phone
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty());

    sqlx::query(
        "INSERT INTO accounts (email, phone, password_hash, status)
         VALUES ($1, $2, $3, $4)",
    )
    .bind(&email)
    .bind(&phone)
    .bind(&hashed_password)
    .bind(AccountStatus::PendingVerification)
    .execute(&db)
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
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({ "message": "Registered successfully" })),
    ))
}

// Create token
struct TokenParameter<'a> {
    account_id: &'a str,
    require_access_token_secs: Option<u64>,
    require_refresh_token_secs: Option<u64>,
}

struct TokenResponse {
    access_token: Option<String>,
    refresh_token: Option<String>,
}

#[derive(Serialize, Deserialize)]
struct TokenClaims {
    sub: String,
    token_type: String,
    exp: u64,
}

fn sign_jwt(
    account_id: &str,
    token_type: &str,
    encoding_key: &EncodingKey,
    exp: u64,
) -> Result<String, (StatusCode, Json<Value>)> {
    let claims = TokenClaims {
        sub: account_id.to_owned(),
        token_type: token_type.to_owned(),
        exp,
    };

    encode(&Header::default(), &claims, encoding_key).map_err(|e| {
        eprintln!("Failed to generate JWT token: {e:?}");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })
}

fn generate_token(
    secret_key: &str,
    params: TokenParameter<'_>,
) -> Result<TokenResponse, (StatusCode, Json<Value>)> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| {
            eprintln!("SystemTime error: {e:?}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "message": "Internal server error" })),
            )
        })?
        .as_secs();

    let encoding_key = EncodingKey::from_secret(secret_key.as_bytes()).map_err(|e| {
        eprintln!("Invalid JWT secret key: {e:?}");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "message": "Internal server error" })),
        )
    })?;

    let access_token = match params.require_access_token_secs {
        Some(duration) => Some(sign_jwt(
            params.account_id,
            "access",
            &encoding_key,
            now + duration,
        )?),
        None => None,
    };

    let refresh_token = match params.require_refresh_token_secs {
        Some(duration) => Some(sign_jwt(
            params.account_id,
            "refresh",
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

pub fn verify_token(token: &str, secret_key: &str) -> bool {
    let Ok(decoding_key) = DecodingKey::from_secret(secret_key.as_bytes()) else {
        return false;
    };
    decode::<TokenClaims>(token, &decoding_key, &Validation::default()).is_ok()
}