use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::FromRow;

use crate::{
    config::state::AppState,
    modules::{
        audit::service::{AuditContext, AuditEntry, record_audit_log_in_tx},
        documents::dto::{
            DocumentListQuery, DocumentSortOption, DocumentUpsertRequest, DocumentYearPeriod,
        },
    },
};

const MAX_RELEASE_YEAR_CHARS: usize = 10;
const DEFAULT_PAGE_LIMIT: u32 = 20;
const MAX_PAGE_LIMIT: u32 = 100;

#[derive(Serialize, FromRow)]
struct DocumentRow {
    id: String,
    name: String,
    path: String,
    release_year: Option<String>,
    author: Option<String>,
    locality: Option<String>,
    #[sqlx(rename = "abstract")]
    #[serde(rename = "abstract")]
    abstract_text: Option<String>,
    created_at: String,
    updated_at: String,
}

#[derive(Serialize, FromRow)]
struct DocumentAdminListRow {
    id: String,
    name: String,
    path: String,
    release_year: Option<String>,
    author: Option<String>,
    locality: Option<String>,
    created_at: String,
    updated_at: String,
}

#[derive(Debug)]
pub(super) struct ValidatedDocumentInput {
    pub(super) name: String,
    pub(super) path: String,
    pub(super) release_year: Option<String>,
    pub(super) author: Option<String>,
    pub(super) locality: Option<String>,
    pub(super) abstract_text: Option<String>,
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

pub(super) fn normalize_optional(raw: Option<String>) -> Option<String> {
    raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

pub(super) fn validate_document_input(
    body: DocumentUpsertRequest,
) -> Result<ValidatedDocumentInput, (StatusCode, Json<Value>)> {
    let name = body.name.trim().to_string();
    if name.is_empty() {
        return Err(bad_request("Document name is required"));
    }

    let path = body.path.trim().to_string();
    if path.is_empty() {
        return Err(bad_request("Document path is required"));
    }

    let release_year = normalize_optional(body.release_year);
    if let Some(ref year) = release_year
        && year.chars().count() > MAX_RELEASE_YEAR_CHARS
    {
        return Err(bad_request("Release year must be at most 10 characters"));
    }

    Ok(ValidatedDocumentInput {
        name,
        path,
        release_year,
        author: normalize_optional(body.author),
        locality: normalize_optional(body.locality),
        abstract_text: normalize_optional(body.abstract_text),
    })
}

fn is_invalid_uuid_err(err: &sqlx::Error) -> bool {
    err.as_database_error()
        .and_then(|db_err| db_err.code())
        .as_deref()
        == Some("22P02")
}

// ==================== Public Read Endpoints ====================

#[utoipa::path(
    get,
    path = "/documents",
    tag = "Documents",
    summary = "List documents with pagination, search, year period filter, and sort",
    params(DocumentListQuery),
    responses(
        (status = 200, description = "Paginated documents list", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_documents(
    State(state): State<AppState>,
    Query(query): Query<DocumentListQuery>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let page = query.page.unwrap_or(1).max(1);
    let limit = query
        .limit
        .unwrap_or(DEFAULT_PAGE_LIMIT)
        .clamp(1, MAX_PAGE_LIMIT);
    let offset = i64::from(page - 1) * i64::from(limit);

    let locality = normalize_optional(query.locality).filter(|l| !l.eq_ignore_ascii_case("all"));
    let search = normalize_optional(query.search);
    let year_period = query.year_period.unwrap_or(DocumentYearPeriod::All).as_str();
    let sort = query.sort.unwrap_or(DocumentSortOption::YearDesc).as_str();
    let is_admin_view = query
        .view
        .as_deref()
        .is_some_and(|v| v.trim().eq_ignore_ascii_case("admin"));

    let total: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
         FROM documents
         WHERE ($1::text IS NULL OR btrim(COALESCE(locality, '')) = $1)
           AND (
             $2::text = 'all'
             OR ($2 = '2020-now' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int >= 2020)
             OR ($2 = '2010-2019' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int BETWEEN 2010 AND 2019)
             OR ($2 = 'before-2010' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int < 2010)
           )
           AND (
             $3::text IS NULL
             OR name ILIKE '%' || $3 || '%'
             OR COALESCE(author, '') ILIKE '%' || $3 || '%'
             OR COALESCE(locality, '') ILIKE '%' || $3 || '%'
             OR COALESCE(abstract, '') ILIKE '%' || $3 || '%'
             OR COALESCE(release_year, '') ILIKE '%' || $3 || '%'
           )",
    )
    .bind(&locality)
    .bind(year_period)
    .bind(&search)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to count documents: {e:?}");
        internal_server_error()
    })?;

    let items: Value = if is_admin_view {
        let rows = sqlx::query_as::<_, DocumentAdminListRow>(
            "SELECT id::text, name, path, release_year, author, locality,
                    to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                    to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
             FROM documents
             WHERE ($1::text IS NULL OR btrim(COALESCE(locality, '')) = $1)
               AND (
                 $2::text = 'all'
                 OR ($2 = '2020-now' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int >= 2020)
                 OR ($2 = '2010-2019' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int BETWEEN 2010 AND 2019)
                 OR ($2 = 'before-2010' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int < 2010)
               )
               AND (
                 $3::text IS NULL
                 OR name ILIKE '%' || $3 || '%'
                 OR COALESCE(author, '') ILIKE '%' || $3 || '%'
                 OR COALESCE(locality, '') ILIKE '%' || $3 || '%'
                 OR COALESCE(abstract, '') ILIKE '%' || $3 || '%'
                 OR COALESCE(release_year, '') ILIKE '%' || $3 || '%'
               )
             ORDER BY
               CASE WHEN $4 = 'name-asc' THEN name END ASC,
               CASE WHEN $4 = 'year-asc' THEN COALESCE(substring(COALESCE(release_year, '') from '.*(\\d{4})')::int, -1) END ASC,
               CASE WHEN $4 = 'year-desc' THEN COALESCE(substring(COALESCE(release_year, '') from '.*(\\d{4})')::int, -1) END DESC,
               name ASC
             LIMIT $5 OFFSET $6",
        )
        .bind(&locality)
        .bind(year_period)
        .bind(&search)
        .bind(sort)
        .bind(i64::from(limit))
        .bind(offset)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list admin documents: {e:?}");
            internal_server_error()
        })?;
        json!(rows)
    } else {
        let rows = sqlx::query_as::<_, DocumentRow>(
            "SELECT id::text, name, path, release_year, author, locality, abstract,
                    to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                    to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
             FROM documents
             WHERE ($1::text IS NULL OR btrim(COALESCE(locality, '')) = $1)
               AND (
                 $2::text = 'all'
                 OR ($2 = '2020-now' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int >= 2020)
                 OR ($2 = '2010-2019' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int BETWEEN 2010 AND 2019)
                 OR ($2 = 'before-2010' AND substring(COALESCE(release_year, '') from '.*(\\d{4})')::int < 2010)
               )
               AND (
                 $3::text IS NULL
                 OR name ILIKE '%' || $3 || '%'
                 OR COALESCE(author, '') ILIKE '%' || $3 || '%'
                 OR COALESCE(locality, '') ILIKE '%' || $3 || '%'
                 OR COALESCE(abstract, '') ILIKE '%' || $3 || '%'
                 OR COALESCE(release_year, '') ILIKE '%' || $3 || '%'
               )
             ORDER BY
               CASE WHEN $4 = 'name-asc' THEN name END ASC,
               CASE WHEN $4 = 'year-asc' THEN COALESCE(substring(COALESCE(release_year, '') from '.*(\\d{4})')::int, -1) END ASC,
               CASE WHEN $4 = 'year-desc' THEN COALESCE(substring(COALESCE(release_year, '') from '.*(\\d{4})')::int, -1) END DESC,
               name ASC
             LIMIT $5 OFFSET $6",
        )
        .bind(&locality)
        .bind(year_period)
        .bind(&search)
        .bind(sort)
        .bind(i64::from(limit))
        .bind(offset)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list documents: {e:?}");
            internal_server_error()
        })?;
        json!(rows)
    };

    let total_pages = if total == 0 {
        1
    } else {
        (total as u64).div_ceil(u64::from(limit))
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
    path = "/documents/localities",
    tag = "Documents",
    summary = "List distinct document localities for filter dropdown",
    responses(
        (status = 200, description = "Distinct localities", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_document_localities(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let localities = sqlx::query_scalar::<_, String>(
        "SELECT DISTINCT btrim(locality)
         FROM documents
         WHERE locality IS NOT NULL AND btrim(locality) <> ''
         ORDER BY btrim(locality) ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query document localities: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({ "localities": localities })),
    ))
}

#[utoipa::path(
    get,
    path = "/documents/{id}",
    tag = "Documents",
    summary = "Get a single document by ID",
    params(("id" = String, Path, description = "Document UUID")),
    responses(
        (status = 200, description = "Document detail", content_type = "application/json"),
        (status = 404, description = "Document not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_document_detail(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Document not found"));
    }

    let document = sqlx::query_as::<_, DocumentRow>(
        "SELECT id::text, name, path, release_year, author, locality, abstract,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
         FROM documents
         WHERE id = $1::uuid
         LIMIT 1",
    )
    .bind(&id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        if is_invalid_uuid_err(&e) {
            return not_found("Document not found");
        }
        eprintln!("Failed to get document detail: {e:?}");
        internal_server_error()
    })?;

    let Some(document) = document else {
        return Err(not_found("Document not found"));
    };

    Ok((StatusCode::OK, Json(json!({ "document": document }))))
}

