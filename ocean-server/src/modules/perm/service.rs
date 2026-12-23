use axum::{
    Extension, Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::{FromRow, PgConnection};

use crate::{
    config::{r#enum::UserRole, state::AppState},
    modules::{
        audit::service::{AuditContext, AuditEntry, record_audit_log_in_tx},
        auth::middleware::{AuthUser, ensure_role_hierarchy_guard},
        perm::{
            dto::{
                AssignPermissionRequest, GroupPermUpdateParameter, RemovePermGroupRequest,
                UnassignPermissionRequest,
            },
            perm_data::PERMISSION_CATALOG,
        },
    },
};

const MAX_GROUP_NAME_CHARS: usize = 100;
const MAX_GROUP_DESCRIPTION_CHARS: usize = 300;

#[derive(Serialize, FromRow)]
struct PermissionGroupRow {
    id: String,
    group_name: String,
    description: Option<String>,
    permissions: Vec<String>,
}

#[derive(Serialize, FromRow)]
struct UserPermissionRow {
    id: String,
    user_id: String,
    group_id: Option<String>,
    permissions: Vec<String>,
}

#[derive(FromRow)]
struct UserPermissionDetailRow {
    user_id: String,
    group_id: Option<String>,
    group_name: Option<String>,
    group_permissions: Vec<String>,
    user_permissions: Vec<String>,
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

fn not_found(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::NOT_FOUND, Json(json!({ "message": message })))
}

pub(super) fn normalize_optional_str(input: Option<String>) -> Option<String> {
    input.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

pub(super) fn normalize_permissions(perms: Vec<String>) -> Vec<String> {
    let mut normalized = Vec::with_capacity(perms.len());
    for perm in perms {
        let trimmed = perm.trim();
        if !trimmed.is_empty() && !normalized.iter().any(|existing| existing == trimmed) {
            normalized.push(trimmed.to_string());
        }
    }
    normalized
}

pub(super) fn merge_effective_permissions(
    group_permissions: &[String],
    user_permissions: &[String],
) -> Vec<String> {
    let mut effective = group_permissions.to_vec();
    for perm in user_permissions {
        if !effective.iter().any(|existing| existing == perm) {
            effective.push(perm.clone());
        }
    }
    effective
}

pub(super) fn validate_group_name(raw: String) -> Result<String, (StatusCode, Json<Value>)> {
    let trimmed = raw.trim().to_string();
    if trimmed.is_empty() {
        return Err(bad_request("Group name is required"));
    }
    if trimmed.chars().count() > MAX_GROUP_NAME_CHARS {
        return Err(bad_request("Group name must be at most 100 characters"));
    }
    if !trimmed.chars().all(|ch| ch.is_alphanumeric() || ch == ' ') {
        return Err(bad_request(
            "Group name must not contain special characters",
        ));
    }
    Ok(trimmed)
}

pub(super) fn validate_description(
    raw: Option<String>,
) -> Result<Option<String>, (StatusCode, Json<Value>)> {
    let normalized = normalize_optional_str(raw);
    if let Some(ref desc) = normalized
        && desc.chars().count() > MAX_GROUP_DESCRIPTION_CHARS
    {
        return Err(bad_request("Description must be at most 300 characters"));
    }
    Ok(normalized)
}

fn is_pg_code(err: &sqlx::Error, target_code: &str) -> bool {
    err.as_database_error()
        .and_then(|db_err| db_err.code())
        .as_deref()
        == Some(target_code)
}

fn map_perm_db_error(err: sqlx::Error, context: &str) -> (StatusCode, Json<Value>) {
    if is_pg_code(&err, "23505") {
        return (
            StatusCode::CONFLICT,
            Json(json!({ "message": "Permission group name already exists" })),
        );
    }

    eprintln!("{context}: {err:?}");
    internal_server_error()
}

// List all permission groups
#[utoipa::path(
    get,
    path = "/admin/perm/groups",
    tag = "Permission",
    summary = "List all permission groups",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "Permission groups list", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_perm_groups(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let groups = sqlx::query_as::<_, PermissionGroupRow>(
        "SELECT id::text, group_name, description, permissions
         FROM permission_groups
         ORDER BY created_at DESC, group_name ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to list permission groups: {e:?}");
        internal_server_error()
    })?;

    Ok((StatusCode::OK, Json(json!({ "groups": groups }))))
}

// Get user permissions by user_id
#[utoipa::path(
    get,
    path = "/admin/perm/user/{user_id}",
    tag = "Permission",
    summary = "Get assigned permission group and individual permissions for a user",
    security(("bearer_auth" = [])),
    params(
        ("user_id" = String, Path, description = "User UUID")
    ),
    responses(
        (status = 200, description = "User permissions detail", content_type = "application/json"),
        (status = 404, description = "User not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_user_permissions(
    State(state): State<AppState>,
    Path(user_id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let user_id = user_id.trim().to_string();
    if user_id.is_empty() {
        return Err(not_found("User not found"));
    }

    let detail = sqlx::query_as::<_, UserPermissionDetailRow>(
        "SELECT u.id::text AS user_id,
                up.group_id::text AS group_id,
                pg.group_name AS group_name,
                COALESCE(pg.permissions, '{}') AS group_permissions,
                COALESCE(up.permissions, '{}') AS user_permissions
         FROM users u
         LEFT JOIN user_permissions up ON up.user_id = u.id
         LEFT JOIN permission_groups pg ON pg.id = up.group_id
         WHERE u.id = $1::uuid
         LIMIT 1",
    )
    .bind(&user_id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("User not found");
        }
        eprintln!("Failed to query user permissions: {e:?}");
        internal_server_error()
    })?;

    let Some(detail) = detail else {
        return Err(not_found("User not found"));
    };

    let effective_permissions =
        merge_effective_permissions(&detail.group_permissions, &detail.user_permissions);

    Ok((
        StatusCode::OK,
        Json(json!({
            "user_id": detail.user_id,
            "group_id": detail.group_id,
            "group_name": detail.group_name,
            "group_permissions": detail.group_permissions,
            "user_permissions": detail.user_permissions,
            "effective_permissions": effective_permissions,
        })),
    ))
}

// List available permissions catalog
#[utoipa::path(
    get,
    path = "/admin/perm/available",
    tag = "Permission",
    summary = "List all available permissions in the system catalog",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "Available permissions catalog", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_available_permissions() -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    Ok((
        StatusCode::OK,
        Json(json!({ "permissions": PERMISSION_CATALOG })),
    ))
}

// Add and update permission group
#[utoipa::path(
    post,
    path = "/admin/perm/update-group",
    tag = "Permission",
    summary = "Create or update a permission group (supports renaming)",
    security(("bearer_auth" = [])),
    request_body = GroupPermUpdateParameter,
    responses(
        (status = 200, description = "Permission group updated successfully", content_type = "application/json"),
        (status = 201, description = "Permission group created successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Group not found", content_type = "application/json"),
        (status = 409, description = "Permission group name already exists", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_perm_group(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<GroupPermUpdateParameter>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let group_id = normalize_optional_str(body.id);
    let group_name = validate_group_name(body.group_name)?;
    let description = validate_description(body.description)?;
    let permissions = body.permissions.map(normalize_permissions);

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start perm group transaction: {e:?}");
        internal_server_error()
    })?;

    match group_id {
        None => {
            let group = sqlx::query_as::<_, PermissionGroupRow>(
                "INSERT INTO permission_groups (group_name, description, permissions)
                 VALUES ($1, $2, COALESCE($3, '{}'))
                 RETURNING id::text, group_name, description, permissions",
            )
            .bind(&group_name)
            .bind(&description)
            .bind(&permissions)
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| map_perm_db_error(e, "Failed to create permission group"))?;

            record_audit_log_in_tx(
                &mut tx,
                &audit,
                AuditEntry {
                    action: "perm.group.create",
                    target_table: "permission_groups",
                    target_id: &group.id,
                    before_state: None,
                    after_state: serde_json::to_value(&group).ok(),
                },
            )
            .await?;

            tx.commit().await.map_err(|e| {
                eprintln!("Failed to commit create permission group transaction: {e:?}");
                internal_server_error()
            })?;

            Ok((
                StatusCode::CREATED,
                Json(json!({
                    "message": "Permission group created successfully",
                    "group": group,
                })),
            ))
        }
        Some(id) => {
            let before = sqlx::query_as::<_, PermissionGroupRow>(
                "SELECT id::text, group_name, description, permissions
                 FROM permission_groups
                 WHERE id = $1::uuid
                 LIMIT 1
                 FOR UPDATE",
            )
            .bind(&id)
            .fetch_optional(&mut *tx)
            .await
            .map_err(|e| {
                if is_pg_code(&e, "22P02") {
                    return not_found("Group not found");
                }
                eprintln!("Failed to fetch permission group before update: {e:?}");
                internal_server_error()
            })?;

            let Some(before) = before else {
                return Err(not_found("Group not found"));
            };

            let group = sqlx::query_as::<_, PermissionGroupRow>(
                "UPDATE permission_groups
                 SET group_name = $2,
                     description = $3,
                     permissions = COALESCE($4, permissions),
                     updated_at = NOW()
                 WHERE id = $1::uuid
                 RETURNING id::text, group_name, description, permissions",
            )
            .bind(&id)
            .bind(&group_name)
            .bind(&description)
            .bind(&permissions)
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| map_perm_db_error(e, "Failed to update permission group"))?;

            record_audit_log_in_tx(
                &mut tx,
                &audit,
                AuditEntry {
                    action: "perm.group.update",
                    target_table: "permission_groups",
                    target_id: &group.id,
                    before_state: serde_json::to_value(&before).ok(),
                    after_state: serde_json::to_value(&group).ok(),
                },
            )
            .await?;

            tx.commit().await.map_err(|e| {
                eprintln!("Failed to commit update permission group transaction: {e:?}");
                internal_server_error()
            })?;

            Ok((
                StatusCode::OK,
                Json(json!({
                    "message": "Permission group updated successfully",
                    "group": group,
                })),
            ))
        }
    }
}

