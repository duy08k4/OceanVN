use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::{FromRow, PgConnection};

use crate::{
    config::{
        r#enum::{AccountStatus, UserRole, UserSex},
        state::AppState,
    },
    modules::{
        audit::service::{AuditContext, AuditEntry, is_valid_uuid_syntax, record_audit_log_in_tx},
        auth::{middleware::AuthUser, service::revoke_all_account_sessions},
        users::dto::{
            AccountStatusFilter, AdminUpdateUserRequest, AdminUserListQuery, UpdateUserRoleRequest,
            UpdateUserStatusRequest, UserRoleFilter, UserSortOrder,
        },
    },
};

const DEFAULT_PAGE_LIMIT: u32 = 20;
const MAX_PAGE_LIMIT: u32 = 100;

macro_rules! user_select_sql {
    ($suffix:literal) => {
        concat!(
            "SELECT
                u.id::text AS id,
                u.account_id::text AS account_id,
                u.name,
                COALESCE(u.email, a.email) AS email,
                COALESCE(u.phone, a.phone) AS phone,
                u.address,
                u.sex,
                u.role,
                u.avatar_media_id::text AS avatar_media_id,
                a.status AS account_status,
                to_char(a.email_verified_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS email_verified_at,
                to_char(a.phone_verified_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS phone_verified_at,
                to_char(a.last_login_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS last_login_at,
                COALESCE(a.failed_login_attempts, 0) AS failed_login_attempts,
                to_char(a.locked_until AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS locked_until,
                up.group_id::text AS permission_group_id,
                pg.group_name AS permission_group_name,
                COALESCE(up.permissions, '{}') AS direct_permissions,
                to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                to_char(u.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
             FROM users u
             LEFT JOIN accounts a ON a.id = u.account_id
             LEFT JOIN user_permissions up ON up.user_id = u.id
             LEFT JOIN permission_groups pg ON pg.id = up.group_id ",
            $suffix
        )
    };
}

#[derive(Serialize, FromRow)]
struct AdminUserListRow {
    id: String,
    name: String,
    email: Option<String>,
    role: Option<UserRole>,
    account_status: Option<AccountStatus>,
    permission_group_name: Option<String>,
    last_login_at: Option<String>,
    created_at: String,
}

#[derive(Serialize, FromRow)]
struct AdminUserDetailRow {
    id: String,
    account_id: Option<String>,
    name: String,
    email: Option<String>,
    phone: Option<String>,
    address: Option<String>,
    sex: Option<UserSex>,
    role: Option<UserRole>,
    avatar_media_id: Option<String>,
    account_status: Option<AccountStatus>,
    email_verified_at: Option<String>,
    phone_verified_at: Option<String>,
    last_login_at: Option<String>,
    failed_login_attempts: i32,
    locked_until: Option<String>,
    permission_group_id: Option<String>,
    permission_group_name: Option<String>,
    direct_permissions: Vec<String>,
    created_at: String,
    updated_at: String,
}

#[derive(FromRow)]
struct UserLockRow {
    id: String,
    account_id: Option<String>,
    role: Option<UserRole>,
    name: String,
    phone: Option<String>,
    address: Option<String>,
    sex: Option<UserSex>,
}

#[derive(FromRow)]
struct AccountStatusLockRow {
    status: AccountStatus,
    failed_login_attempts: i32,
    locked_until: Option<String>,
}

fn internal_server_error() -> (StatusCode, Json<Value>) {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "message": "Internal server error" })),
    )
}

fn bad_request(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::BAD_REQUEST, Json(json!({ "message": message })))
}

fn forbidden(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::FORBIDDEN, Json(json!({ "message": message })))
}

fn not_found(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::NOT_FOUND, Json(json!({ "message": message })))
}

