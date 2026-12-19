use std::{sync::Arc, time::Duration};

use axum::{Json, http::StatusCode};
use serde::Deserialize;
use serde_json::{Value, json};
use sha1::{Digest, Sha1};
use tokio::sync::Semaphore;

use crate::modules::media::dto::{
    CloudinaryDeleteFailure, CloudinaryDeleteRequest, CloudinaryFolderScope,
    CloudinarySignatureRequest, CloudinarySignatureResponse,
};

pub const DEFAULT_CLOUDINARY_FOLDER_PREFIX: &str = "svbvn_web";
pub const MAX_CLOUDINARY_PUBLIC_ID_CHARS: usize = 255;
pub const MAX_CLOUDINARY_DELETE_BATCH: usize = 100;
const CLOUDINARY_DELETE_CONCURRENCY: usize = 5;
const CLOUDINARY_HTTP_TIMEOUT_SECS: u64 = 15;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CloudinaryConfig {
    pub cloud_name: String,
    pub api_key: String,
    pub api_secret: String,
    pub folder_prefix: String,
}

impl CloudinaryConfig {
    pub fn from_values(
        cloud_name: Option<&str>,
        api_key: Option<&str>,
        api_secret: Option<&str>,
        folder_prefix: Option<&str>,
    ) -> Result<Self, (StatusCode, Json<Value>)> {
        let cloud_name = clean_non_empty(cloud_name)
            .ok_or_else(|| service_unavailable("Cloudinary upload is not configured on server"))?;
        let api_key = clean_non_empty(api_key)
            .ok_or_else(|| service_unavailable("Cloudinary upload is not configured on server"))?;
        let api_secret = clean_non_empty(api_secret)
            .ok_or_else(|| service_unavailable("Cloudinary upload is not configured on server"))?;

        let folder_prefix = normalize_folder_prefix(folder_prefix)?;

        Ok(Self {
            cloud_name,
            api_key,
            api_secret,
            folder_prefix,
        })
    }

    pub fn from_env() -> Result<Self, (StatusCode, Json<Value>)> {
        let cloud_name = std::env::var("CLOUDINARY_CLOUD_NAME").ok();
        let api_key = std::env::var("CLOUDINARY_API_KEY").ok();
        let api_secret = std::env::var("CLOUDINARY_API_SECRET").ok();
        let folder_prefix = std::env::var("CLOUDINARY_FOLDER_PREFIX").ok();

        Self::from_values(
            cloud_name.as_deref(),
            api_key.as_deref(),
            api_secret.as_deref(),
            folder_prefix.as_deref(),
        )
    }
}

fn clean_non_empty(raw: Option<&str>) -> Option<String> {
    raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn normalize_folder_prefix(raw: Option<&str>) -> Result<String, (StatusCode, Json<Value>)> {
    let trimmed = raw
        .map(|s| s.trim().trim_matches('/'))
        .filter(|s| !s.is_empty());

    let Some(prefix) = trimmed else {
        return Ok(DEFAULT_CLOUDINARY_FOLDER_PREFIX.to_string());
    };

    if prefix.contains("..") {
        return Err(service_unavailable(
            "Invalid CLOUDINARY_FOLDER_PREFIX configuration",
        ));
    }

    if prefix == DEFAULT_CLOUDINARY_FOLDER_PREFIX
        || prefix.starts_with(&format!("{DEFAULT_CLOUDINARY_FOLDER_PREFIX}/"))
    {
        Ok(prefix.to_string())
    } else {
        Ok(format!("{DEFAULT_CLOUDINARY_FOLDER_PREFIX}/{prefix}"))
    }
}

fn bad_request(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::BAD_REQUEST, Json(json!({ "message": message })))
}

fn service_unavailable(message: &str) -> (StatusCode, Json<Value>) {
    (
        StatusCode::SERVICE_UNAVAILABLE,
        Json(json!({ "message": message })),
    )
}

fn internal_server_error() -> (StatusCode, Json<Value>) {
    (
        StatusCode::INTERNAL_SERVER_ERROR,
        Json(json!({ "message": "Internal server error" })),
    )
}

pub fn resolve_target_folder(prefix: &str, scope: CloudinaryFolderScope) -> String {
    format!("{prefix}/{}", scope.as_segment())
}

