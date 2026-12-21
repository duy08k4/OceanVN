use axum::{
    Json,
    extract::{Path, State},
    http::StatusCode,
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::{FromRow, PgPool};

use crate::{
    config::state::AppState,
    modules::{
        audit::service::{AuditContext, AuditEntry, record_audit_log_in_tx},
        org::dto::{
            ContributionQrUpsertRequest, PartnerUpsertRequest, PersonUpsertRequest,
            UpsertContributionFormRequest, UpsertOrganizationRequest,
        },
    },
};

const DEFAULT_CONTRIBUTION_GROUP_NAME: &str = "Nhóm Sinh Vật Biển Việt Nam";
const MAX_ACCOUNT_NUMBER_CHARS: usize = 50;
const MAX_FORM_KIND_CHARS: usize = 20;
const MAX_CLOUDINARY_ID_CHARS: usize = 255;

#[derive(Clone, Copy)]
enum PersonTable {
    Members,
    Contributors,
}

impl PersonTable {
    fn list_sql(self) -> &'static str {
        match self {
            Self::Members => {
                "SELECT id::text, thumbnail, cloudinary_public_id, name, affiliation, description
                 FROM members
                 ORDER BY created_at ASC, name ASC"
            }
            Self::Contributors => {
                "SELECT id::text, thumbnail, cloudinary_public_id, name, affiliation, description
                 FROM contributors
                 ORDER BY created_at ASC, name ASC"
            }
        }
    }

    fn public_list_sql(self) -> &'static str {
        match self {
            Self::Members => {
                "SELECT id::text, thumbnail, name, affiliation, description
                 FROM members
                 ORDER BY created_at ASC, name ASC"
            }
            Self::Contributors => {
                "SELECT id::text, thumbnail, name, affiliation, description
                 FROM contributors
                 ORDER BY created_at ASC, name ASC"
            }
        }
    }

    fn create_sql(self) -> &'static str {
        match self {
            Self::Members => {
                "INSERT INTO members (name, thumbnail, cloudinary_public_id, affiliation, description)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING id::text, thumbnail, cloudinary_public_id, name, affiliation, description"
            }
            Self::Contributors => {
                "INSERT INTO contributors (name, thumbnail, cloudinary_public_id, affiliation, description)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING id::text, thumbnail, cloudinary_public_id, name, affiliation, description"
            }
        }
    }

    fn update_sql(self) -> &'static str {
        match self {
            Self::Members => {
                "UPDATE members
                 SET name = $2,
                     thumbnail = $3,
                     cloudinary_public_id = $4,
                     affiliation = $5,
                     description = $6,
                     updated_at = NOW()
                 WHERE id = $1::uuid
                 RETURNING id::text, thumbnail, cloudinary_public_id, name, affiliation, description"
            }
            Self::Contributors => {
                "UPDATE contributors
                 SET name = $2,
                     thumbnail = $3,
                     cloudinary_public_id = $4,
                     affiliation = $5,
                     description = $6,
                     updated_at = NOW()
                 WHERE id = $1::uuid
                 RETURNING id::text, thumbnail, cloudinary_public_id, name, affiliation, description"
            }
        }
    }

    fn not_found_message(self) -> &'static str {
        match self {
            Self::Members => "Member not found",
            Self::Contributors => "Contributor not found",
        }
    }

    fn select_one_sql(self) -> &'static str {
        match self {
            Self::Members => {
                "SELECT id::text, thumbnail, cloudinary_public_id, name, affiliation, description
                 FROM members
                 WHERE id = $1::uuid
                 LIMIT 1
                 FOR UPDATE"
            }
            Self::Contributors => {
                "SELECT id::text, thumbnail, cloudinary_public_id, name, affiliation, description
                 FROM contributors
                 WHERE id = $1::uuid
                 LIMIT 1
                 FOR UPDATE"
            }
        }
    }

    fn table_name(self) -> &'static str {
        match self {
            Self::Members => "members",
            Self::Contributors => "contributors",
        }
    }

    fn create_action(self) -> &'static str {
        match self {
            Self::Members => "org.member.create",
            Self::Contributors => "org.contributor.create",
        }
    }

    fn update_action(self) -> &'static str {
        match self {
            Self::Members => "org.member.update",
            Self::Contributors => "org.contributor.update",
        }
    }

    fn label(self) -> &'static str {
        match self {
            Self::Members => "member",
            Self::Contributors => "contributor",
        }
    }
}

#[derive(Clone, Copy)]
enum DeleteTarget {
    Members,
    Contributors,
    Partners,
    ContributionQrs,
    ContributionForms,
}