fn normalize_optional(raw: Option<String>) -> Option<String> {
    raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

pub(super) fn validate_target_status(
    status: AccountStatus,
) -> Result<AccountStatus, (StatusCode, Json<Value>)> {
    match status {
        AccountStatus::Active | AccountStatus::Blocked => Ok(status),
        AccountStatus::PendingVerification => {
            Err(bad_request("Target status must be active or blocked"))
        }
    }
}

pub(super) fn ensure_superadmin_guard(
    actor_role: Option<UserRole>,
    target_role: Option<UserRole>,
    new_role: Option<UserRole>,
) -> Result<(), (StatusCode, Json<Value>)> {
    let involves_superadmin = target_role == Some(UserRole::Superadmin)
        || new_role == Some(UserRole::Superadmin);
    if involves_superadmin && actor_role != Some(UserRole::Superadmin) {
        return Err(forbidden(
            "Only superadmin can modify or assign a superadmin account",
        ));
    }
    Ok(())
}

async fn fetch_user_detail_with_conn(
    conn: &mut PgConnection,
    user_id: &str,
) -> Result<Option<AdminUserDetailRow>, (StatusCode, Json<Value>)> {
    sqlx::query_as::<_, AdminUserDetailRow>(user_select_sql!("WHERE u.id = $1::uuid LIMIT 1"))
        .bind(user_id)
        .fetch_optional(&mut *conn)
        .await
        .map_err(|e| {
            eprintln!("Failed to load user detail: {e:?}");
            internal_server_error()
        })
}

async fn lock_target_user<'e>(
    conn: &mut PgConnection,
    user_id: &str,
) -> Result<UserLockRow, (StatusCode, Json<Value>)> {
    if !is_valid_uuid_syntax(user_id) {
        return Err(not_found("User not found"));
    }

    sqlx::query_as::<_, UserLockRow>(
        "SELECT id::text, account_id::text, role, name, phone, address, sex
         FROM users
         WHERE id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(user_id)
    .fetch_optional(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to lock user row: {e:?}");
        internal_server_error()
    })?
    .ok_or_else(|| not_found("User not found"))
}

// ==================== Admin Read Endpoints ====================

#[utoipa::path(
    get,
    path = "/admin/users",
    tag = "Users",
    summary = "List users and account status with pagination and filters (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(AdminUserListQuery),
    responses(
        (status = 200, description = "Paginated users list", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_admin_users(
    State(state): State<AppState>,
    Query(query): Query<AdminUserListQuery>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let page = query.page.unwrap_or(1).max(1);
    let limit = query
        .limit
        .unwrap_or(DEFAULT_PAGE_LIMIT)
        .clamp(1, MAX_PAGE_LIMIT);
    let offset = i64::from(page - 1) * i64::from(limit);

    let search = normalize_optional(query.search);
    let role = query.role.unwrap_or(UserRoleFilter::All).as_filter_str();
    let status = query
        .status
        .unwrap_or(AccountStatusFilter::All)
        .as_filter_str();
    let sort = query.sort.unwrap_or(UserSortOrder::Newest).as_str();

    let total: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
         FROM users u
         LEFT JOIN accounts a ON a.id = u.account_id
         WHERE ($1::text IS NULL OR u.role::text = $1)
           AND ($2::text IS NULL OR a.status::text = $2)
           AND (
             $3::text IS NULL
             OR u.name ILIKE '%' || $3 || '%'
             OR COALESCE(u.email, a.email, '') ILIKE '%' || $3 || '%'
             OR COALESCE(u.phone, a.phone, '') ILIKE '%' || $3 || '%'
           )",
    )
    .bind(role)
    .bind(status)
    .bind(&search)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to count users: {e:?}");
        internal_server_error()
    })?;

    let total_pages = if total == 0 {
        1
    } else {
        (total as u64).div_ceil(u64::from(limit))
    };

    let items = if total == 0 {
        Vec::new()
    } else {
        sqlx::query_as::<_, AdminUserListRow>(
            "SELECT
                u.id::text AS id,
                u.name,
                COALESCE(u.email, a.email) AS email,
                u.role,
                a.status AS account_status,
                pg.group_name AS permission_group_name,
                to_char(a.last_login_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS last_login_at,
                to_char(u.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at
             FROM users u
             LEFT JOIN accounts a ON a.id = u.account_id
             LEFT JOIN user_permissions up ON up.user_id = u.id
             LEFT JOIN permission_groups pg ON pg.id = up.group_id
             WHERE ($1::text IS NULL OR u.role::text = $1)
               AND ($2::text IS NULL OR a.status::text = $2)
               AND (
                 $3::text IS NULL
                 OR u.name ILIKE '%' || $3 || '%'
                 OR COALESCE(u.email, a.email, '') ILIKE '%' || $3 || '%'
                 OR COALESCE(u.phone, a.phone, '') ILIKE '%' || $3 || '%'
               )
             ORDER BY
               CASE WHEN $4 = 'name_asc' THEN u.name END ASC,
               CASE WHEN $4 = 'oldest' THEN u.created_at END ASC,
               CASE WHEN $4 = 'newest' THEN u.created_at END DESC,
               u.created_at DESC
             LIMIT $5 OFFSET $6",
        )
        .bind(role)
        .bind(status)
        .bind(&search)
        .bind(sort)
        .bind(i64::from(limit))
        .bind(offset)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list users: {e:?}");
            internal_server_error()
        })?
    };

    Ok((
        StatusCode::OK,
        Json(json!({
            "items": items,
            "total": total,
            "page": page,
            "limit": limit,
            "total_pages": total_pages,
        })),
    ))
}

