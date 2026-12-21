use std::{
    convert::Infallible,
    net::{IpAddr, SocketAddr},
};

use axum::{
    Json,
    extract::{ConnectInfo, FromRequestParts, Path, Query, State},
    http::{StatusCode, header::USER_AGENT, request::Parts},
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::{FromRow, Postgres, Transaction};

use crate::{
    config::state::AppState,
    modules::{audit::dto::AuditLogListQuery, auth::middleware::AuthUser},
    utils::datetime_validation::parse_optional_timestamp,
};

const DEFAULT_PAGE_LIMIT: u32 = 20;
const MAX_PAGE_LIMIT: u32 = 100;
const MAX_AUDIT_VARCHAR_CHARS: usize = 100;
const MAX_USER_AGENT_CHARS: usize = 1000;

/// Request actor & client metadata captured for writing `system_audit_logs`.
#[derive(Debug, Clone, Default)]
pub struct AuditContext {
    pub account_id: Option<String>,
    pub user_id: Option<String>,
    pub ip_address: Option<String>,
    pub user_agent: Option<String>,
}

impl AuditContext {
    /// Returns a copy with explicit `account_id` / `user_id` for public flows (e.g. register/reset).
    pub fn with_actor(&self, account_id: Option<String>, user_id: Option<String>) -> Self {
        Self {
            account_id,
            user_id,
            ip_address: self.ip_address.clone(),
            user_agent: self.user_agent.clone(),
        }
    }
}

impl<S> FromRequestParts<S> for AuditContext
where
    S: Send + Sync,
{
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let auth_user = parts.extensions.get::<AuthUser>();
        let ip_address = extract_client_ip(parts);
        let user_agent = parts
            .headers
            .get(USER_AGENT)
            .and_then(|v| v.to_str().ok())
            .map(|s| s.trim())
            .filter(|s| !s.is_empty())
            .map(|s| truncate_chars(s, MAX_USER_AGENT_CHARS));

        Ok(Self {
            account_id: auth_user.map(|u| u.account_id.clone()),
            user_id: auth_user.map(|u| u.user_id.clone()),
            ip_address,
            user_agent,
        })
    }
}

/// Payload describing one state change written to `system_audit_logs`.
pub struct AuditEntry<'a> {
    pub action: &'a str,
    pub target_table: &'a str,
    pub target_id: &'a str,
    pub before_state: Option<Value>,
    pub after_state: Option<Value>,
}

#[derive(Serialize, FromRow)]
struct AuditLogSummaryRow {
    id: String,
    actor_name: Option<String>,
    actor_email: Option<String>,
    action: String,
    target_table: String,
    target_id: String,
    ip_address: Option<String>,
    created_at: String,
}