// Remove permission group
#[utoipa::path(
    post,
    path = "/admin/perm/remove-group",
    tag = "Permission",
    summary = "Delete a permission group by ID",
    security(("bearer_auth" = [])),
    request_body = RemovePermGroupRequest,
    responses(
        (status = 200, description = "Permission group removed successfully", content_type = "application/json"),
        (status = 404, description = "Group not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn remove_perm_group(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<RemovePermGroupRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = body.id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Group not found"));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start remove permission group transaction: {e:?}");
        internal_server_error()
    })?;

    let deleted = sqlx::query_as::<_, PermissionGroupRow>(
        "DELETE FROM permission_groups
         WHERE id = $1::uuid
         RETURNING id::text, group_name, description, permissions",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Group not found");
        }
        eprintln!("Failed to remove permission group: {e:?}");
        internal_server_error()
    })?;

    let Some(deleted) = deleted else {
        return Err(not_found("Group not found"));
    };

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "perm.group.delete",
            target_table: "permission_groups",
            target_id: &deleted.id,
            before_state: serde_json::to_value(&deleted).ok(),
            after_state: None,
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit remove permission group transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Permission group removed successfully",
            "id": deleted.id,
        })),
    ))
}

async fn lock_target_user_role(
    conn: &mut PgConnection,
    user_id: &str,
    not_found_message: &str,
) -> Result<Option<UserRole>, (StatusCode, Json<Value>)> {
    sqlx::query_scalar::<_, Option<UserRole>>(
        "SELECT role FROM users WHERE id = $1::uuid LIMIT 1 FOR UPDATE",
    )
    .bind(user_id)
    .fetch_optional(conn)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found(not_found_message);
        }
        eprintln!("Failed to lock target user role: {e:?}");
        internal_server_error()
    })?
    .ok_or_else(|| not_found(not_found_message))
}

