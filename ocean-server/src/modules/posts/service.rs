use std::collections::{HashMap, HashSet};

use axum::{
    Extension, Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::{FromRow, PgConnection, PgPool, Postgres, Transaction};

use crate::{
    config::{r#enum::PostType, state::AppState},
    modules::{
        audit::service::{AuditContext, AuditEntry, record_audit_log_in_tx},
        auth::middleware::AuthUser,
        posts::dto::{
            AdminPostListQuery, AdminPostTypeFilter, PostAssetInput, PostListQuery,
            PostPublishStatus, PostTypeFilter, PostUpsertRequest,
        },
    },
    utils::datetime_validation::parse_optional_timestamp,
};

const DEFAULT_PUBLIC_LIMIT: u32 = 9;
const DEFAULT_ADMIN_LIMIT: u32 = 20;
const MAX_PAGE_LIMIT: u32 = 100;
const MAX_POST_ASSETS: usize = 50;
const MAX_CLOUDINARY_ID_CHARS: usize = 255;

macro_rules! post_select_sql {
    ($suffix:literal) => {
        concat!(
            "SELECT
                p.id::text AS id,
                p.author_id::text AS author_id,
                u.name AS author_name,
                p.title,
                p.description,
                p.content,
                p.post_type,
                p.is_external,
                to_char(p.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS published_at,
                to_char(p.source_published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS source_published_at,
                p.source_url,
                p.source_author,
                to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                to_char(p.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
             FROM posts p
             LEFT JOIN users u ON u.id = p.author_id ",
            $suffix
        )
    };
}

#[derive(Clone, Serialize, FromRow)]
pub struct PostAssetRow {
    pub id: String,
    pub post_id: String,
    pub is_primary: bool,
    pub url: String,
    pub description: Option<String>,
    pub cloudinary_public_id: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Clone, Serialize, FromRow)]
pub(super) struct PostCoverAssetRow {
    pub(super) id: String,
    pub(super) post_id: String,
    pub(super) is_primary: bool,
    pub(super) url: String,
    pub(super) description: Option<String>,
}

#[derive(Clone, FromRow)]
pub(super) struct PostAssetCountRow {
    pub(super) post_id: String,
    pub(super) count: i64,
}

#[derive(FromRow)]
pub(super) struct PublicPostListBaseRow {
    pub(super) id: String,
    pub(super) title: String,
    pub(super) description: Option<String>,
    pub(super) content_excerpt: Option<String>,
    pub(super) post_type: PostType,
    pub(super) is_external: bool,
    pub(super) published_at: Option<String>,
    pub(super) source_published_at: Option<String>,
    pub(super) source_url: Option<String>,
    pub(super) source_author: Option<String>,
    pub(super) created_at: String,
    pub(super) updated_at: String,
}

#[derive(Clone, Serialize)]
pub(super) struct PublicPostListItem {
    pub(super) id: String,
    pub(super) title: String,
    pub(super) description: Option<String>,
    pub(super) content_excerpt: Option<String>,
    pub(super) post_type: PostType,
    pub(super) is_external: bool,
    pub(super) published_at: Option<String>,
    pub(super) source_published_at: Option<String>,
    pub(super) source_url: Option<String>,
    pub(super) source_author: Option<String>,
    pub(super) created_at: String,
    pub(super) updated_at: String,
    pub(super) assets: Vec<PostCoverAssetRow>,
    pub(super) assets_count: i64,
}

#[derive(FromRow)]
pub(super) struct AdminPostListBaseRow {
    pub(super) id: String,
    pub(super) author_id: Option<String>,
    pub(super) author_name: Option<String>,
    pub(super) title: String,
    pub(super) post_type: PostType,
    pub(super) is_external: bool,
    pub(super) published_at: Option<String>,
    pub(super) source_published_at: Option<String>,
    pub(super) source_url: Option<String>,
    pub(super) source_author: Option<String>,
    pub(super) created_at: String,
    pub(super) updated_at: String,
}

#[derive(Clone, Serialize)]
pub(super) struct AdminPostListItem {
    pub(super) id: String,
    pub(super) author_id: Option<String>,
    pub(super) author_name: Option<String>,
    pub(super) title: String,
    pub(super) post_type: PostType,
    pub(super) is_external: bool,
    pub(super) published_at: Option<String>,
    pub(super) source_published_at: Option<String>,
    pub(super) source_url: Option<String>,
    pub(super) source_author: Option<String>,
    pub(super) created_at: String,
    pub(super) updated_at: String,
    pub(super) assets: Vec<PostCoverAssetRow>,
    pub(super) assets_count: i64,
}

async fn load_post_list_media(
    pool: &PgPool,
    ids: &[String],
) -> Result<(Vec<PostCoverAssetRow>, Vec<PostAssetCountRow>), (StatusCode, Json<Value>)> {
    if ids.is_empty() {
        return Ok((Vec::new(), Vec::new()));
    }

    let mut conn = pool.acquire().await.map_err(|e| {
        eprintln!("Failed to acquire DB connection for post list media: {e:?}");
        internal_server_error()
    })?;

    let covers = sqlx::query_as::<_, PostCoverAssetRow>(
        "SELECT DISTINCT ON (post_id)
                id::text AS id, post_id::text AS post_id, is_primary, url, description
         FROM post_assets
         WHERE post_id = ANY($1::text[]::uuid[])
         ORDER BY post_id, is_primary DESC, created_at ASC, id ASC",
    )
    .bind(ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load post cover assets: {e:?}");
        internal_server_error()
    })?;

    let counts = sqlx::query_as::<_, PostAssetCountRow>(
        "SELECT post_id::text AS post_id, COUNT(*)::bigint AS count
         FROM post_assets
         WHERE post_id = ANY($1::text[]::uuid[])
         GROUP BY post_id",
    )
    .bind(ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to count post assets: {e:?}");
        internal_server_error()
    })?;

    Ok((covers, counts))
}

fn index_cover_assets_and_counts(
    covers: Vec<PostCoverAssetRow>,
    counts: Vec<PostAssetCountRow>,
) -> (HashMap<String, PostCoverAssetRow>, HashMap<String, i64>) {
    let mut cover_map: HashMap<String, PostCoverAssetRow> = HashMap::new();
    for cover in covers {
        if let Some(existing) = cover_map.get_mut(&cover.post_id) {
            if !existing.is_primary && cover.is_primary {
                *existing = cover;
            }
        } else {
            cover_map.insert(cover.post_id.clone(), cover);
        }
    }

    let mut count_map: HashMap<String, i64> = HashMap::new();
    for row in counts {
        count_map.insert(row.post_id, row.count);
    }

    (cover_map, count_map)
}

pub(super) fn assemble_public_post_list(
    bases: Vec<PublicPostListBaseRow>,
    covers: Vec<PostCoverAssetRow>,
    counts: Vec<PostAssetCountRow>,
) -> Vec<PublicPostListItem> {
    let (mut cover_map, count_map) = index_cover_assets_and_counts(covers, counts);
    bases
        .into_iter()
        .map(|base| {
            let assets: Vec<PostCoverAssetRow> = cover_map.remove(&base.id).into_iter().collect();
            let assets_count = count_map
                .get(&base.id)
                .copied()
                .unwrap_or(assets.len() as i64);
            PublicPostListItem {
                id: base.id,
                title: base.title,
                description: base.description,
                content_excerpt: base.content_excerpt,
                post_type: base.post_type,
                is_external: base.is_external,
                published_at: base.published_at,
                source_published_at: base.source_published_at,
                source_url: base.source_url,
                source_author: base.source_author,
                created_at: base.created_at,
                updated_at: base.updated_at,
                assets,
                assets_count,
            }
        })
        .collect()
}

pub(super) fn assemble_admin_post_list(
    bases: Vec<AdminPostListBaseRow>,
    covers: Vec<PostCoverAssetRow>,
    counts: Vec<PostAssetCountRow>,
) -> Vec<AdminPostListItem> {
    let (mut cover_map, count_map) = index_cover_assets_and_counts(covers, counts);
    bases
        .into_iter()
        .map(|base| {
            let assets: Vec<PostCoverAssetRow> = cover_map.remove(&base.id).into_iter().collect();
            let assets_count = count_map
                .get(&base.id)
                .copied()
                .unwrap_or(assets.len() as i64);
            AdminPostListItem {
                id: base.id,
                author_id: base.author_id,
                author_name: base.author_name,
                title: base.title,
                post_type: base.post_type,
                is_external: base.is_external,
                published_at: base.published_at,
                source_published_at: base.source_published_at,
                source_url: base.source_url,
                source_author: base.source_author,
                created_at: base.created_at,
                updated_at: base.updated_at,
                assets,
                assets_count,
            }
        })
        .collect()
}

#[derive(FromRow)]
struct PostBaseRow {
    id: String,
    author_id: Option<String>,
    author_name: Option<String>,
    title: String,
    description: Option<String>,
    content: Option<String>,
    post_type: PostType,
    is_external: bool,
    published_at: Option<String>,
    source_published_at: Option<String>,
    source_url: Option<String>,
    source_author: Option<String>,
    created_at: String,
    updated_at: String,
}

#[derive(Clone, Serialize)]
pub struct PostResponse {
    pub id: String,
    pub title: String,
    pub description: Option<String>,
    pub content: Option<String>,
    pub post_type: PostType,
    pub is_external: bool,
    pub published_at: Option<String>,
    pub source_published_at: Option<String>,
    pub source_url: Option<String>,
    pub source_author: Option<String>,
    pub created_at: String,
    pub updated_at: String,
    pub assets: Vec<PostAssetRow>,
}

#[derive(Clone, Serialize)]
pub struct AdminPostResponse {
    #[serde(flatten)]
    pub post: PostResponse,
    pub author_id: Option<String>,
    pub author_name: Option<String>,
}

#[derive(FromRow)]
struct PostTypeCountRow {
    post_type: PostType,
    count: i64,
}

#[derive(Default, Serialize)]
struct PostCountsByType {
    all: i64,
    news: i64,
    activity: i64,
    event: i64,
    announcement: i64,
    project: i64,
}

impl PostCountsByType {
    fn from_rows(rows: Vec<PostTypeCountRow>) -> Self {
        let mut counts = Self::default();
        for row in rows {
            match row.post_type {
                PostType::News => counts.news = row.count,
                PostType::Activity => counts.activity = row.count,
                PostType::Event => counts.event = row.count,
                PostType::Announcement => counts.announcement = row.count,
                PostType::Project => counts.project = row.count,
                PostType::Draft => continue,
            }
            counts.all += row.count;
        }
        counts
    }

    fn count_for(&self, filter: PostTypeFilter) -> i64 {
        match filter {
            PostTypeFilter::All => self.all,
            PostTypeFilter::News => self.news,
            PostTypeFilter::Activity => self.activity,
            PostTypeFilter::Event => self.event,
            PostTypeFilter::Announcement => self.announcement,
            PostTypeFilter::Project => self.project,
        }
    }
}

#[derive(Debug)]
pub(super) struct ValidatedPostAsset {
    pub(super) url: String,
    pub(super) is_primary: bool,
    pub(super) description: Option<String>,
    pub(super) cloudinary_public_id: Option<String>,
}

#[derive(Debug)]
pub(super) struct ValidatedPostInput {
    pub(super) title: String,
    pub(super) description: Option<String>,
    pub(super) content: Option<String>,
    pub(super) post_type: PostType,
    pub(super) is_external: bool,
    pub(super) published_at: Option<String>,
    pub(super) source_published_at: Option<String>,
    pub(super) source_url: Option<String>,
    pub(super) source_author: Option<String>,
    pub(super) assets: Option<Vec<ValidatedPostAsset>>,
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

pub(super) fn normalize_optional(raw: Option<String>) -> Option<String> {
    raw.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

pub(super) fn validate_optional_http_url(
    raw: Option<String>,
    label: &str,
) -> Result<Option<String>, (StatusCode, Json<Value>)> {
    let Some(val) = normalize_optional(raw) else {
        return Ok(None);
    };

    if val.chars().any(char::is_whitespace) {
        return Err(bad_request(&format!(
            "{label} must be a valid http:// or https:// URL"
        )));
    }

    let lower = val.to_ascii_lowercase();
    let rest = if let Some(after) = lower.strip_prefix("https://") {
        after
    } else if let Some(after) = lower.strip_prefix("http://") {
        after
    } else {
        return Err(bad_request(&format!(
            "{label} must be a valid http:// or https:// URL"
        )));
    };

    let authority = rest.split(['/', '?', '#']).next().unwrap_or("");
    if authority.is_empty() || authority.starts_with(':') || authority.starts_with('.') {
        return Err(bad_request(&format!(
            "{label} must be a valid http:// or https:// URL"
        )));
    }

    Ok(Some(val))
}

pub(super) fn validate_post_assets(
    items: Vec<PostAssetInput>,
) -> Result<Vec<ValidatedPostAsset>, (StatusCode, Json<Value>)> {
    if items.len() > MAX_POST_ASSETS {
        return Err(bad_request("Post can have at most 50 assets"));
    }

    let mut result = Vec::with_capacity(items.len());
    let mut has_primary = false;

    for item in items {
        let url = item.url.trim().to_string();
        if url.is_empty() {
            return Err(bad_request("Asset URL is required"));
        }

        let cloudinary_public_id = normalize_optional(item.cloudinary_public_id);
        if let Some(ref pid) = cloudinary_public_id
            && pid.chars().count() > MAX_CLOUDINARY_ID_CHARS
        {
            return Err(bad_request(
                "Cloudinary public_id must be at most 255 characters",
            ));
        }

        let is_primary = if item.is_primary && !has_primary {
            has_primary = true;
            true
        } else {
            false
        };

        result.push(ValidatedPostAsset {
            url,
            is_primary,
            description: normalize_optional(item.description),
            cloudinary_public_id,
        });
    }

    if !has_primary && let Some(first) = result.first_mut() {
        first.is_primary = true;
    }

    Ok(result)
}

pub(super) fn validate_post_input(
    body: PostUpsertRequest,
) -> Result<ValidatedPostInput, (StatusCode, Json<Value>)> {
    let title = body.title.trim().to_string();
    if title.is_empty() {
        return Err(bad_request("Post title is required"));
    }

    let description = normalize_optional(body.description);
    let content = normalize_optional(body.content);
    let source_author = normalize_optional(body.source_author);
    let source_url = validate_optional_http_url(body.source_url, "Source URL")?;
    let source_published_at =
        parse_optional_timestamp(body.source_published_at, "Source published timestamp")?;
    let parsed_published_at =
        parse_optional_timestamp(body.published_at, "Published timestamp")?;
    let published_at = if body.post_type == PostType::Draft {
        None
    } else {
        parsed_published_at
    };

    if body.is_external {
        if source_url.is_none() {
            return Err(bad_request("Source URL is required for external posts"));
        }
    } else if body.post_type != PostType::Draft && content.is_none() {
        return Err(bad_request(
            "Post content is required for non-external published posts",
        ));
    }

    let assets = body.assets.map(validate_post_assets).transpose()?;

    Ok(ValidatedPostInput {
        title,
        description,
        content,
        post_type: body.post_type,
        is_external: body.is_external,
        published_at,
        source_published_at,
        source_url,
        source_author,
        assets,
    })
}

async fn hydrate_posts_with_conn(
    conn: &mut PgConnection,
    bases: Vec<PostBaseRow>,
) -> Result<Vec<AdminPostResponse>, (StatusCode, Json<Value>)> {
    if bases.is_empty() {
        return Ok(Vec::new());
    }

    let post_ids: Vec<String> = bases.iter().map(|b| b.id.clone()).collect();
    let asset_rows = sqlx::query_as::<_, PostAssetRow>(
        "SELECT
            id::text AS id,
            post_id::text AS post_id,
            COALESCE(is_primary, false) AS is_primary,
            url,
            description,
            cloudinary_public_id,
            to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
            to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
         FROM post_assets
         WHERE post_id = ANY($1::text[]::uuid[])
         ORDER BY COALESCE(is_primary, false) DESC, created_at ASC, id ASC",
    )
    .bind(&post_ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load post assets: {e:?}");
        internal_server_error()
    })?;

    let mut assets_map: HashMap<String, Vec<PostAssetRow>> = HashMap::new();
    for asset in asset_rows {
        assets_map
            .entry(asset.post_id.clone())
            .or_default()
            .push(asset);
    }

    Ok(bases
        .into_iter()
        .map(|base| {
            let assets = assets_map.remove(&base.id).unwrap_or_default();
            AdminPostResponse {
                post: PostResponse {
                    id: base.id,
                    title: base.title,
                    description: base.description,
                    content: base.content,
                    post_type: base.post_type,
                    is_external: base.is_external,
                    published_at: base.published_at,
                    source_published_at: base.source_published_at,
                    source_url: base.source_url,
                    source_author: base.source_author,
                    created_at: base.created_at,
                    updated_at: base.updated_at,
                    assets,
                },
                author_id: base.author_id,
                author_name: base.author_name,
            }
        })
        .collect())
}

async fn fetch_admin_post_by_id_with_conn(
    conn: &mut PgConnection,
    id: &str,
) -> Result<Option<AdminPostResponse>, (StatusCode, Json<Value>)> {
    let base = sqlx::query_as::<_, PostBaseRow>(post_select_sql!("WHERE p.id = $1::uuid LIMIT 1"))
        .bind(id)
        .fetch_optional(&mut *conn)
        .await
        .map_err(|e| {
            if is_pg_code(&e, "22P02") {
                return not_found("Post not found");
            }
            eprintln!("Failed to fetch post detail: {e:?}");
            internal_server_error()
        })?;

    let Some(base) = base else {
        return Ok(None);
    };

    let mut hydrated = hydrate_posts_with_conn(conn, vec![base]).await?;
    Ok(Some(hydrated.remove(0)))
}

async fn insert_assets_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    post_id: &str,
    assets: &[ValidatedPostAsset],
) -> Result<(), (StatusCode, Json<Value>)> {
    for asset in assets {
        sqlx::query(
            "INSERT INTO post_assets (post_id, is_primary, url, description, cloudinary_public_id)
             VALUES ($1::uuid, $2, $3, $4, $5)",
        )
        .bind(post_id)
        .bind(asset.is_primary)
        .bind(&asset.url)
        .bind(&asset.description)
        .bind(&asset.cloudinary_public_id)
        .execute(&mut **tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to insert post asset: {e:?}");
            internal_server_error()
        })?;
    }
    Ok(())
}

// ==================== Public Read Endpoints ====================

#[utoipa::path(
    get,
    path = "/posts",
    tag = "Posts",
    summary = "List public posts with pagination, search, type filter, time range, and sort",
    params(PostListQuery),
    responses(
        (status = 200, description = "Paginated public posts with counts by type", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_posts(
    State(state): State<AppState>,
    Query(query): Query<PostListQuery>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let page = query.page.unwrap_or(1).max(1);
    let limit = query
        .limit
        .unwrap_or(DEFAULT_PUBLIC_LIMIT)
        .clamp(1, MAX_PAGE_LIMIT);
    let offset = i64::from(page - 1) * i64::from(limit);

    let search = normalize_optional(query.search);
    let post_type_filter = query.post_type.unwrap_or_default();
    let post_type_str = post_type_filter.as_filter_str();
    let time_range = query.time_range.unwrap_or_default().as_str();
    let sort = query.sort.unwrap_or_default().as_str();

    let count_rows = sqlx::query_as::<_, PostTypeCountRow>(
        "SELECT p.post_type, COUNT(*)::bigint AS count
         FROM posts p
         WHERE p.post_type <> 'draft'
           AND p.published_at IS NOT NULL
           AND p.published_at <= NOW()
           AND (
             $1::text = 'all'
             OR ($1 = '7d' AND p.published_at >= NOW() - INTERVAL '7 days')
             OR ($1 = '30d' AND p.published_at >= NOW() - INTERVAL '30 days')
             OR ($1 = '90d' AND p.published_at >= NOW() - INTERVAL '90 days')
             OR ($1 = 'year' AND p.published_at >= date_trunc('year', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
           )
           AND (
             $2::text IS NULL
             OR p.title ILIKE '%' || $2 || '%'
             OR COALESCE(p.description, '') ILIKE '%' || $2 || '%'
             OR COALESCE(p.content, '') ILIKE '%' || $2 || '%'
             OR COALESCE(p.source_author, '') ILIKE '%' || $2 || '%'
           )
         GROUP BY p.post_type",
    )
    .bind(time_range)
    .bind(&search)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to count public posts: {e:?}");
        internal_server_error()
    })?;

    let counts_by_type = PostCountsByType::from_rows(count_rows);
    let total = counts_by_type.count_for(post_type_filter);
    let total_pages = if total == 0 {
        1
    } else {
        (total as u64).div_ceil(u64::from(limit))
    };

    let items: Vec<PublicPostListItem> = if total == 0 {
        Vec::new()
    } else {
        let bases = sqlx::query_as::<_, PublicPostListBaseRow>(
            "SELECT
                p.id::text AS id,
                p.title,
                p.description,
                CASE
                    WHEN COALESCE(NULLIF(btrim(p.description), ''), '') = ''
                         AND p.content IS NOT NULL
                         AND btrim(p.content) <> ''
                    THEN LEFT(btrim(p.content), 260)
                    ELSE NULL
                END AS content_excerpt,
                p.post_type,
                p.is_external,
                to_char(p.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS published_at,
                to_char(p.source_published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS source_published_at,
                p.source_url,
                p.source_author,
                to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                to_char(p.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
             FROM posts p
             WHERE p.post_type <> 'draft'
               AND p.published_at IS NOT NULL
               AND p.published_at <= NOW()
               AND (
                 $1::text = 'all'
                 OR ($1 = '7d' AND p.published_at >= NOW() - INTERVAL '7 days')
                 OR ($1 = '30d' AND p.published_at >= NOW() - INTERVAL '30 days')
                 OR ($1 = '90d' AND p.published_at >= NOW() - INTERVAL '90 days')
                 OR ($1 = 'year' AND p.published_at >= date_trunc('year', NOW() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh')
               )
               AND (
                 $2::text IS NULL
                 OR p.title ILIKE '%' || $2 || '%'
                 OR COALESCE(p.description, '') ILIKE '%' || $2 || '%'
                 OR COALESCE(p.content, '') ILIKE '%' || $2 || '%'
                 OR COALESCE(p.source_author, '') ILIKE '%' || $2 || '%'
               )
               AND ($3::text IS NULL OR p.post_type::text = $3)
             ORDER BY
               CASE WHEN $4 = 'asc' THEN p.published_at END ASC,
               CASE WHEN $4 = 'desc' THEN p.published_at END DESC,
               CASE WHEN $4 = 'asc' THEN p.created_at END ASC,
               p.created_at DESC
             LIMIT $5 OFFSET $6",
        )
        .bind(time_range)
        .bind(&search)
        .bind(post_type_str)
        .bind(sort)
        .bind(i64::from(limit))
        .bind(offset)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list public posts: {e:?}");
            internal_server_error()
        })?;

        let ids: Vec<String> = bases.iter().map(|b| b.id.clone()).collect();
        let (covers, counts) = load_post_list_media(&state.db, &ids).await?;
        assemble_public_post_list(bases, covers, counts)
    };

    Ok((
        StatusCode::OK,
        Json(json!({
            "items": items,
            "total": total,
            "page": page,
            "limit": limit,
            "total_pages": total_pages,
            "counts_by_type": counts_by_type,
        })),
    ))
}

#[utoipa::path(
    get,
    path = "/posts/{id}",
    tag = "Posts",
    summary = "Get a single public post by ID with assets and up to 3 related posts",
    params(("id" = String, Path, description = "Post UUID")),
    responses(
        (status = 200, description = "Public post detail and related posts", content_type = "application/json"),
        (status = 404, description = "Post not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_post_detail(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Post not found"));
    }

    let mut conn = state.db.acquire().await.map_err(|e| {
        eprintln!("Failed to acquire DB connection: {e:?}");
        internal_server_error()
    })?;

    let base = sqlx::query_as::<_, PostBaseRow>(post_select_sql!(
        "WHERE p.id = $1::uuid
           AND p.post_type <> 'draft'
           AND p.published_at IS NOT NULL
           AND p.published_at <= NOW()
         LIMIT 1"
    ))
    .bind(&id)
    .fetch_optional(&mut *conn)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Post not found");
        }
        eprintln!("Failed to get public post detail: {e:?}");
        internal_server_error()
    })?;

    let Some(base) = base else {
        return Err(not_found("Post not found"));
    };

    let related_bases = sqlx::query_as::<_, PostBaseRow>(post_select_sql!(
        "WHERE p.id <> $1::uuid
           AND p.post_type <> 'draft'
           AND p.published_at IS NOT NULL
           AND p.published_at <= NOW()
         ORDER BY (p.post_type = $2) DESC, p.published_at DESC, p.created_at DESC
         LIMIT 3"
    ))
    .bind(&id)
    .bind(base.post_type)
    .fetch_all(&mut *conn)
        .await
        .map_err(|e| {
            eprintln!("Failed to fetch related posts: {e:?}");
            internal_server_error()
        })?;

    let mut all_bases = Vec::with_capacity(1 + related_bases.len());
    all_bases.push(base);
    all_bases.extend(related_bases);

    let mut hydrated = hydrate_posts_with_conn(&mut conn, all_bases).await?;
    let post = hydrated.remove(0).post;
    let related_posts: Vec<PostResponse> = hydrated.into_iter().map(|row| row.post).collect();

    Ok((
        StatusCode::OK,
        Json(json!({
            "post": post,
            "related_posts": related_posts,
        })),
    ))
}

// ==================== Admin Management Endpoints ====================

#[utoipa::path(
    get,
    path = "/admin/posts",
    tag = "Posts",
    summary = "List all posts including drafts and unpublished posts (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(AdminPostListQuery),
    responses(
        (status = 200, description = "Paginated admin posts list", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_admin_posts(
    State(state): State<AppState>,
    Query(query): Query<AdminPostListQuery>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let page = query.page.unwrap_or(1).max(1);
    let limit = query
        .limit
        .unwrap_or(DEFAULT_ADMIN_LIMIT)
        .clamp(1, MAX_PAGE_LIMIT);
    let offset = i64::from(page - 1) * i64::from(limit);

    let search = normalize_optional(query.search);
    let post_type = query
        .post_type
        .unwrap_or(AdminPostTypeFilter::All)
        .as_filter_str();
    let is_external = query.is_external;
    let published_status = query
        .published_status
        .unwrap_or(PostPublishStatus::All)
        .as_str();
    let sort = query.sort.unwrap_or_default().as_str();

    let total: i64 = sqlx::query_scalar(
        "SELECT COUNT(*)
         FROM posts p
         WHERE ($1::text IS NULL OR p.post_type::text = $1)
           AND ($2::bool IS NULL OR p.is_external = $2)
           AND (
             $3::text = 'all'
             OR ($3 = 'published' AND p.post_type <> 'draft' AND p.published_at IS NOT NULL AND p.published_at <= NOW())
             OR ($3 = 'unpublished' AND (p.post_type = 'draft' OR p.published_at IS NULL))
             OR ($3 = 'scheduled' AND p.post_type <> 'draft' AND p.published_at IS NOT NULL AND p.published_at > NOW())
           )
           AND (
             $4::text IS NULL
             OR p.title ILIKE '%' || $4 || '%'
             OR COALESCE(p.description, '') ILIKE '%' || $4 || '%'
             OR COALESCE(p.content, '') ILIKE '%' || $4 || '%'
             OR COALESCE(p.source_author, '') ILIKE '%' || $4 || '%'
           )",
    )
    .bind(post_type)
    .bind(is_external)
    .bind(published_status)
    .bind(&search)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to count admin posts: {e:?}");
        internal_server_error()
    })?;

    let total_pages = if total == 0 {
        1
    } else {
        (total as u64).div_ceil(u64::from(limit))
    };

    let items: Vec<AdminPostListItem> = if total == 0 {
        Vec::new()
    } else {
        let bases = sqlx::query_as::<_, AdminPostListBaseRow>(
            "SELECT
                p.id::text AS id,
                p.author_id::text AS author_id,
                u.name AS author_name,
                p.title,
                p.post_type,
                p.is_external,
                to_char(p.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS published_at,
                to_char(p.source_published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS source_published_at,
                p.source_url,
                p.source_author,
                to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS created_at,
                to_char(p.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') AS updated_at
             FROM posts p
             LEFT JOIN users u ON u.id = p.author_id
             WHERE ($1::text IS NULL OR p.post_type::text = $1)
               AND ($2::bool IS NULL OR p.is_external = $2)
               AND (
                 $3::text = 'all'
                 OR ($3 = 'published' AND p.post_type <> 'draft' AND p.published_at IS NOT NULL AND p.published_at <= NOW())
                 OR ($3 = 'unpublished' AND (p.post_type = 'draft' OR p.published_at IS NULL))
                 OR ($3 = 'scheduled' AND p.post_type <> 'draft' AND p.published_at IS NOT NULL AND p.published_at > NOW())
               )
               AND (
                 $4::text IS NULL
                 OR p.title ILIKE '%' || $4 || '%'
                 OR COALESCE(p.description, '') ILIKE '%' || $4 || '%'
                 OR COALESCE(p.content, '') ILIKE '%' || $4 || '%'
                 OR COALESCE(p.source_author, '') ILIKE '%' || $4 || '%'
               )
             ORDER BY
               CASE WHEN $5 = 'asc' THEN COALESCE(p.published_at, p.created_at) END ASC,
               CASE WHEN $5 = 'desc' THEN COALESCE(p.published_at, p.created_at) END DESC,
               p.created_at DESC
             LIMIT $6 OFFSET $7",
        )
        .bind(post_type)
        .bind(is_external)
        .bind(published_status)
        .bind(&search)
        .bind(sort)
        .bind(i64::from(limit))
        .bind(offset)
        .fetch_all(&state.db)
        .await
        .map_err(|e| {
            eprintln!("Failed to list admin posts: {e:?}");
            internal_server_error()
        })?;

        let ids: Vec<String> = bases.iter().map(|b| b.id.clone()).collect();
        let (covers, counts) = load_post_list_media(&state.db, &ids).await?;
        assemble_admin_post_list(bases, covers, counts)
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
    path = "/admin/posts/{id}",
    tag = "Posts",
    summary = "Get any post detail by ID including drafts (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Post UUID")),
    responses(
        (status = 200, description = "Admin post detail", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "Post not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_admin_post_detail(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Post not found"));
    }

    let mut conn = state.db.acquire().await.map_err(|e| {
        eprintln!("Failed to acquire DB connection: {e:?}");
        internal_server_error()
    })?;

    let Some(post) = fetch_admin_post_by_id_with_conn(&mut conn, &id).await? else {
        return Err(not_found("Post not found"));
    };

    Ok((StatusCode::OK, Json(json!({ "post": post }))))
}

#[utoipa::path(
    post,
    path = "/admin/posts",
    tag = "Posts",
    summary = "Create a single post with optional assets (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = PostUpsertRequest,
    responses(
        (status = 201, description = "Post created successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_post(
    State(state): State<AppState>,
    Extension(auth_user): Extension<AuthUser>,
    audit: AuditContext,
    Json(body): Json<PostUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let data = validate_post_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start create post transaction: {e:?}");
        internal_server_error()
    })?;

    let post_id = sqlx::query_scalar::<_, String>(
        "INSERT INTO posts (
            author_id, title, description, content, post_type, is_external,
            published_at, source_published_at, source_url, source_author
         )
         VALUES (
            $1::uuid, $2, $3, $4, $5, $6,
            CASE
              WHEN $5 = 'draft'::post_type THEN NULL
              ELSE COALESCE($7::timestamptz, NOW())
            END,
            $8::timestamptz, $9, $10
         )
         RETURNING id::text",
    )
    .bind(&auth_user.user_id)
    .bind(&data.title)
    .bind(&data.description)
    .bind(&data.content)
    .bind(data.post_type)
    .bind(data.is_external)
    .bind(&data.published_at)
    .bind(&data.source_published_at)
    .bind(&data.source_url)
    .bind(&data.source_author)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to create post: {e:?}");
        internal_server_error()
    })?;

    if let Some(ref assets) = data.assets {
        insert_assets_in_tx(&mut tx, &post_id, assets).await?;
    }

    let post = fetch_admin_post_by_id_with_conn(&mut tx, &post_id)
        .await?
        .ok_or_else(internal_server_error)?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "posts.create",
            target_table: "posts",
            target_id: &post_id,
            before_state: None,
            after_state: serde_json::to_value(&post).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit create post transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Created post successfully",
            "post": post,
        })),
    ))
}