#[derive(Serialize, FromRow)]
struct AuditLogRow {
    id: String,
    account_id: Option<String>,
    user_id: Option<String>,
    actor_name: Option<String>,
    actor_email: Option<String>,
    action: String,
    target_table: String,
    target_id: String,
    before_state: Option<Value>,
    after_state: Option<Value>,
    ip_address: Option<String>,
    user_agent: Option<String>,
    created_at: String,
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

fn is_pg_code(err: &sqlx::Error, code: &str) -> bool {
    err.as_database_error()
        .and_then(|db_err| db_err.code())
        .as_deref()
        == Some(code)
}

fn normalize_optional(raw: Option<String>) -> Option<String> {
    raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn truncate_chars(raw: &str, max_chars: usize) -> String {
    raw.chars().take(max_chars).collect()
}

pub(crate) fn is_valid_uuid_syntax(raw: &str) -> bool {
    let trimmed = raw.trim();
    if trimmed.len() == 36 {
        let bytes = trimmed.as_bytes();
        return [8, 13, 18, 23].iter().all(|&idx| bytes[idx] == b'-')
            && bytes
                .iter()
                .enumerate()
                .all(|(i, &b)| [8, 13, 18, 23].contains(&i) || b.is_ascii_hexdigit());
    }
    trimmed.len() == 32 && trimmed.bytes().all(|b| b.is_ascii_hexdigit())
}

pub(super) fn parse_ip_candidate(raw: &str) -> Option<String> {
    let trimmed = raw.trim().trim_matches('"');
    if trimmed.is_empty() {
        return None;
    }

    if let Ok(ip) = trimmed.parse::<IpAddr>() {
        return Some(ip.to_string());
    }

    // Handle "[ipv6]:port"
    if let Some(after_bracket) = trimmed.strip_prefix('[')
        && let Some((ip_part, port_part)) = after_bracket.split_once("]:")
        && port_part.parse::<u16>().is_ok()
        && let Ok(ip) = ip_part.parse::<IpAddr>()
    {
        return Some(ip.to_string());
    }

    // Handle "ipv4:port"
    if let Some((ip_part, port_part)) = trimmed.rsplit_once(':')
        && !ip_part.contains(':')
        && port_part.parse::<u16>().is_ok()
        && let Ok(ip) = ip_part.parse::<IpAddr>()
    {
        return Some(ip.to_string());
    }

    None
}

fn extract_client_ip(parts: &Parts) -> Option<String> {
    if let Some(forwarded) = parts.headers.get("x-forwarded-for").and_then(|v| v.to_str().ok()) {
        for candidate in forwarded.split(',') {
            if let Some(ip) = parse_ip_candidate(candidate) {
                return Some(ip);
            }
        }
    }

    if let Some(real_ip) = parts.headers.get("x-real-ip").and_then(|v| v.to_str().ok())
        && let Some(ip) = parse_ip_candidate(real_ip)
    {
        return Some(ip);
    }

    parts
        .extensions
        .get::<ConnectInfo<SocketAddr>>()
        .map(|info| info.0.ip().to_string())
}

/// Inserts an audit entry inside the caller's database transaction so logs commit atomically
/// with the state mutation they describe.
pub async fn record_audit_log_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    ctx: &AuditContext,
    entry: AuditEntry<'_>,
) -> Result<(), (StatusCode, Json<Value>)> {
    let account_id = ctx
        .account_id
        .as_deref()
        .filter(|id| is_valid_uuid_syntax(id));
    let user_id = ctx.user_id.as_deref().filter(|id| is_valid_uuid_syntax(id));
    let ip_address = ctx
        .ip_address
        .as_deref()
        .and_then(parse_ip_candidate);

    let action = truncate_chars(entry.action.trim(), MAX_AUDIT_VARCHAR_CHARS);
    let target_table = truncate_chars(entry.target_table.trim(), MAX_AUDIT_VARCHAR_CHARS);
    let target_id = truncate_chars(entry.target_id.trim(), MAX_AUDIT_VARCHAR_CHARS);

    sqlx::query(
        "INSERT INTO system_audit_logs (
            account_id, user_id, action, target_table, target_id,
            before_state, after_state, ip_address, user_agent
         )
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8::inet, $9)",
    )
    .bind(account_id)
    .bind(user_id)
    .bind(&action)
    .bind(&target_table)
    .bind(&target_id)
    .bind(&entry.before_state)
    .bind(&entry.after_state)
    .bind(&ip_address)
    .bind(&ctx.user_agent)
    .execute(&mut **tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to insert system audit log: {e:?}");
        internal_server_error()
    })?;

    Ok(())
}

// ==================== Admin Read Endpoints ====================