impl DeleteTarget {
    fn delete_sql(self) -> &'static str {
        match self {
            Self::Members => {
                "DELETE FROM members WHERE id = $1::uuid RETURNING id::text, to_jsonb(members)"
            }
            Self::Contributors => {
                "DELETE FROM contributors WHERE id = $1::uuid RETURNING id::text, to_jsonb(contributors)"
            }
            Self::Partners => {
                "DELETE FROM organization_contributors WHERE id = $1::uuid RETURNING id::text, to_jsonb(organization_contributors)"
            }
            Self::ContributionQrs => {
                "DELETE FROM contribution_qrs WHERE id = $1::uuid RETURNING id::text, to_jsonb(contribution_qrs)"
            }
            Self::ContributionForms => {
                "DELETE FROM contribution_forms WHERE id = $1::uuid RETURNING id::text, to_jsonb(contribution_forms)"
            }
        }
    }

    fn table_name(self) -> &'static str {
        match self {
            Self::Members => "members",
            Self::Contributors => "contributors",
            Self::Partners => "organization_contributors",
            Self::ContributionQrs => "contribution_qrs",
            Self::ContributionForms => "contribution_forms",
        }
    }

    fn delete_action(self) -> &'static str {
        match self {
            Self::Members => "org.member.delete",
            Self::Contributors => "org.contributor.delete",
            Self::Partners => "org.partner.delete",
            Self::ContributionQrs => "org.qr.delete",
            Self::ContributionForms => "org.form.delete",
        }
    }

    fn not_found_message(self) -> &'static str {
        match self {
            Self::Members => "Member not found",
            Self::Contributors => "Contributor not found",
            Self::Partners => "Partner not found",
            Self::ContributionQrs => "Contribution QR not found",
            Self::ContributionForms => "Contribution form not found",
        }
    }

    fn success_message(self) -> &'static str {
        match self {
            Self::Members => "Deleted member successfully",
            Self::Contributors => "Deleted contributor successfully",
            Self::Partners => "Deleted partner successfully",
            Self::ContributionQrs => "Deleted contribution QR successfully",
            Self::ContributionForms => "Deleted contribution form successfully",
        }
    }
}

#[derive(Serialize, FromRow)]
struct OrganizationRow {
    id: String,
    name: String,
    foreword: Option<String>,
    introduction: Option<String>,
}

#[derive(Serialize, FromRow)]
struct PersonRow {
    id: String,
    thumbnail: Option<String>,
    cloudinary_public_id: Option<String>,
    name: String,
    affiliation: Option<String>,
    description: Option<String>,
}

#[derive(Serialize, FromRow)]
struct PublicPersonRow {
    id: String,
    thumbnail: Option<String>,
    name: String,
    affiliation: Option<String>,
    description: Option<String>,
}

#[derive(Serialize, FromRow)]
struct PartnerRow {
    id: String,
    name: String,
    logo_url: String,
    cloudinary_public_id: Option<String>,
    website_url: String,
}

#[derive(Serialize, FromRow)]
struct PublicPartnerRow {
    id: String,
    name: String,
    logo_url: String,
    website_url: String,
}

#[derive(Serialize, FromRow)]
struct ContributionQrRow {
    id: String,
    group_name: String,
    representative: String,
    account_number: String,
    bank_name: String,
    qr_url: String,
    cloudinary_public_id: Option<String>,
    note: Option<String>,
    is_active: bool,
    created_at: String,
    updated_at: String,
}

#[derive(Serialize, FromRow)]
struct PublicContributionQrRow {
    id: String,
    group_name: String,
    representative: String,
    account_number: String,
    bank_name: String,
    qr_url: String,
    note: Option<String>,
    is_active: bool,
}

#[derive(Serialize, FromRow)]
struct ContributionFormRow {
    id: String,
    kind: String,
    title: String,
    form_url: String,
    is_active: bool,
    created_at: String,
    updated_at: String,
}