// ==================== Admin Write Endpoints ====================

#[utoipa::path(
    post,
    path = "/admin/documents",
    tag = "Documents",
    summary = "Create a single document (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = DocumentUpsertRequest,
    responses(
        (status = 201, description = "Document created successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_document(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<DocumentUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let data = validate_document_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start create document transaction: {e:?}");
        internal_server_error()
    })?;

    let document = sqlx::query_as::<_, DocumentRow>(
        "INSERT INTO documents (name, path, release_year, author, locality, abstract)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id::text, name, path, release_year, author, locality, abstract,
                   to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                   to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at",
    )
    .bind(&data.name)
    .bind(&data.path)
    .bind(&data.release_year)
    .bind(&data.author)
    .bind(&data.locality)
    .bind(&data.abstract_text)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to create document: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "documents.create",
            target_table: "documents",
            target_id: &document.id,
            before_state: None,
            after_state: serde_json::to_value(&document).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit create document transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Created document successfully",
            "document": document,
        })),
    ))
}

#[utoipa::path(
    put,
    path = "/admin/documents/{id}",
    tag = "Documents",
    summary = "Update a single document (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Document UUID")),
    request_body = DocumentUpsertRequest,
    responses(
        (status = 200, description = "Document updated successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Document not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_document(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<DocumentUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Document not found"));
    }

    let data = validate_document_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update document transaction: {e:?}");
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, DocumentRow>(
        "SELECT id::text, name, path, release_year, author, locality, abstract,
                to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
         FROM documents
         WHERE id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_invalid_uuid_err(&e) {
            return not_found("Document not found");
        }
        eprintln!("Failed to fetch document before update: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = before else {
        return Err(not_found("Document not found"));
    };

    let document = sqlx::query_as::<_, DocumentRow>(
        "UPDATE documents
         SET name = $2,
             path = $3,
             release_year = $4,
             author = $5,
             locality = $6,
             abstract = $7,
             updated_at = NOW()
         WHERE id = $1::uuid
         RETURNING id::text, name, path, release_year, author, locality, abstract,
                   to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                   to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at",
    )
    .bind(&id)
    .bind(&data.name)
    .bind(&data.path)
    .bind(&data.release_year)
    .bind(&data.author)
    .bind(&data.locality)
    .bind(&data.abstract_text)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update document: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "documents.update",
            target_table: "documents",
            target_id: &document.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&document).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update document transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated document successfully",
            "document": document,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/documents/{id}",
    tag = "Documents",
    summary = "Delete a single document (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Document UUID")),
    responses(
        (status = 200, description = "Document deleted successfully", content_type = "application/json"),
        (status = 404, description = "Document not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_document(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Document not found"));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start delete document transaction: {e:?}");
        internal_server_error()
    })?;

    let deleted = sqlx::query_as::<_, DocumentRow>(
        "DELETE FROM documents
         WHERE id = $1::uuid
         RETURNING id::text, name, path, release_year, author, locality, abstract,
                   to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                   to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_invalid_uuid_err(&e) {
            return not_found("Document not found");
        }
        eprintln!("Failed to delete document: {e:?}");
        internal_server_error()
    })?;

    let Some(deleted) = deleted else {
        return Err(not_found("Document not found"));
    };

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "documents.delete",
            target_table: "documents",
            target_id: &deleted.id,
            before_state: serde_json::to_value(&deleted).ok(),
            after_state: None,
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit delete document transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Deleted document successfully",
            "id": deleted.id,
        })),
    ))
}