#[utoipa::path(
    get,
    path = "/admin/audit-logs",
    tag = "Audit Logs",
    summary = "List system audit logs with pagination and filters (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(AuditLogListQuery),
    responses(
        (status = 200, description = "Paginated system audit logs", content_type = "application/json"),
        (status = 400, description = "Invalid filter parameters", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_audit_logs(
    State(state): State<AppState>,
    Query(query): Query<AuditLogListQuery>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let page = query.page.unwrap_or(1).max(1);
    let limit = query
        .limit
        .unwrap_or(DEFAULT_PAGE_LIMIT)
        .clamp(1, MAX_PAGE_LIMIT);
    let offset = i64::from(page - 1) * i64::from(limit);

    let action = normalize_optional(query.action);
    let target_table = normalize_optional(query.target_table);
    let target_id = normalize_optional(query.target_id);
    let user_id = normalize_optional(query.user_id);
    if let Some(ref uid) = user_id
        && !is_valid_uuid_syntax(uid)
    {
        return Err(bad_request("Invalid user_id UUID"));
    }

    let account_id = normalize_optional(query.account_id);
    if let Some(ref aid) = account_id
        && !is_valid_uuid_syntax(aid)
    {
        return Err(bad_request("Invalid account_id UUID"));
    }

    let from = parse_optional_timestamp(query.from, "from")?;
    let to = parse_optional_timestamp(query.to, "to")?;
    let search = normalize_optional(query.search);
    let sort = query.sort.unwrap_or_default().as_str();

    let total: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
         FROM system_audit_logs sal
         LEFT JOIN users u ON u.id = sal.user_id
         LEFT JOIN accounts a ON a.id = sal.account_id
         WHERE ($1::text IS NULL OR sal.action = $1)
           AND ($2::text IS NULL OR sal.target_table = $2)
           AND ($3::text IS NULL OR sal.target_id = $3)
           AND ($4::text IS NULL OR sal.user_id = $4::uuid)
           AND ($5::text IS NULL OR sal.account_id = $5::uuid)
           AND ($6::text IS NULL OR sal.created_at >= $6::timestamptz)
           AND ($7::text IS NULL OR sal.created_at <= $7::timestamptz)
           AND (
             $8::text IS NULL
             OR sal.action ILIKE '%' || $8 || '%'
             OR sal.target_table ILIKE '%' || $8 || '%'
             OR sal.target_id ILIKE '%' || $8 || '%'
             OR COALESCE(u.name, '') ILIKE '%' || $8 || '%'
             OR COALESCE(a.email, u.email, '') ILIKE '%' || $8 || '%'
           )",
    )
    .bind(&action)
    .bind(&target_table)
    .bind(&target_id)
    .bind(&user_id)
    .bind(&account_id)
    .bind(&from)
    .bind(&to)
    .bind(&search)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to count system audit logs: {e:?}");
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
        sqlx::query_as::<_, AuditLogSummaryRow>(
            "SELECT
                sal.id::text AS id,
                u.name AS actor_name,
                COALESCE(a.email, u.email) AS actor_email,
                sal.action,
                sal.target_table,
                sal.target_id,
                host(sal.ip_address) AS ip_address,
                to_char(sal.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at
             FROM system_audit_logs sal
             LEFT JOIN users u ON u.id = sal.user_id
             LEFT JOIN accounts a ON a.id = sal.account_id
             WHERE ($1::text IS NULL OR sal.action = $1)
               AND ($2::text IS NULL OR sal.target_table = $2)
               AND ($3::text IS NULL OR sal.target_id = $3)
               AND ($4::text IS NULL OR sal.user_id = $4::uuid)
               AND ($5::text IS NULL OR sal.account_id = $5::uuid)
               AND ($6::text IS NULL OR sal.created_at >= $6::timestamptz)
               AND ($7::text IS NULL OR sal.created_at <= $7::timestamptz)
               AND (
                 $8::text IS NULL
                 OR sal.action ILIKE '%' || $8 || '%'
                 OR sal.target_table ILIKE '%' || $8 || '%'
                 OR sal.target_id ILIKE '%' || $8 || '%'
                 OR COALESCE(u.name, '') ILIKE '%' || $8 || '%'
                 OR COALESCE(a.email, u.email, '') ILIKE '%' || $8 || '%'
               )
             ORDER BY
               CASE WHEN $9 = 'asc' THEN sal.created_at END ASC,
               CASE WHEN $9 = 'desc' THEN sal.created_at END DESC,
               sal.id DESC
             LIMIT $10 OFFSET $11",
        )
        .bind(&action)
        .bind(&target_table)
        .bind(&target_id)
        .bind(&user_id)
        .bind(&account_id)
        .bind(&from)
        .bind(&to)
        .bind(&search)
        .bind(sort)
        .bind(i64::from(limit))
        .bind(offset)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list system audit logs: {e:?}");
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
    path = "/admin/audit-logs/filters",
    tag = "Audit Logs",
    summary = "List distinct audit log actions and target tables (Admin/Operator)",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "Available filter values", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_audit_log_filters(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let actions = sqlx::query_scalar::<_, String>(
        "SELECT DISTINCT action FROM system_audit_logs ORDER BY action ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query audit log actions: {e:?}");
        internal_server_error()
    })?;

    let target_tables = sqlx::query_scalar::<_, String>(
        "SELECT DISTINCT target_table FROM system_audit_logs ORDER BY target_table ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query audit log target tables: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "actions": actions,
            "target_tables": target_tables,
        })),
    ))
}

#[utoipa::path(
    get,
    path = "/admin/audit-logs/{id}",
    tag = "Audit Logs",
    summary = "Get detail of a single system audit log record (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Audit log UUID")),
    responses(
        (status = 200, description = "Audit log detail", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "Audit log not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_audit_log_detail(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Audit log not found"));
    }

    let log = sqlx::query_as::<_, AuditLogRow>(
        "SELECT
            sal.id::text AS id,
            sal.account_id::text AS account_id,
            sal.user_id::text AS user_id,
            u.name AS actor_name,
            COALESCE(a.email, u.email) AS actor_email,
            sal.action,
            sal.target_table,
            sal.target_id,
            sal.before_state,
            sal.after_state,
            host(sal.ip_address) AS ip_address,
            sal.user_agent,
            to_char(sal.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at
         FROM system_audit_logs sal
         LEFT JOIN users u ON u.id = sal.user_id
         LEFT JOIN accounts a ON a.id = sal.account_id
         WHERE sal.id = $1::uuid
         LIMIT 1",
    )
    .bind(&id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Audit log not found");
        }
        eprintln!("Failed to query audit log detail: {e:?}");
        internal_server_error()
    })?;

    let Some(log) = log else {
        return Err(not_found("Audit log not found"));
    };

    Ok((StatusCode::OK, Json(json!({ "log": log }))))
}