#[derive(Serialize, FromRow)]
struct PublicContributionFormRow {
    id: String,
    kind: String,
    title: String,
    form_url: String,
    is_active: bool,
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

pub(super) fn normalize_optional(input: Option<String>) -> Option<String> {
    input.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

pub(super) fn require_non_empty(
    raw: String,
    field_label: &str,
) -> Result<String, (StatusCode, Json<Value>)> {
    let trimmed = raw.trim().to_string();
    if trimmed.is_empty() {
        return Err(bad_request(&format!("{field_label} is required")));
    }
    Ok(trimmed)
}

pub(super) fn require_non_empty_max(
    raw: String,
    field_label: &str,
    max_chars: usize,
) -> Result<String, (StatusCode, Json<Value>)> {
    let trimmed = require_non_empty(raw, field_label)?;
    if trimmed.chars().count() > max_chars {
        return Err(bad_request(&format!(
            "{field_label} must be at most {max_chars} characters"
        )));
    }
    Ok(trimmed)
}

pub(super) fn normalize_optional_max(
    raw: Option<String>,
    field_label: &str,
    max_chars: usize,
) -> Result<Option<String>, (StatusCode, Json<Value>)> {
    let Some(trimmed) = normalize_optional(raw) else {
        return Ok(None);
    };
    if trimmed.chars().count() > max_chars {
        return Err(bad_request(&format!(
            "{field_label} must be at most {max_chars} characters"
        )));
    }
    Ok(Some(trimmed))
}

pub(super) fn compute_removed_public_ids(
    before_public_id: Option<&str>,
    after_public_id: Option<&str>,
) -> Vec<String> {
    match before_public_id {
        Some(old_pid) if !old_pid.is_empty() && after_public_id != Some(old_pid) => {
            vec![old_pid.to_string()]
        }
        _ => Vec::new(),
    }
}

fn is_invalid_uuid_err(err: &sqlx::Error) -> bool {
    err.as_database_error()
        .and_then(|db_err| db_err.code())
        .as_deref()
        == Some("22P02")
}

async fn list_people_rows(
    db: &PgPool,
    table: PersonTable,
) -> Result<Vec<PersonRow>, (StatusCode, Json<Value>)> {
    sqlx::query_as::<_, PersonRow>(table.list_sql())
        .fetch_all(db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list {}s: {e:?}", table.label());
            internal_server_error()
        })
}

async fn list_public_people_rows(
    db: &PgPool,
    table: PersonTable,
) -> Result<Vec<PublicPersonRow>, (StatusCode, Json<Value>)> {
    sqlx::query_as::<_, PublicPersonRow>(table.public_list_sql())
        .fetch_all(db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list public {}s: {e:?}", table.label());
            internal_server_error()
        })
}

async fn create_person_row(
    db: &PgPool,
    audit: &AuditContext,
    table: PersonTable,
    body: PersonUpsertRequest,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let name = require_non_empty(body.name, "Name")?;
    let thumbnail = normalize_optional(body.thumbnail);
    let cloudinary_public_id = if thumbnail.is_some() {
        normalize_optional_max(
            body.cloudinary_public_id,
            "Cloudinary public_id",
            MAX_CLOUDINARY_ID_CHARS,
        )?
    } else {
        None
    };
    let affiliation = normalize_optional(body.affiliation);
    let description = normalize_optional(body.description);

    let mut tx = db.begin().await.map_err(|e| {
        eprintln!("Failed to start create {} transaction: {e:?}", table.label());
        internal_server_error()
    })?;

    let created = sqlx::query_as::<_, PersonRow>(table.create_sql())
        .bind(&name)
        .bind(&thumbnail)
        .bind(&cloudinary_public_id)
        .bind(&affiliation)
        .bind(&description)
        .fetch_one(&mut *tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to create {}: {e:?}", table.label());
            internal_server_error()
        })?;

    record_audit_log_in_tx(
        &mut tx,
        audit,
        AuditEntry {
            action: table.create_action(),
            target_table: table.table_name(),
            target_id: &created.id,
            before_state: None,
            after_state: serde_json::to_value(&created).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit create {} transaction: {e:?}", table.label());
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": format!("Created {} successfully", table.label()),
            table.label(): created,
        })),
    ))
}

async fn update_person_row(
    db: &PgPool,
    audit: &AuditContext,
    table: PersonTable,
    id: String,
    body: PersonUpsertRequest,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found(table.not_found_message()));
    }

    let name = require_non_empty(body.name, "Name")?;
    let thumbnail = normalize_optional(body.thumbnail);
    let cloudinary_public_id = if thumbnail.is_some() {
        normalize_optional_max(
            body.cloudinary_public_id,
            "Cloudinary public_id",
            MAX_CLOUDINARY_ID_CHARS,
        )?
    } else {
        None
    };
    let affiliation = normalize_optional(body.affiliation);
    let description = normalize_optional(body.description);

    let mut tx = db.begin().await.map_err(|e| {
        eprintln!("Failed to start update {} transaction: {e:?}", table.label());
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, PersonRow>(table.select_one_sql())
        .bind(&id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|e| {
            if is_invalid_uuid_err(&e) {
                return not_found(table.not_found_message());
            }
            eprintln!("Failed to fetch {} before update: {e:?}", table.label());
            internal_server_error()
        })?;

    let Some(before) = before else {
        return Err(not_found(table.not_found_message()));
    };

    let updated = sqlx::query_as::<_, PersonRow>(table.update_sql())
        .bind(&id)
        .bind(&name)
        .bind(&thumbnail)
        .bind(&cloudinary_public_id)
        .bind(&affiliation)
        .bind(&description)
        .fetch_one(&mut *tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to update {}: {e:?}", table.label());
            internal_server_error()
        })?;

    let removed_cloudinary_public_ids = compute_removed_public_ids(
        before.cloudinary_public_id.as_deref(),
        updated.cloudinary_public_id.as_deref(),
    );

    record_audit_log_in_tx(
        &mut tx,
        audit,
        AuditEntry {
            action: table.update_action(),
            target_table: table.table_name(),
            target_id: &updated.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&updated).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update {} transaction: {e:?}", table.label());
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": format!("Updated {} successfully", table.label()),
            table.label(): updated,
            "removed_cloudinary_public_ids": removed_cloudinary_public_ids,
        })),
    ))
}