// Assign permission
#[utoipa::path(
    post,
    path = "/admin/perm/assign",
    tag = "Permission",
    summary = "Assign a permission group and/or individual permissions to a user",
    security(("bearer_auth" = [])),
    request_body = AssignPermissionRequest,
    responses(
        (status = 200, description = "Permissions assigned successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 403, description = "Forbidden by role hierarchy", content_type = "application/json"),
        (status = 404, description = "User or permission group not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn assign_permission(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Json(body): Json<AssignPermissionRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let user_id = body.user_id.trim().to_string();
    if user_id.is_empty() {
        return Err(not_found("User or permission group not found"));
    }

    let group_id = normalize_optional_str(body.group_id);
    let permissions = body
        .permissions
        .map(normalize_permissions)
        .filter(|p| !p.is_empty());

    if group_id.is_none() && permissions.is_none() {
        return Err(bad_request(
            "Provide group_id or at least one permission to assign",
        ));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start assign permission transaction: {e:?}");
        internal_server_error()
    })?;

    let target_role =
        lock_target_user_role(&mut tx, &user_id, "User or permission group not found").await?;
    ensure_role_hierarchy_guard(auth_user.role, target_role, None)?;

    let before = sqlx::query_as::<_, UserPermissionRow>(
        "SELECT id::text, user_id::text, group_id::text, permissions
         FROM user_permissions
         WHERE user_id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&user_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("User or permission group not found");
        }
        eprintln!("Failed to load existing user permissions: {e:?}");
        internal_server_error()
    })?;

    let assigned = sqlx::query_as::<_, UserPermissionRow>(
        "INSERT INTO user_permissions (user_id, group_id, permissions)
         VALUES ($1::uuid, $2::uuid, COALESCE($3, '{}'))
         ON CONFLICT (user_id) DO UPDATE
         SET group_id = COALESCE(EXCLUDED.group_id, user_permissions.group_id),
             permissions = CASE
                 WHEN $3 IS NULL THEN user_permissions.permissions
                 ELSE ARRAY(
                     SELECT DISTINCT p
                     FROM unnest(user_permissions.permissions || $3) AS p
                 )
             END,
             updated_at = NOW()
         RETURNING id::text, user_id::text, group_id::text, permissions",
    )
    .bind(&user_id)
    .bind(&group_id)
    .bind(&permissions)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") || is_pg_code(&e, "23503") {
            return not_found("User or permission group not found");
        }
        map_perm_db_error(e, "Failed to assign permission")
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "perm.user.assign",
            target_table: "user_permissions",
            target_id: &assigned.id,
            before_state: before.and_then(|row| serde_json::to_value(&row).ok()),
            after_state: serde_json::to_value(&assigned).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit assign permission transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Permissions assigned successfully",
            "user_permissions": assigned,
        })),
    ))
}