#[utoipa::path(
    put,
    path = "/admin/posts/{id}",
    tag = "Posts",
    summary = "Update a single post and optionally replace its assets (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Post UUID")),
    request_body = PostUpsertRequest,
    responses(
        (status = 200, description = "Post updated successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "Post not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_post(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<PostUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Post not found"));
    }

    let data = validate_post_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update post transaction: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = fetch_admin_post_by_id_with_conn(&mut tx, &id).await? else {
        return Err(not_found("Post not found"));
    };

    sqlx::query(
        "UPDATE posts
         SET title = $2,
             description = $3,
             content = $4,
             post_type = $5,
             is_external = $6,
             published_at = CASE
               WHEN $5 = 'draft'::post_type THEN NULL
               ELSE COALESCE($7::timestamptz, published_at, NOW())
             END,
             source_published_at = $8::timestamptz,
             source_url = $9,
             source_author = $10,
             updated_at = NOW()
         WHERE id = $1::uuid",
    )
    .bind(&id)
    .bind(&data.title)
    .bind(&data.description)
    .bind(&data.content)
    .bind(data.post_type)
    .bind(data.is_external)
    .bind(&data.published_at)
    .bind(&data.source_published_at)
    .bind(&data.source_url)
    .bind(&data.source_author)
    .execute(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to update post: {e:?}");
        internal_server_error()
    })?;

    let mut removed_cloudinary_public_ids = Vec::new();
    if let Some(ref new_assets) = data.assets {
        sqlx::query("DELETE FROM post_assets WHERE post_id = $1::uuid")
            .bind(&id)
            .execute(&mut *tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to clear post assets on update: {e:?}");
                internal_server_error()
            })?;

        insert_assets_in_tx(&mut tx, &id, new_assets).await?;

        let kept_ids: HashSet<&str> = new_assets
            .iter()
            .filter_map(|asset| asset.cloudinary_public_id.as_deref())
            .collect();
        for old_asset in &before.post.assets {
            if let Some(old_pid) = old_asset.cloudinary_public_id.as_deref()
                && !kept_ids.contains(old_pid)
                && !removed_cloudinary_public_ids.iter().any(|existing| existing == old_pid)
            {
                removed_cloudinary_public_ids.push(old_pid.to_string());
            }
        }
    }

    let post = fetch_admin_post_by_id_with_conn(&mut tx, &id)
        .await?
        .ok_or_else(internal_server_error)?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "posts.update",
            target_table: "posts",
            target_id: &id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&post).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update post transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated post successfully",
            "post": post,
            "removed_cloudinary_public_ids": removed_cloudinary_public_ids,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/posts/{id}",
    tag = "Posts",
    summary = "Delete a single post and return Cloudinary public IDs of removed assets (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Post UUID")),
    responses(
        (status = 200, description = "Post deleted successfully", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "Post not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_post(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Post not found"));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start delete post transaction: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = fetch_admin_post_by_id_with_conn(&mut tx, &id).await? else {
        return Err(not_found("Post not found"));
    };

    let mut public_ids = Vec::new();
    for asset in &before.post.assets {
        if let Some(pid) = asset.cloudinary_public_id.as_deref()
            && !public_ids.iter().any(|existing| existing == pid)
        {
            public_ids.push(pid.to_string());
        }
    }

    sqlx::query("DELETE FROM posts WHERE id = $1::uuid")
        .bind(&id)
        .execute(&mut *tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to delete post: {e:?}");
            internal_server_error()
        })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "posts.delete",
            target_table: "posts",
            target_id: &id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: None,
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit delete post transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Deleted post successfully",
            "id": id,
            "deleted_cloudinary_public_ids": public_ids,
        })),
    ))
}