async fn delete_by_id(
    db: &PgPool,
    audit: &AuditContext,
    target: DeleteTarget,
    id: String,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found(target.not_found_message()));
    }

    let mut tx = db.begin().await.map_err(|e| {
        eprintln!("Failed to start delete transaction: {e:?}");
        internal_server_error()
    })?;

    let deleted = sqlx::query_as::<_, (String, Value)>(target.delete_sql())
        .bind(&id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|e| {
            if is_invalid_uuid_err(&e) {
                return not_found(target.not_found_message());
            }
            eprintln!("Failed to delete record: {e:?}");
            internal_server_error()
        })?;

    let Some((deleted_id, deleted_row)) = deleted else {
        return Err(not_found(target.not_found_message()));
    };

    let deleted_cloudinary_public_ids: Vec<String> = deleted_row
        .get("cloudinary_public_id")
        .and_then(|value| value.as_str())
        .map(|pid| pid.trim().to_string())
        .filter(|pid| !pid.is_empty())
        .into_iter()
        .collect();

    record_audit_log_in_tx(
        &mut tx,
        audit,
        AuditEntry {
            action: target.delete_action(),
            target_table: target.table_name(),
            target_id: &deleted_id,
            before_state: Some(deleted_row),
            after_state: None,
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit delete transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": target.success_message(),
            "id": deleted_id,
            "deleted_cloudinary_public_ids": deleted_cloudinary_public_ids,
        })),
    ))
}

// ==================== Organization ====================

#[utoipa::path(
    get,
    path = "/org",
    tag = "Organization",
    summary = "Get organization info (name, foreword, introduction)",
    responses(
        (status = 200, description = "Organization info", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_organization(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let org = sqlx::query_as::<_, OrganizationRow>(
        "SELECT id::text, name, foreword, introduction
         FROM organization
         ORDER BY updated_at DESC
         LIMIT 1",
    )
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to get organization: {e:?}");
        internal_server_error()
    })?;

    Ok((StatusCode::OK, Json(json!({ "organization": org }))))
}

#[utoipa::path(
    put,
    path = "/admin/org",
    tag = "Organization",
    summary = "Create or update organization info (Admin only)",
    security(("bearer_auth" = [])),
    request_body = UpsertOrganizationRequest,
    responses(
        (status = 200, description = "Organization saved successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn upsert_organization(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<UpsertOrganizationRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let name = require_non_empty(body.name, "Organization name")?;
    let foreword = normalize_optional(body.foreword);
    let introduction = normalize_optional(body.introduction);

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start organization transaction: {e:?}");
        internal_server_error()
    })?;

    let existing = sqlx::query_as::<_, OrganizationRow>(
        "SELECT id::text, name, foreword, introduction
         FROM organization
         ORDER BY updated_at DESC
         LIMIT 1
         FOR UPDATE",
    )
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to check organization record: {e:?}");
        internal_server_error()
    })?;

    let (org, before_state, action) = match existing {
        Some(before) => {
            let saved = sqlx::query_as::<_, OrganizationRow>(
                "UPDATE organization
                 SET name = $2,
                     foreword = $3,
                     introduction = $4,
                     updated_at = NOW()
                 WHERE id = $1::uuid
                 RETURNING id::text, name, foreword, introduction",
            )
            .bind(&before.id)
            .bind(&name)
            .bind(&foreword)
            .bind(&introduction)
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to save organization: {e:?}");
                internal_server_error()
            })?;
            (
                saved,
                serde_json::to_value(&before).ok(),
                "org.info.update",
            )
        }
        None => {
            let saved = sqlx::query_as::<_, OrganizationRow>(
                "INSERT INTO organization (name, foreword, introduction)
                 VALUES ($1, $2, $3)
                 RETURNING id::text, name, foreword, introduction",
            )
            .bind(&name)
            .bind(&foreword)
            .bind(&introduction)
            .fetch_one(&mut *tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to save organization: {e:?}");
                internal_server_error()
            })?;
            (saved, None, "org.info.create")
        }
    };

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action,
            target_table: "organization",
            target_id: &org.id,
            before_state,
            after_state: serde_json::to_value(&org).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit organization transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Organization updated successfully",
            "organization": org,
        })),
    ))
}

// ==================== Members ====================