/// Computes Cloudinary SHA-1 request signature by sorting parameters alphabetically
/// (`k1=v1&k2=v2...<api_secret>`).
pub fn sign_cloudinary_params(params: &[(&str, &str)], api_secret: &str) -> String {
    let mut sorted = params.to_vec();
    sorted.sort_by(|a, b| a.0.cmp(b.0));

    let joined = sorted
        .into_iter()
        .filter(|(_, val)| !val.is_empty())
        .map(|(key, val)| format!("{key}={val}"))
        .collect::<Vec<_>>()
        .join("&");

    let mut hasher = Sha1::new();
    hasher.update(joined.as_bytes());
    hasher.update(api_secret.as_bytes());
    hex::encode(hasher.finalize())
}

pub fn normalize_basic_public_ids(raw_ids: Vec<String>) -> Result<Vec<String>, (StatusCode, Json<Value>)> {
    let mut ids = Vec::with_capacity(raw_ids.len());
    for raw in raw_ids {
        let trimmed = raw.trim().to_string();
        if trimmed.is_empty() {
            continue;
        }
        if trimmed.chars().count() > MAX_CLOUDINARY_PUBLIC_ID_CHARS {
            return Err(bad_request(&format!(
                "Cloudinary public_id must be at most {MAX_CLOUDINARY_PUBLIC_ID_CHARS} characters"
            )));
        }
        if trimmed.contains("..") || trimmed.starts_with('/') {
            return Err(bad_request("Invalid Cloudinary public_id"));
        }
        if !ids.iter().any(|existing| existing == &trimmed) {
            ids.push(trimmed);
        }
    }

    if ids.is_empty() {
        return Err(bad_request("Provide at least one public_id to delete"));
    }
    if ids.len() > MAX_CLOUDINARY_DELETE_BATCH {
        return Err(bad_request(&format!(
            "Delete batch size must be at most {MAX_CLOUDINARY_DELETE_BATCH} assets per request"
        )));
    }

    Ok(ids)
}

pub fn validate_public_ids_with_prefix(
    raw_ids: Vec<String>,
    folder_prefix: &str,
) -> Result<Vec<String>, (StatusCode, Json<Value>)> {
    let ids = normalize_basic_public_ids(raw_ids)?;
    let expected_prefix = format!("{folder_prefix}/");
    for pid in &ids {
        if !pid.starts_with(&expected_prefix) {
            return Err(bad_request(&format!(
                "public_id `{pid}` must belong to folder prefix `{folder_prefix}/`"
            )));
        }
    }
    Ok(ids)
}

pub fn build_signature_payload(
    config: &CloudinaryConfig,
    scope: CloudinaryFolderScope,
    timestamp: i64,
) -> CloudinarySignatureResponse {
    let folder = resolve_target_folder(&config.folder_prefix, scope);
    let ts_str = timestamp.to_string();
    let signature = sign_cloudinary_params(
        &[("folder", &folder), ("timestamp", &ts_str)],
        &config.api_secret,
    );

    CloudinarySignatureResponse {
        cloud_name: config.cloud_name.clone(),
        api_key: config.api_key.clone(),
        timestamp,
        folder,
        signature,
        upload_url: format!(
            "https://api.cloudinary.com/v1_1/{}/image/upload",
            config.cloud_name
        ),
    }
}