#[utoipa::path(
    get,
    path = "/admin/users/{user_id}",
    tag = "Users",
    summary = "Get a user profile with linked account status and permissions (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("user_id" = String, Path, description = "User UUID")),
    responses(
        (status = 200, description = "User detail", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "User not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_admin_user_detail(
    State(state): State<AppState>,
    Path(user_id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let user_id = user_id.trim().to_string();
    if !is_valid_uuid_syntax(&user_id) {
        return Err(not_found("User not found"));
    }

    let mut conn = state.db.acquire().await.map_err(|e| {
        eprintln!("Failed to acquire DB connection: {e:?}");
        internal_server_error()
    })?;

    let Some(user) = fetch_user_detail_with_conn(&mut conn, &user_id).await? else {
        return Err(not_found("User not found"));
    };

    Ok((StatusCode::OK, Json(json!({ "user": user }))))
}

// ==================== Admin Write Endpoints ====================

#[utoipa::path(
    patch,
    path = "/admin/users/{user_id}/status",
    tag = "Users",
    summary = "Activate, unlock, or block a user account (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("user_id" = String, Path, description = "User UUID")),
    request_body = UpdateUserStatusRequest,
    responses(
        (status = 200, description = "Account status updated", content_type = "application/json"),
        (status = 400, description = "Invalid status or self-block", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "User not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_user_status(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Path(user_id): Path<String>,
    Json(body): Json<UpdateUserStatusRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let target_status = validate_target_status(body.status)?;
    let user_id = user_id.trim().to_string();

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update user status transaction: {e:?}");
        internal_server_error()
    })?;

    let target_user = lock_target_user(&mut tx, &user_id).await?;
    ensure_superadmin_guard(auth_user.role, target_user.role, None)?;

    let Some(account_id) = target_user.account_id else {
        return Err(bad_request("User does not have a linked login account"));
    };

    if account_id == auth_user.account_id && target_status == AccountStatus::Blocked {
        return Err(bad_request("You cannot block your own account"));
    }

    let before_acc = sqlx::query_as::<_, AccountStatusLockRow>(
        "SELECT
            status,
            failed_login_attempts,
            to_char(locked_until AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS locked_until
         FROM accounts
         WHERE id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&account_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to lock target account: {e:?}");
        internal_server_error()
    })?
    .ok_or_else(|| not_found("User account not found"))?;

    let after_acc = if target_status == AccountStatus::Active {
        sqlx::query_as::<_, AccountStatusLockRow>(
            "UPDATE accounts
             SET status = 'active'::account_status,
                 failed_login_attempts = 0,
                 locked_until = NULL,
                 updated_at = NOW()
             WHERE id = $1::uuid
             RETURNING
                 status,
                 failed_login_attempts,
                 to_char(locked_until AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS locked_until",
        )
        .bind(&account_id)
        .fetch_one(&mut *tx)
        .await
    } else {
        let row = sqlx::query_as::<_, AccountStatusLockRow>(
            "UPDATE accounts
             SET status = 'blocked'::account_status,
                 updated_at = NOW()
             WHERE id = $1::uuid
             RETURNING
                 status,
                 failed_login_attempts,
                 to_char(locked_until AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS locked_until",
        )
        .bind(&account_id)
        .fetch_one(&mut *tx)
        .await;
        if row.is_ok() {
            revoke_all_account_sessions(&mut tx, &account_id).await?;
        }
        row
    }
    .map_err(|e| {
        eprintln!("Failed to update account status: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "users.status.update",
            target_table: "accounts",
            target_id: &account_id,
            before_state: Some(json!({
                "user_id": target_user.id,
                "status": before_acc.status,
                "failed_login_attempts": before_acc.failed_login_attempts,
                "locked_until": before_acc.locked_until,
            })),
            after_state: Some(json!({
                "user_id": target_user.id,
                "status": after_acc.status,
                "failed_login_attempts": after_acc.failed_login_attempts,
                "locked_until": after_acc.locked_until,
            })),
        },
    )
    .await?;

    let updated = fetch_user_detail_with_conn(&mut tx, &user_id)
        .await?
        .ok_or_else(internal_server_error)?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update user status transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated account status successfully",
            "user": updated,
        })),
    ))
}