#[utoipa::path(
    get,
    path = "/org/members",
    tag = "Organization",
    summary = "List team members",
    responses(
        (status = 200, description = "Members list", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_members(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let members = list_public_people_rows(&state.db, PersonTable::Members).await?;
    Ok((StatusCode::OK, Json(json!({ "members": members }))))
}

#[utoipa::path(
    get,
    path = "/admin/org/members",
    tag = "Organization",
    summary = "List team members including Cloudinary IDs (Admin/Operator)",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "Members list for admin management", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_admin_members(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let members = list_people_rows(&state.db, PersonTable::Members).await?;
    Ok((StatusCode::OK, Json(json!({ "members": members }))))
}

#[utoipa::path(
    post,
    path = "/admin/org/members",
    tag = "Organization",
    summary = "Create a team member (Admin only)",
    security(("bearer_auth" = [])),
    request_body = PersonUpsertRequest,
    responses(
        (status = 201, description = "Member created", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_member(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<PersonUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    create_person_row(&state.db, &audit, PersonTable::Members, body).await
}

#[utoipa::path(
    put,
    path = "/admin/org/members/{id}",
    tag = "Organization",
    summary = "Update a team member (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Member UUID")),
    request_body = PersonUpsertRequest,
    responses(
        (status = 200, description = "Member updated", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Member not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_member(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<PersonUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    update_person_row(&state.db, &audit, PersonTable::Members, id, body).await
}

#[utoipa::path(
    delete,
    path = "/admin/org/members/{id}",
    tag = "Organization",
    summary = "Delete a team member (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Member UUID")),
    responses(
        (status = 200, description = "Member deleted", content_type = "application/json"),
        (status = 404, description = "Member not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_member(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    delete_by_id(&state.db, &audit, DeleteTarget::Members, id).await
}

// ==================== Contributors ====================

#[utoipa::path(
    get,
    path = "/org/contributors",
    tag = "Organization",
    summary = "List individual contributors",
    responses(
        (status = 200, description = "Contributors list", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_contributors(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let contributors = list_public_people_rows(&state.db, PersonTable::Contributors).await?;
    Ok((
        StatusCode::OK,
        Json(json!({ "contributors": contributors })),
    ))
}

#[utoipa::path(
    get,
    path = "/admin/org/contributors",
    tag = "Organization",
    summary = "List contributors including Cloudinary IDs (Admin/Operator)",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "Contributors list for admin management", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_admin_contributors(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let contributors = list_people_rows(&state.db, PersonTable::Contributors).await?;
    Ok((
        StatusCode::OK,
        Json(json!({ "contributors": contributors })),
    ))
}

#[utoipa::path(
    post,
    path = "/admin/org/contributors",
    tag = "Organization",
    summary = "Create an individual contributor (Admin only)",
    security(("bearer_auth" = [])),
    request_body = PersonUpsertRequest,
    responses(
        (status = 201, description = "Contributor created", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_contributor(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<PersonUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    create_person_row(&state.db, &audit, PersonTable::Contributors, body).await
}

#[utoipa::path(
    put,
    path = "/admin/org/contributors/{id}",
    tag = "Organization",
    summary = "Update an individual contributor (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Contributor UUID")),
    request_body = PersonUpsertRequest,
    responses(
        (status = 200, description = "Contributor updated", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Contributor not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_contributor(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<PersonUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    update_person_row(&state.db, &audit, PersonTable::Contributors, id, body).await
}

#[utoipa::path(
    delete,
    path = "/admin/org/contributors/{id}",
    tag = "Organization",
    summary = "Delete an individual contributor (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Contributor UUID")),
    responses(
        (status = 200, description = "Contributor deleted", content_type = "application/json"),
        (status = 404, description = "Contributor not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_contributor(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    delete_by_id(&state.db, &audit, DeleteTarget::Contributors, id).await
}

// ==================== Organization Partners ====================

#[utoipa::path(
    get,
    path = "/org/partners",
    tag = "Organization",
    summary = "List supporting partner organizations",
    responses(
        (status = 200, description = "Partners list", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_partners(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let partners = sqlx::query_as::<_, PublicPartnerRow>(
        "SELECT id::text, name, logo_url, website_url
         FROM organization_contributors
         ORDER BY created_at ASC, name ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to list partners: {e:?}");
        internal_server_error()
    })?;

    Ok((StatusCode::OK, Json(json!({ "partners": partners }))))
}

#[utoipa::path(
    get,
    path = "/admin/org/partners",
    tag = "Organization",
    summary = "List partners including Cloudinary IDs (Admin/Operator)",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "Partners list for admin management", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_admin_partners(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let partners = sqlx::query_as::<_, PartnerRow>(
        "SELECT id::text, name, logo_url, cloudinary_public_id, website_url
         FROM organization_contributors
         ORDER BY created_at ASC, name ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to list admin partners: {e:?}");
        internal_server_error()
    })?;

    Ok((StatusCode::OK, Json(json!({ "partners": partners }))))
}

#[utoipa::path(
    post,
    path = "/admin/org/partners",
    tag = "Organization",
    summary = "Create a supporting partner organization (Admin only)",
    security(("bearer_auth" = [])),
    request_body = PartnerUpsertRequest,
    responses(
        (status = 201, description = "Partner created", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_partner(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<PartnerUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let name = require_non_empty(body.name, "Partner name")?;
    let logo_url = require_non_empty(body.logo_url, "Logo URL")?;
    let cloudinary_public_id = normalize_optional_max(
        body.cloudinary_public_id,
        "Cloudinary public_id",
        MAX_CLOUDINARY_ID_CHARS,
    )?;
    let website_url = require_non_empty(body.website_url, "Website URL")?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start create partner transaction: {e:?}");
        internal_server_error()
    })?;

    let partner = sqlx::query_as::<_, PartnerRow>(
        "INSERT INTO organization_contributors (name, logo_url, cloudinary_public_id, website_url)
         VALUES ($1, $2, $3, $4)
         RETURNING id::text, name, logo_url, cloudinary_public_id, website_url",
    )
    .bind(&name)
    .bind(&logo_url)
    .bind(&cloudinary_public_id)
    .bind(&website_url)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to create partner: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "org.partner.create",
            target_table: "organization_contributors",
            target_id: &partner.id,
            before_state: None,
            after_state: serde_json::to_value(&partner).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit create partner transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Created partner successfully",
            "partner": partner,
        })),
    ))
}

#[utoipa::path(
    put,
    path = "/admin/org/partners/{id}",
    tag = "Organization",
    summary = "Update a supporting partner organization (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Partner UUID")),
    request_body = PartnerUpsertRequest,
    responses(
        (status = 200, description = "Partner updated", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Partner not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_partner(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<PartnerUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Partner not found"));
    }

    let name = require_non_empty(body.name, "Partner name")?;
    let logo_url = require_non_empty(body.logo_url, "Logo URL")?;
    let cloudinary_public_id = normalize_optional_max(
        body.cloudinary_public_id,
        "Cloudinary public_id",
        MAX_CLOUDINARY_ID_CHARS,
    )?;
    let website_url = require_non_empty(body.website_url, "Website URL")?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update partner transaction: {e:?}");
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, PartnerRow>(
        "SELECT id::text, name, logo_url, cloudinary_public_id, website_url
         FROM organization_contributors
         WHERE id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_invalid_uuid_err(&e) {
            return not_found("Partner not found");
        }
        eprintln!("Failed to load partner before update: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = before else {
        return Err(not_found("Partner not found"));
    };

    let partner = sqlx::query_as::<_, PartnerRow>(
        "UPDATE organization_contributors
         SET name = $2,
             logo_url = $3,
             cloudinary_public_id = $4,
             website_url = $5,
             updated_at = NOW()
         WHERE id = $1::uuid
         RETURNING id::text, name, logo_url, cloudinary_public_id, website_url",
    )
    .bind(&id)
    .bind(&name)
    .bind(&logo_url)
    .bind(&cloudinary_public_id)
    .bind(&website_url)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update partner: {e:?}");
        internal_server_error()
    })?;

    let removed_cloudinary_public_ids = compute_removed_public_ids(
        before.cloudinary_public_id.as_deref(),
        partner.cloudinary_public_id.as_deref(),
    );

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "org.partner.update",
            target_table: "organization_contributors",
            target_id: &partner.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&partner).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update partner transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated partner successfully",
            "partner": partner,
            "removed_cloudinary_public_ids": removed_cloudinary_public_ids,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/org/partners/{id}",
    tag = "Organization",
    summary = "Delete a supporting partner organization (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Partner UUID")),
    responses(
        (status = 200, description = "Partner deleted", content_type = "application/json"),
        (status = 404, description = "Partner not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_partner(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    delete_by_id(&state.db, &audit, DeleteTarget::Partners, id).await
}

// ==================== Contributions (QRs & Forms) ====================

async fn fetch_contributions(
    db: &PgPool,
    active_only: bool,
) -> Result<(Vec<ContributionQrRow>, Vec<ContributionFormRow>), (StatusCode, Json<Value>)> {
    let qrs = sqlx::query_as::<_, ContributionQrRow>(
        "SELECT
            id::text,
            group_name,
            representative,
            account_number,
            bank_name,
            qr_url,
            cloudinary_public_id,
            note,
            is_active,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
         FROM contribution_qrs
         WHERE ($1 = false OR is_active = true)
         ORDER BY created_at ASC",
    )
    .bind(active_only)
    .fetch_all(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query contribution QRs: {e:?}");
        internal_server_error()
    })?;

    let forms = sqlx::query_as::<_, ContributionFormRow>(
        "SELECT
            id::text,
            kind,
            title,
            form_url,
            is_active,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
         FROM contribution_forms
         WHERE ($1 = false OR is_active = true)
         ORDER BY created_at ASC",
    )
    .bind(active_only)
    .fetch_all(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query contribution forms: {e:?}");
        internal_server_error()
    })?;

    Ok((qrs, forms))
}