#[utoipa::path(
    post,
    path = "/admin/media/cloudinary-signature",
    tag = "Media",
    summary = "Generate a short-lived Cloudinary signed upload signature for direct client uploads (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = CloudinarySignatureRequest,
    responses(
        (status = 200, description = "Signed Cloudinary upload parameters", body = CloudinarySignatureResponse),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Insufficient permissions", content_type = "application/json"),
        (status = 503, description = "Cloudinary is not configured on server", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_cloudinary_signature(
    Json(body): Json<CloudinarySignatureRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let config = CloudinaryConfig::from_env()?;
    let timestamp = time::OffsetDateTime::now_utc().unix_timestamp();
    let payload = build_signature_payload(&config, body.folder, timestamp);

    Ok((StatusCode::OK, Json(json!(payload))))
}

#[derive(Deserialize)]
struct CloudinaryDestroyResponse {
    result: Option<String>,
    error: Option<CloudinaryApiError>,
}

#[derive(Deserialize)]
struct CloudinaryApiError {
    message: Option<String>,
}

enum DestroyOutcome {
    Deleted(String),
    NotFound(String),
    Failed(CloudinaryDeleteFailure),
}

async fn destroy_single_asset(
    client: reqwest::Client,
    config: Arc<CloudinaryConfig>,
    public_id: String,
    semaphore: Arc<Semaphore>,
) -> DestroyOutcome {
    let Ok(_permit) = semaphore.acquire_owned().await else {
        return DestroyOutcome::Failed(CloudinaryDeleteFailure {
            public_id,
            reason: "Cleanup task cancelled".into(),
        });
    };

    let timestamp = time::OffsetDateTime::now_utc().unix_timestamp().to_string();
    let signature = sign_cloudinary_params(
        &[("public_id", &public_id), ("timestamp", &timestamp)],
        &config.api_secret,
    );
    let endpoint = format!(
        "https://api.cloudinary.com/v1_1/{}/image/destroy",
        config.cloud_name
    );

    let response = client
        .post(&endpoint)
        .form(&[
            ("public_id", public_id.as_str()),
            ("timestamp", timestamp.as_str()),
            ("api_key", config.api_key.as_str()),
            ("signature", signature.as_str()),
        ])
        .send()
        .await;

    let resp = match response {
        Ok(r) => r,
        Err(err) => {
            return DestroyOutcome::Failed(CloudinaryDeleteFailure {
                public_id,
                reason: format!("Request failed: {err}"),
            });
        }
    };

    let status = resp.status();
    let parsed = resp.json::<CloudinaryDestroyResponse>().await;
    match parsed {
        Ok(body) if status.is_success() => match body.result.as_deref() {
            Some("ok") => DestroyOutcome::Deleted(public_id),
            Some("not found") => DestroyOutcome::NotFound(public_id),
            Some(other) => DestroyOutcome::Failed(CloudinaryDeleteFailure {
                public_id,
                reason: format!("Unexpected Cloudinary result: {other}"),
            }),
            None => DestroyOutcome::Failed(CloudinaryDeleteFailure {
                public_id,
                reason: body
                    .error
                    .and_then(|e| e.message)
                    .unwrap_or_else(|| "Empty Cloudinary response".into()),
            }),
        },
        Ok(body) => DestroyOutcome::Failed(CloudinaryDeleteFailure {
            public_id,
            reason: body
                .error
                .and_then(|e| e.message)
                .unwrap_or_else(|| format!("Cloudinary returned HTTP {status}")),
        }),
        Err(err) => DestroyOutcome::Failed(CloudinaryDeleteFailure {
            public_id,
            reason: format!("Invalid Cloudinary response ({status}): {err}"),
        }),
    }
}

#[utoipa::path(
    post,
    path = "/admin/media/cloudinary-delete",
    tag = "Media",
    summary = "Delete uploaded or orphaned assets on Cloudinary by public_id (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = CloudinaryDeleteRequest,
    responses(
        (status = 200, description = "Cloudinary deletion summary", content_type = "application/json"),
        (status = 400, description = "Invalid public_ids", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Insufficient permissions", content_type = "application/json"),
        (status = 503, description = "Cloudinary is not configured on server", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_cloudinary_assets(
    Json(body): Json<CloudinaryDeleteRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    normalize_basic_public_ids(body.public_ids.clone())?;
    let config = Arc::new(CloudinaryConfig::from_env()?);
    let public_ids = validate_public_ids_with_prefix(body.public_ids, &config.folder_prefix)?;

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(CLOUDINARY_HTTP_TIMEOUT_SECS))
        .build()
        .map_err(|e| {
            eprintln!("Failed to initialize reqwest client: {e:?}");
            internal_server_error()
        })?;

    let semaphore = Arc::new(Semaphore::new(CLOUDINARY_DELETE_CONCURRENCY));
    let mut handles = Vec::with_capacity(public_ids.len());
    for public_id in public_ids {
        handles.push(tokio::spawn(destroy_single_asset(
            client.clone(),
            Arc::clone(&config),
            public_id,
            Arc::clone(&semaphore),
        )));
    }

    let mut deleted = Vec::new();
    let mut not_found = Vec::new();
    let mut failed = Vec::new();

    for handle in handles {
        match handle.await {
            Ok(DestroyOutcome::Deleted(id)) => deleted.push(id),
            Ok(DestroyOutcome::NotFound(id)) => not_found.push(id),
            Ok(DestroyOutcome::Failed(err)) => failed.push(err),
            Err(join_err) => {
                eprintln!("Cloudinary destroy join error: {join_err}");
                return Err(internal_server_error());
            }
        }
    }

    let deleted_count = deleted.len();
    let not_found_count = not_found.len();
    let failed_count = failed.len();

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": format!(
                "Cloudinary cleanup finished: {deleted_count} deleted, {not_found_count} not found, {failed_count} failed"
            ),
            "deleted": deleted,
            "not_found": not_found,
            "failed": failed,
        })),
    ))
}