#[utoipa::path(
    patch,
    path = "/admin/users/{user_id}/role",
    tag = "Users",
    summary = "Change a user's role (Admin/Operator; Superadmin required for superadmin role)",
    security(("bearer_auth" = [])),
    params(("user_id" = String, Path, description = "User UUID")),
    request_body = UpdateUserRoleRequest,
    responses(
        (status = 200, description = "User role updated", content_type = "application/json"),
        (status = 400, description = "Cannot change own role", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "User not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_user_role(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Path(user_id): Path<String>,
    Json(body): Json<UpdateUserRoleRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let user_id = user_id.trim().to_string();
    if !is_valid_uuid_syntax(&user_id) {
        return Err(not_found("User not found"));
    }

    if user_id == auth_user.user_id {
        return Err(bad_request("You cannot change your own role"));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update user role transaction: {e:?}");
        internal_server_error()
    })?;

    let target_user = lock_target_user(&mut tx, &user_id).await?;
    ensure_superadmin_guard(auth_user.role, target_user.role, Some(body.role))?;

    sqlx::query(
        "UPDATE users
         SET role = $2,
             updated_at = NOW()
         WHERE id = $1::uuid",
    )
    .bind(&user_id)
    .bind(body.role)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update user role: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "users.role.update",
            target_table: "users",
            target_id: &target_user.id,
            before_state: Some(json!({ "role": target_user.role })),
            after_state: Some(json!({ "role": body.role })),
        },
    )
    .await?;

    let updated = fetch_user_detail_with_conn(&mut tx, &user_id)
        .await?
        .ok_or_else(internal_server_error)?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update user role transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated user role successfully",
            "user": updated,
        })),
    ))
}

#[utoipa::path(
    patch,
    path = "/admin/users/{user_id}",
    tag = "Users",
    summary = "Update a user's basic profile fields (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("user_id" = String, Path, description = "User UUID")),
    request_body = AdminUpdateUserRequest,
    responses(
        (status = 200, description = "User profile updated", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "User not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_user_profile(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Path(user_id): Path<String>,
    Json(body): Json<AdminUpdateUserRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let user_id = user_id.trim().to_string();
    if !is_valid_uuid_syntax(&user_id) {
        return Err(not_found("User not found"));
    }

    if body.name.is_none() && body.phone.is_none() && body.address.is_none() && body.sex.is_none() {
        return Err(bad_request("Provide at least one field to update"));
    }

    let name = match body.name {
        Some(n) => {
            let trimmed = n.trim().to_string();
            if trimmed.is_empty() {
                return Err(bad_request("Name cannot be empty"));
            }
            Some(trimmed)
        }
        None => None,
    };
    let phone = normalize_optional(body.phone);
    let address = normalize_optional(body.address);

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update user profile transaction: {e:?}");
        internal_server_error()
    })?;

    let target_user = lock_target_user(&mut tx, &user_id).await?;
    ensure_superadmin_guard(auth_user.role, target_user.role, None)?;

    sqlx::query(
        "UPDATE users
         SET name = COALESCE($2, name),
             phone = COALESCE($3, phone),
             address = COALESCE($4, address),
             sex = COALESCE($5, sex),
             updated_at = NOW()
         WHERE id = $1::uuid",
    )
    .bind(&user_id)
    .bind(&name)
    .bind(&phone)
    .bind(&address)
    .bind(body.sex)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update user profile: {e:?}");
        internal_server_error()
    })?;

    let updated = fetch_user_detail_with_conn(&mut tx, &user_id)
        .await?
        .ok_or_else(internal_server_error)?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "users.profile.update",
            target_table: "users",
            target_id: &target_user.id,
            before_state: Some(json!({
                "name": target_user.name,
                "phone": target_user.phone,
                "address": target_user.address,
                "sex": target_user.sex,
            })),
            after_state: Some(json!({
                "name": updated.name,
                "phone": updated.phone,
                "address": updated.address,
                "sex": updated.sex,
            })),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update user profile transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated user profile successfully",
            "user": updated,
        })),
    ))
}