async fn fetch_public_contributions(
    db: &PgPool,
) -> Result<(Vec<PublicContributionQrRow>, Vec<PublicContributionFormRow>), (StatusCode, Json<Value>)>
{
    let qrs = sqlx::query_as::<_, PublicContributionQrRow>(
        "SELECT
            id::text,
            group_name,
            representative,
            account_number,
            bank_name,
            qr_url,
            note,
            is_active
         FROM contribution_qrs
         WHERE is_active = true
         ORDER BY created_at ASC",
    )
    .fetch_all(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query public contribution QRs: {e:?}");
        internal_server_error()
    })?;

    let forms = sqlx::query_as::<_, PublicContributionFormRow>(
        "SELECT
            id::text,
            kind,
            title,
            form_url,
            is_active
         FROM contribution_forms
         WHERE is_active = true
         ORDER BY created_at ASC",
    )
    .fetch_all(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query public contribution forms: {e:?}");
        internal_server_error()
    })?;

    Ok((qrs, forms))
}

#[utoipa::path(
    get,
    path = "/org/contributions",
    tag = "Organization",
    summary = "Get active contribution QRs and forms for public page",
    responses(
        (status = 200, description = "Active contribution QRs and forms", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_public_contributions(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let (qrs, forms) = fetch_public_contributions(&state.db).await?;
    Ok((StatusCode::OK, Json(json!({ "qrs": qrs, "forms": forms }))))
}

#[utoipa::path(
    get,
    path = "/admin/org/contributions",
    tag = "Organization",
    summary = "Get all contribution QRs and forms including inactive (Admin only)",
    security(("bearer_auth" = [])),
    responses(
        (status = 200, description = "All contribution QRs and forms", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_admin_contributions(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let (qrs, forms) = fetch_contributions(&state.db, false).await?;
    Ok((StatusCode::OK, Json(json!({ "qrs": qrs, "forms": forms }))))
}

#[utoipa::path(
    post,
    path = "/admin/org/contribution-qrs",
    tag = "Organization",
    summary = "Create a contribution QR item (Admin only)",
    security(("bearer_auth" = [])),
    request_body = ContributionQrUpsertRequest,
    responses(
        (status = 201, description = "Contribution QR created", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_contribution_qr(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<ContributionQrUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let group_name =
        normalize_optional(body.group_name).unwrap_or_else(|| DEFAULT_CONTRIBUTION_GROUP_NAME.into());
    let representative = require_non_empty(body.representative, "Representative")?;
    let account_number =
        require_non_empty_max(body.account_number, "Account number", MAX_ACCOUNT_NUMBER_CHARS)?;
    let bank_name = require_non_empty(body.bank_name, "Bank name")?;
    let qr_url = require_non_empty(body.qr_url, "QR URL")?;
    let cloudinary_public_id = normalize_optional_max(
        body.cloudinary_public_id,
        "Cloudinary public_id",
        MAX_CLOUDINARY_ID_CHARS,
    )?;
    let note = normalize_optional(body.note);
    let is_active = body.is_active.unwrap_or(true);

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start create contribution QR transaction: {e:?}");
        internal_server_error()
    })?;

    let qr = sqlx::query_as::<_, ContributionQrRow>(
        "INSERT INTO contribution_qrs
             (group_name, representative, account_number, bank_name, qr_url, cloudinary_public_id, note, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING
            id::text,
            group_name,
            representative,
            account_number,
            bank_name,
            qr_url,
            cloudinary_public_id,
            note,
            is_active,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at",
    )
    .bind(&group_name)
    .bind(&representative)
    .bind(&account_number)
    .bind(&bank_name)
    .bind(&qr_url)
    .bind(&cloudinary_public_id)
    .bind(&note)
    .bind(is_active)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to create contribution QR: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "org.qr.create",
            target_table: "contribution_qrs",
            target_id: &qr.id,
            before_state: None,
            after_state: serde_json::to_value(&qr).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit create contribution QR transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Created contribution QR successfully",
            "qr": qr,
        })),
    ))
}