// Unassign permission
#[utoipa::path(
    post,
    path = "/admin/perm/unassign",
    tag = "Permission",
    summary = "Unassign a permission group and/or individual permissions from a user",
    security(("bearer_auth" = [])),
    request_body = UnassignPermissionRequest,
    responses(
        (status = 200, description = "Permissions unassigned successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 403, description = "Forbidden by role hierarchy", content_type = "application/json"),
        (status = 404, description = "User permissions not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn unassign_permision(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Json(body): Json<UnassignPermissionRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let user_id = body.user_id.trim().to_string();
    if user_id.is_empty() {
        return Err(not_found("User permissions not found"));
    }

    let remove_perms = body
        .permissions
        .map(normalize_permissions)
        .filter(|p| !p.is_empty());

    if !body.remove_group && remove_perms.is_none() {
        return Err(bad_request(
            "Provide remove_group = true or at least one permission to unassign",
        ));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start unassign permission transaction: {e:?}");
        internal_server_error()
    })?;

    let target_role = lock_target_user_role(&mut tx, &user_id, "User permissions not found").await?;
    ensure_role_hierarchy_guard(auth_user.role, target_role, None)?;

    let before = sqlx::query_as::<_, UserPermissionRow>(
        "SELECT id::text, user_id::text, group_id::text, permissions
         FROM user_permissions
         WHERE user_id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&user_id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("User permissions not found");
        }
        eprintln!("Failed to query user permissions before unassign: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = before else {
        return Err(not_found("User permissions not found"));
    };

    let updated = sqlx::query_as::<_, UserPermissionRow>(
        "UPDATE user_permissions
         SET group_id = CASE WHEN $2 THEN NULL ELSE group_id END,
             permissions = CASE
                 WHEN $3::text[] IS NULL THEN permissions
                 ELSE ARRAY(
                     SELECT p
                     FROM unnest(permissions) AS p
                     WHERE NOT (p = ANY($3::text[]))
                 )
             END,
             updated_at = NOW()
         WHERE user_id = $1::uuid
         RETURNING id::text, user_id::text, group_id::text, permissions",
    )
    .bind(&user_id)
    .bind(body.remove_group)
    .bind(&remove_perms)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| map_perm_db_error(e, "Failed to unassign permission"))?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "perm.user.unassign",
            target_table: "user_permissions",
            target_id: &updated.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&updated).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit unassign permission transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Permissions unassigned successfully",
            "user_permissions": updated,
        })),
    ))
}