#[utoipa::path(
    put,
    path = "/admin/org/contribution-qrs/{id}",
    tag = "Organization",
    summary = "Update a contribution QR item (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Contribution QR UUID")),
    request_body = ContributionQrUpsertRequest,
    responses(
        (status = 200, description = "Contribution QR updated", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Contribution QR not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_contribution_qr(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<ContributionQrUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Contribution QR not found"));
    }

    let group_name = normalize_optional(body.group_name);
    let representative = require_non_empty(body.representative, "Representative")?;
    let account_number =
        require_non_empty_max(body.account_number, "Account number", MAX_ACCOUNT_NUMBER_CHARS)?;
    let bank_name = require_non_empty(body.bank_name, "Bank name")?;
    let qr_url = require_non_empty(body.qr_url, "QR URL")?;
    let cloudinary_public_id = normalize_optional_max(
        body.cloudinary_public_id,
        "Cloudinary public_id",
        MAX_CLOUDINARY_ID_CHARS,
    )?;
    let note = normalize_optional(body.note);

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update contribution QR transaction: {e:?}");
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, ContributionQrRow>(
        "SELECT
            id::text,
            group_name,
            representative,
            account_number,
            bank_name,
            qr_url,
            cloudinary_public_id,
            note,
            is_active,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
         FROM contribution_qrs
         WHERE id = $1::uuid
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_invalid_uuid_err(&e) {
            return not_found("Contribution QR not found");
        }
        eprintln!("Failed to load contribution QR before update: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = before else {
        return Err(not_found("Contribution QR not found"));
    };

    let qr = sqlx::query_as::<_, ContributionQrRow>(
        "UPDATE contribution_qrs
         SET group_name = COALESCE($2, group_name),
             representative = $3,
             account_number = $4,
             bank_name = $5,
             qr_url = $6,
             cloudinary_public_id = $7,
             note = $8,
             is_active = COALESCE($9, is_active),
             updated_at = NOW()
         WHERE id = $1::uuid
         RETURNING
            id::text,
            group_name,
            representative,
            account_number,
            bank_name,
            qr_url,
            cloudinary_public_id,
            note,
            is_active,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at",
    )
    .bind(&id)
    .bind(&group_name)
    .bind(&representative)
    .bind(&account_number)
    .bind(&bank_name)
    .bind(&qr_url)
    .bind(&cloudinary_public_id)
    .bind(&note)
    .bind(body.is_active)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update contribution QR: {e:?}");
        internal_server_error()
    })?;

    let removed_cloudinary_public_ids = compute_removed_public_ids(
        before.cloudinary_public_id.as_deref(),
        qr.cloudinary_public_id.as_deref(),
    );

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "org.qr.update",
            target_table: "contribution_qrs",
            target_id: &qr.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&qr).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update contribution QR transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated contribution QR successfully",
            "qr": qr,
            "removed_cloudinary_public_ids": removed_cloudinary_public_ids,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/org/contribution-qrs/{id}",
    tag = "Organization",
    summary = "Delete a contribution QR item (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Contribution QR UUID")),
    responses(
        (status = 200, description = "Contribution QR deleted", content_type = "application/json"),
        (status = 404, description = "Contribution QR not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_contribution_qr(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    delete_by_id(&state.db, &audit, DeleteTarget::ContributionQrs, id).await
}

#[utoipa::path(
    put,
    path = "/admin/org/contribution-forms",
    tag = "Organization",
    summary = "Create or update a contribution form by kind (Admin only)",
    security(("bearer_auth" = [])),
    request_body = UpsertContributionFormRequest,
    responses(
        (status = 200, description = "Contribution form saved", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn upsert_contribution_form(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<UpsertContributionFormRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let kind = require_non_empty_max(body.kind, "Form kind", MAX_FORM_KIND_CHARS)?
        .to_lowercase();
    let title = require_non_empty(body.title, "Form title")?;
    let form_url = require_non_empty(body.form_url, "Form URL")?;
    let is_active = body.is_active.unwrap_or(true);

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start upsert contribution form transaction: {e:?}");
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, ContributionFormRow>(
        "SELECT
            id::text,
            kind,
            title,
            form_url,
            is_active,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
         FROM contribution_forms
         WHERE kind = $1
         LIMIT 1
         FOR UPDATE",
    )
    .bind(&kind)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to load existing contribution form: {e:?}");
        internal_server_error()
    })?;

    let form = sqlx::query_as::<_, ContributionFormRow>(
        "INSERT INTO contribution_forms (kind, title, form_url, is_active)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (kind) DO UPDATE
         SET title = EXCLUDED.title,
             form_url = EXCLUDED.form_url,
             is_active = EXCLUDED.is_active,
             updated_at = NOW()
         RETURNING
            id::text,
            kind,
            title,
            form_url,
            is_active,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at",
    )
    .bind(&kind)
    .bind(&title)
    .bind(&form_url)
    .bind(is_active)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to save contribution form: {e:?}");
        internal_server_error()
    })?;

    let action = if before.is_some() {
        "org.form.update"
    } else {
        "org.form.create"
    };
    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action,
            target_table: "contribution_forms",
            target_id: &form.id,
            before_state: before.and_then(|row| serde_json::to_value(&row).ok()),
            after_state: serde_json::to_value(&form).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit upsert contribution form transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Saved contribution form successfully",
            "form": form,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/org/contribution-forms/{id}",
    tag = "Organization",
    summary = "Delete a contribution form (Admin only)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Contribution form UUID")),
    responses(
        (status = 200, description = "Contribution form deleted", content_type = "application/json"),
        (status = 404, description = "Contribution form not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_contribution_form(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    delete_by_id(&state.db, &audit, DeleteTarget::ContributionForms, id).await
}
