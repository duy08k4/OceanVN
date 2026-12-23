use std::collections::{HashMap, HashSet};

use axum::{
    Json,
    extract::{Path, Query, State},
    http::StatusCode,
};
use serde::Serialize;
use serde_json::{Value, json};
use sqlx::{FromRow, PgConnection, PgPool, Postgres, Transaction};

use crate::{
    config::state::AppState,
    modules::{
        audit::service::{AuditContext, AuditEntry, record_audit_log_in_tx},
        species::dto::{
            CommonNameInput, CoordinateInput, ReferenceInput, SpeciesBulkCreateRequest,
            SpeciesBulkDeleteRequest, SpeciesBulkPatchRequest, SpeciesBulkUpdateRequest,
            SpeciesCreateInput, SpeciesListQuery, SpeciesMapQuery, SpeciesUpdateInput,
            ThreatenedLevelUpsertRequest, ThumbnailInput,
        },
    },
};

const MAX_SPECIES_NAME_CHARS: usize = 255;
const MAX_TAXONOMY_CHARS: usize = 100;
const MAX_COMMON_NAME_CHARS: usize = 100;
const MAX_THREATENED_SYMBOL_CHARS: usize = 5;
const MAX_THREATENED_LABEL_CHARS: usize = 200;
const MAX_LOCATION_NAME_CHARS: usize = 255;
const MAX_CLOUDINARY_ID_CHARS: usize = 255;
const MAX_BULK_ITEMS: usize = 100;
const DEFAULT_PAGE_LIMIT: u32 = 60;
const MAX_PAGE_LIMIT: u32 = 200;

#[derive(Clone, Serialize, FromRow)]
pub struct CommonNameRow {
    pub(super) id: String,
    pub(super) species_id: String,
    pub(super) name: Option<String>,
}

#[derive(Clone, Serialize, FromRow)]
pub struct CoordinateRow {
    id: String,
    species_id: String,
    latitude: Option<f64>,
    longitude: Option<f64>,
    location_name: Option<String>,
}

#[derive(Clone, Serialize, FromRow)]
pub struct ReferenceRow {
    id: String,
    species_id: String,
    path: Option<String>,
}

#[derive(Clone, Serialize, FromRow)]
pub struct ThumbnailRow {
    pub(super) id: String,
    pub(super) species_id: String,
    pub(super) description: Option<String>,
    pub(super) thumbnail: Option<String>,
    pub(super) is_primary: bool,
    pub(super) cloudinary_public_id: Option<String>,
}

#[derive(FromRow)]
struct SpeciesBaseRow {
    id: String,
    group: Option<String>,
    phylum: Option<String>,
    class: Option<String>,
    order: Option<String>,
    family: Option<String>,
    genus: Option<String>,
    species: String,
    threatened_symbol: Option<String>,
    impact: Option<String>,
    description: Option<String>,
    characteristic: Option<String>,
    habitat: Option<String>,
    vietnam_distribution: Option<String>,
    global_distribution: Option<String>,
}

#[derive(Clone, Serialize, FromRow)]
struct TaxonomyCountsResponse {
    phylum: Option<i64>,
    class: Option<i64>,
    order: Option<i64>,
    family: Option<i64>,
    genus: Option<i64>,
}

#[derive(Clone, Serialize, FromRow)]
pub struct SpeciesMapCommonNameRow {
    #[serde(skip_serializing)]
    pub(super) species_id: String,
    pub(super) name: Option<String>,
}

#[derive(Clone, Serialize, FromRow)]
pub struct SpeciesMapCoordinateRow {
    #[serde(skip_serializing)]
    pub(super) species_id: String,
    pub(super) latitude: Option<f64>,
    pub(super) longitude: Option<f64>,
}

#[derive(Clone, Serialize, FromRow)]
pub struct SpeciesMapThumbnailRow {
    pub(super) id: String,
    pub(super) species_id: String,
    pub(super) description: Option<String>,
    pub(super) thumbnail: Option<String>,
    pub(super) is_primary: bool,
}

#[derive(Clone, Serialize, FromRow)]
pub struct SpeciesMapThumbnailSlimRow {
    #[serde(skip_serializing)]
    pub(super) species_id: String,
    pub(super) thumbnail: Option<String>,
}

#[derive(FromRow)]
pub(super) struct SpeciesMapBaseRow {
    pub(super) id: String,
    pub(super) group: Option<String>,
    pub(super) family: Option<String>,
    pub(super) genus: Option<String>,
    pub(super) species: String,
    pub(super) threatened_symbol: Option<String>,
}

#[derive(Serialize)]
pub(super) struct SpeciesMapItemResponse {
    id: String,
    group: Option<String>,
    family: Option<String>,
    genus: Option<String>,
    species: String,
    threatened_symbol: Option<String>,
    common_names: Vec<SpeciesMapCommonNameRow>,
    coordinates: Vec<SpeciesMapCoordinateRow>,
    thumbnails: Vec<SpeciesMapThumbnailSlimRow>,
}

#[derive(Serialize, FromRow)]
struct SpeciesSummaryResponse {
    species_total: i64,
    coordinates_total: i64,
    mapped_species_total: i64,
}

#[derive(Serialize)]
struct SpeciesDetailResponse {
    id: String,
    group: Option<String>,
    phylum: Option<String>,
    class: Option<String>,
    order: Option<String>,
    family: Option<String>,
    genus: Option<String>,
    species: String,
    threatened_symbol: Option<String>,
    impact: Option<String>,
    description: Option<String>,
    characteristic: Option<String>,
    habitat: Option<String>,
    vietnam_distribution: Option<String>,
    global_distribution: Option<String>,
    common_names: Vec<CommonNameRow>,
    coordinates: Vec<CoordinateRow>,
    references: Vec<ReferenceRow>,
    thumbnails: Vec<ThumbnailRow>,
    #[serde(skip_serializing_if = "Option::is_none")]
    taxonomy_counts: Option<TaxonomyCountsResponse>,
}

#[derive(Serialize, FromRow)]
pub(super) struct SpeciesListBaseRow {
    pub(super) id: String,
    pub(super) group: Option<String>,
    pub(super) family: Option<String>,
    pub(super) genus: Option<String>,
    pub(super) species: String,
    pub(super) threatened_symbol: Option<String>,
}

#[derive(FromRow)]
pub(super) struct SpeciesListCountsRow {
    pub(super) species_id: String,
    pub(super) common_names: i64,
    pub(super) coordinates: i64,
    pub(super) references: i64,
    pub(super) thumbnails: i64,
}

#[derive(Serialize)]
pub(super) struct SpeciesListCounts {
    pub(super) common_names: i64,
    pub(super) coordinates: i64,
    pub(super) references: i64,
    pub(super) thumbnails: i64,
}

#[derive(Serialize)]
pub(super) struct SpeciesListItemResponse {
    pub(super) id: String,
    pub(super) group: Option<String>,
    pub(super) family: Option<String>,
    pub(super) genus: Option<String>,
    pub(super) species: String,
    pub(super) threatened_symbol: Option<String>,
    pub(super) common_names: Vec<CommonNameRow>,
    pub(super) thumbnails: Vec<SpeciesMapThumbnailRow>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub(super) counts: Option<SpeciesListCounts>,
}

pub(super) fn assemble_species_list_items(
    bases: Vec<SpeciesListBaseRow>,
    common_names: Vec<CommonNameRow>,
    thumbnails: Vec<SpeciesMapThumbnailRow>,
    include_counts: bool,
    counts: Vec<SpeciesListCountsRow>,
) -> Vec<SpeciesListItemResponse> {
    let mut names_map: HashMap<String, CommonNameRow> = HashMap::new();
    for item in common_names {
        names_map.entry(item.species_id.clone()).or_insert(item);
    }

    let mut thumbs_map: HashMap<String, SpeciesMapThumbnailRow> = HashMap::new();
    for item in thumbnails {
        if let Some(existing) = thumbs_map.get_mut(&item.species_id) {
            if !existing.is_primary && item.is_primary {
                *existing = item;
            }
        } else {
            thumbs_map.insert(item.species_id.clone(), item);
        }
    }

    let mut counts_map: HashMap<String, SpeciesListCounts> = HashMap::new();
    if include_counts {
        for row in counts {
            counts_map.insert(
                row.species_id,
                SpeciesListCounts {
                    common_names: row.common_names,
                    coordinates: row.coordinates,
                    references: row.references,
                    thumbnails: row.thumbnails,
                },
            );
        }
    }

    bases
        .into_iter()
        .map(|base| {
            let id = base.id.clone();
            let row_counts = if include_counts {
                Some(counts_map.remove(&id).unwrap_or(SpeciesListCounts {
                    common_names: 0,
                    coordinates: 0,
                    references: 0,
                    thumbnails: 0,
                }))
            } else {
                None
            };

            SpeciesListItemResponse {
                id: base.id,
                group: base.group,
                family: base.family,
                genus: base.genus,
                species: base.species,
                threatened_symbol: base.threatened_symbol,
                common_names: names_map.remove(&id).into_iter().collect(),
                thumbnails: thumbs_map.remove(&id).into_iter().collect(),
                counts: row_counts,
            }
        })
        .collect()
}

#[derive(Serialize, FromRow)]
struct ThreatenedLevelRow {
    id: String,
    level: Option<i32>,
    hex_color: Option<String>,
    threatened_code: String,
    label: Option<String>,
}

pub(super) struct ValidatedCoordinate {
    pub(super) latitude: f64,
    pub(super) longitude: f64,
    pub(super) location_name: Option<String>,
}

pub(super) struct ValidatedThumbnail {
    pub(super) thumbnail: String,
    pub(super) description: Option<String>,
    pub(super) is_primary: bool,
    pub(super) cloudinary_public_id: Option<String>,
}

pub(super) struct ValidatedSpeciesData {
    pub(super) species: String,
    pub(super) group: Option<String>,
    pub(super) phylum: Option<String>,
    pub(super) class: Option<String>,
    pub(super) order: Option<String>,
    pub(super) family: Option<String>,
    pub(super) genus: Option<String>,
    pub(super) threatened_symbol: Option<String>,
    pub(super) impact: Option<String>,
    pub(super) description: Option<String>,
    pub(super) characteristic: Option<String>,
    pub(super) habitat: Option<String>,
    pub(super) vietnam_distribution: Option<String>,
    pub(super) global_distribution: Option<String>,
    pub(super) common_names: Option<Vec<String>>,
    pub(super) coordinates: Option<Vec<ValidatedCoordinate>>,
    pub(super) references: Option<Vec<String>>,
    pub(super) thumbnails: Option<Vec<ValidatedThumbnail>>,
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

pub(super) fn validate_optional_max(
    raw: Option<String>,
    label: &str,
    max_chars: usize,
) -> Result<Option<String>, (StatusCode, Json<Value>)> {
    let normalized = normalize_optional(raw);
    if let Some(ref val) = normalized
        && val.chars().count() > max_chars
    {
        return Err(bad_request(&format!(
            "{label} must be at most {max_chars} characters"
        )));
    }
    Ok(normalized)
}

pub(super) fn validate_required_max(
    raw: String,
    label: &str,
    max_chars: usize,
) -> Result<String, (StatusCode, Json<Value>)> {
    let trimmed = raw.trim().to_string();
    if trimmed.is_empty() {
        return Err(bad_request(&format!("{label} is required")));
    }
    if trimmed.chars().count() > max_chars {
        return Err(bad_request(&format!(
            "{label} must be at most {max_chars} characters"
        )));
    }
    Ok(trimmed)
}

pub(super) fn validate_common_names(
    items: Vec<CommonNameInput>,
) -> Result<Vec<String>, (StatusCode, Json<Value>)> {
    let mut result = Vec::with_capacity(items.len());
    for item in items {
        let name = validate_required_max(item.name, "Common name", MAX_COMMON_NAME_CHARS)?;
        if !result.iter().any(|existing| existing == &name) {
            result.push(name);
        }
    }
    Ok(result)
}

pub(super) fn validate_coordinates(
    items: Vec<CoordinateInput>,
) -> Result<Vec<ValidatedCoordinate>, (StatusCode, Json<Value>)> {
    let mut result = Vec::with_capacity(items.len());
    for item in items {
        if !item.latitude.is_finite() || !(-90.0..=90.0).contains(&item.latitude) {
            return Err(bad_request("Latitude must be between -90 and 90"));
        }
        if !item.longitude.is_finite() || !(-180.0..=180.0).contains(&item.longitude) {
            return Err(bad_request("Longitude must be between -180 and 180"));
        }
        let location_name =
            validate_optional_max(item.location_name, "Location name", MAX_LOCATION_NAME_CHARS)?;
        result.push(ValidatedCoordinate {
            latitude: item.latitude,
            longitude: item.longitude,
            location_name,
        });
    }
    Ok(result)
}

pub(super) fn validate_references(
    items: Vec<ReferenceInput>,
) -> Result<Vec<String>, (StatusCode, Json<Value>)> {
    let mut result = Vec::with_capacity(items.len());
    for item in items {
        let path = item.path.trim().to_string();
        if path.is_empty() {
            return Err(bad_request("Reference path is required"));
        }
        if !result.iter().any(|existing| existing == &path) {
            result.push(path);
        }
    }
    Ok(result)
}

pub(super) fn validate_thumbnails(
    items: Vec<ThumbnailInput>,
) -> Result<Vec<ValidatedThumbnail>, (StatusCode, Json<Value>)> {
    let mut result = Vec::with_capacity(items.len());
    let mut has_primary = false;

    for item in items {
        let thumbnail = item.thumbnail.trim().to_string();
        if thumbnail.is_empty() {
            return Err(bad_request("Thumbnail URL is required"));
        }
        let description = normalize_optional(item.description);
        let cloudinary_public_id = validate_optional_max(
            item.cloudinary_public_id,
            "Cloudinary public_id",
            MAX_CLOUDINARY_ID_CHARS,
        )?;

        let is_primary = if item.is_primary && !has_primary {
            has_primary = true;
            true
        } else {
            false
        };

        result.push(ValidatedThumbnail {
            thumbnail,
            description,
            is_primary,
            cloudinary_public_id,
        });
    }

    if !has_primary && let Some(first) = result.first_mut() {
        first.is_primary = true;
    }

    Ok(result)
}

fn validate_species_fields(
    species: String,
    group: Option<String>,
    phylum: Option<String>,
    class: Option<String>,
    order: Option<String>,
    family: Option<String>,
    genus: Option<String>,
    threatened_symbol: Option<String>,
    impact: Option<String>,
    description: Option<String>,
    characteristic: Option<String>,
    habitat: Option<String>,
    vietnam_distribution: Option<String>,
    global_distribution: Option<String>,
    common_names: Option<Vec<CommonNameInput>>,
    coordinates: Option<Vec<CoordinateInput>>,
    references: Option<Vec<ReferenceInput>>,
    thumbnails: Option<Vec<ThumbnailInput>>,
) -> Result<ValidatedSpeciesData, (StatusCode, Json<Value>)> {
    let species = validate_required_max(species, "Species scientific name", MAX_SPECIES_NAME_CHARS)?;
    let group = validate_optional_max(group, "Group", MAX_TAXONOMY_CHARS)?;
    let phylum = validate_optional_max(phylum, "Phylum", MAX_TAXONOMY_CHARS)?;
    let class = validate_optional_max(class, "Class", MAX_TAXONOMY_CHARS)?;
    let order = validate_optional_max(order, "Order", MAX_TAXONOMY_CHARS)?;
    let family = validate_optional_max(family, "Family", MAX_TAXONOMY_CHARS)?;
    let genus = validate_optional_max(genus, "Genus", MAX_TAXONOMY_CHARS)?;
    let threatened_symbol = validate_optional_max(
        threatened_symbol,
        "Threatened symbol",
        MAX_THREATENED_SYMBOL_CHARS,
    )?
    .map(|s| s.to_uppercase());

    let common_names = common_names.map(validate_common_names).transpose()?;
    let coordinates = coordinates.map(validate_coordinates).transpose()?;
    let references = references.map(validate_references).transpose()?;
    let thumbnails = thumbnails.map(validate_thumbnails).transpose()?;

    Ok(ValidatedSpeciesData {
        species,
        group,
        phylum,
        class,
        order,
        family,
        genus,
        threatened_symbol,
        impact: normalize_optional(impact),
        description: normalize_optional(description),
        characteristic: normalize_optional(characteristic),
        habitat: normalize_optional(habitat),
        vietnam_distribution: normalize_optional(vietnam_distribution),
        global_distribution: normalize_optional(global_distribution),
        common_names,
        coordinates,
        references,
        thumbnails,
    })
}

pub(super) fn validate_create_input(
    input: SpeciesCreateInput,
) -> Result<ValidatedSpeciesData, (StatusCode, Json<Value>)> {
    validate_species_fields(
        input.species,
        input.group,
        input.phylum,
        input.class,
        input.order,
        input.family,
        input.genus,
        input.threatened_symbol,
        input.impact,
        input.description,
        input.characteristic,
        input.habitat,
        input.vietnam_distribution,
        input.global_distribution,
        Some(input.common_names),
        Some(input.coordinates),
        Some(input.references),
        Some(input.thumbnails),
    )
}

pub(super) fn validate_update_input(
    input: SpeciesUpdateInput,
) -> Result<ValidatedSpeciesData, (StatusCode, Json<Value>)> {
    validate_species_fields(
        input.species,
        input.group,
        input.phylum,
        input.class,
        input.order,
        input.family,
        input.genus,
        input.threatened_symbol,
        input.impact,
        input.description,
        input.characteristic,
        input.habitat,
        input.vietnam_distribution,
        input.global_distribution,
        input.common_names,
        input.coordinates,
        input.references,
        input.thumbnails,
    )
}

fn is_pg_code(err: &sqlx::Error, code: &str) -> bool {
    err.as_database_error()
        .and_then(|db_err| db_err.code())
        .as_deref()
        == Some(code)
}

fn conflict(message: &str) -> (StatusCode, Json<Value>) {
    (StatusCode::CONFLICT, Json(json!({ "message": message })))
}

fn map_species_write_error(err: sqlx::Error, context: &str) -> (StatusCode, Json<Value>) {
    if is_pg_code(&err, "23503") {
        return bad_request("Invalid threatened_symbol: code does not exist");
    }
    eprintln!("{context}: {err:?}");
    internal_server_error()
}

pub(super) struct ValidatedThreatenedLevel {
    pub(super) level: i32,
    pub(super) hex_color: String,
    pub(super) threatened_code: String,
    pub(super) label: String,
}

fn normalize_hex_color(raw: &str) -> Result<String, (StatusCode, Json<Value>)> {
    let trimmed = raw.trim();
    let Some(hex_body) = trimmed.strip_prefix('#') else {
        return Err(bad_request(
            "Hex color must start with # and contain 6 hexadecimal digits (e.g. #FC7F3F)",
        ));
    };

    if hex_body.len() == 3 && hex_body.bytes().all(|b| b.is_ascii_hexdigit()) {
        let mut expanded = String::with_capacity(7);
        expanded.push('#');
        for ch in hex_body.chars() {
            let up = ch.to_ascii_uppercase();
            expanded.push(up);
            expanded.push(up);
        }
        return Ok(expanded);
    }

    if hex_body.len() == 6 && hex_body.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Ok(format!("#{}", hex_body.to_ascii_uppercase()));
    }

    Err(bad_request(
        "Hex color must start with # and contain 6 hexadecimal digits (e.g. #FC7F3F)",
    ))
}

pub(super) fn validate_threatened_level_input(
    input: ThreatenedLevelUpsertRequest,
) -> Result<ValidatedThreatenedLevel, (StatusCode, Json<Value>)> {
    if !(0..=100).contains(&input.level) {
        return Err(bad_request("Threatened level order must be between 0 and 100"));
    }

    let code = validate_required_max(
        input.threatened_code,
        "Threatened code",
        MAX_THREATENED_SYMBOL_CHARS,
    )?
    .to_ascii_uppercase();
    if !code
        .bytes()
        .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_'))
    {
        return Err(bad_request(
            "Threatened code may only contain ASCII letters, digits, '-' or '_'",
        ));
    }

    let hex_color = normalize_hex_color(&input.hex_color)?;
    let label =
        validate_required_max(input.label, "Threatened level label", MAX_THREATENED_LABEL_CHARS)?;

    Ok(ValidatedThreatenedLevel {
        level: input.level,
        hex_color,
        threatened_code: code,
        label,
    })
}

async fn insert_children(
    tx: &mut Transaction<'_, Postgres>,
    species_id: &str,
    data: &ValidatedSpeciesData,
) -> Result<(Vec<CommonNameRow>, Vec<CoordinateRow>, Vec<ReferenceRow>, Vec<ThumbnailRow>), (StatusCode, Json<Value>)> {
    let mut common_names = Vec::new();
    if let Some(names) = &data.common_names {
        for name in names {
            let row = sqlx::query_as::<_, CommonNameRow>(
                "INSERT INTO common_names (species_id, name)
                 VALUES ($1::uuid, $2)
                 RETURNING id::text, species_id::text, name",
            )
            .bind(species_id)
            .bind(name)
            .fetch_one(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to insert common name: {e:?}");
                internal_server_error()
            })?;
            common_names.push(row);
        }
    }

    let mut coordinates = Vec::new();
    if let Some(coords) = &data.coordinates {
        for coord in coords {
            let row = sqlx::query_as::<_, CoordinateRow>(
                "INSERT INTO species_coordinates (species_id, latitude, longitude, location_name)
                 VALUES ($1::uuid, $2::float8::decimal, $3::float8::decimal, $4)
                 RETURNING id::text, species_id::text, latitude::float8 AS latitude,
                           longitude::float8 AS longitude, location_name",
            )
            .bind(species_id)
            .bind(coord.latitude)
            .bind(coord.longitude)
            .bind(&coord.location_name)
            .fetch_one(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to insert coordinate: {e:?}");
                internal_server_error()
            })?;
            coordinates.push(row);
        }
    }

    let mut references = Vec::new();
    if let Some(refs) = &data.references {
        for path in refs {
            let row = sqlx::query_as::<_, ReferenceRow>(
                "INSERT INTO \"references\" (species_id, path)
                 VALUES ($1::uuid, $2)
                 RETURNING id::text, species_id::text, path",
            )
            .bind(species_id)
            .bind(path)
            .fetch_one(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to insert reference: {e:?}");
                internal_server_error()
            })?;
            references.push(row);
        }
    }

    let mut thumbnails = Vec::new();
    if let Some(thumbs) = &data.thumbnails {
        for thumb in thumbs {
            let row = sqlx::query_as::<_, ThumbnailRow>(
                "INSERT INTO species_thumbnails
                     (species_id, description, thumbnail, is_primary, cloudinary_public_id)
                 VALUES ($1::uuid, $2, $3, $4, $5)
                 RETURNING id::text, species_id::text, description, thumbnail,
                           is_primary, cloudinary_public_id",
            )
            .bind(species_id)
            .bind(&thumb.description)
            .bind(&thumb.thumbnail)
            .bind(thumb.is_primary)
            .bind(&thumb.cloudinary_public_id)
            .fetch_one(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to insert thumbnail: {e:?}");
                internal_server_error()
            })?;
            thumbnails.push(row);
        }
    }

    Ok((common_names, coordinates, references, thumbnails))
}

async fn insert_species_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    data: ValidatedSpeciesData,
) -> Result<SpeciesDetailResponse, (StatusCode, Json<Value>)> {
    let base = sqlx::query_as::<_, SpeciesBaseRow>(
        "INSERT INTO species (
             \"group\", phylum, class, \"order\", family, genus, species,
             threatened_symbol, impact, description, characteristic,
             habitat, vietnam_distribution, global_distribution
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         RETURNING id::text, \"group\", phylum, class, \"order\", family, genus, species,
                   threatened_symbol, impact, description, characteristic,
                   habitat, vietnam_distribution, global_distribution",
    )
    .bind(&data.group)
    .bind(&data.phylum)
    .bind(&data.class)
    .bind(&data.order)
    .bind(&data.family)
    .bind(&data.genus)
    .bind(&data.species)
    .bind(&data.threatened_symbol)
    .bind(&data.impact)
    .bind(&data.description)
    .bind(&data.characteristic)
    .bind(&data.habitat)
    .bind(&data.vietnam_distribution)
    .bind(&data.global_distribution)
    .fetch_one(&mut **tx)
    .await
    .map_err(|e| map_species_write_error(e, "Failed to insert species"))?;

    let (common_names, coordinates, references, thumbnails) =
        insert_children(tx, &base.id, &data).await?;

    Ok(SpeciesDetailResponse {
        id: base.id,
        group: base.group,
        phylum: base.phylum,
        class: base.class,
        order: base.order,
        family: base.family,
        genus: base.genus,
        species: base.species,
        threatened_symbol: base.threatened_symbol,
        impact: base.impact,
        description: base.description,
        characteristic: base.characteristic,
        habitat: base.habitat,
        vietnam_distribution: base.vietnam_distribution,
        global_distribution: base.global_distribution,
        common_names,
        coordinates,
        references,
        thumbnails,
        taxonomy_counts: None,
    })
}

async fn fetch_species_by_id_with_conn(
    conn: &mut PgConnection,
    id: &str,
) -> Result<Option<SpeciesDetailResponse>, (StatusCode, Json<Value>)> {
    let base = sqlx::query_as::<_, SpeciesBaseRow>(
        "SELECT id::text, \"group\", phylum, class, \"order\", family, genus, species,
                threatened_symbol, impact, description, characteristic,
                habitat, vietnam_distribution, global_distribution
         FROM species
         WHERE id = $1::uuid
         LIMIT 1",
    )
    .bind(id)
    .fetch_optional(&mut *conn)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Species not found");
        }
        eprintln!("Failed to query species detail: {e:?}");
        internal_server_error()
    })?;

    let Some(base) = base else {
        return Ok(None);
    };

    let mut hydrated = hydrate_species_with_conn(conn, vec![base]).await?;
    Ok(Some(hydrated.remove(0)))
}

async fn update_species_in_tx(
    tx: &mut Transaction<'_, Postgres>,
    id: &str,
    data: ValidatedSpeciesData,
) -> Result<(SpeciesDetailResponse, SpeciesDetailResponse), (StatusCode, Json<Value>)> {
    let Some(before) = fetch_species_by_id_with_conn(&mut *tx, id).await? else {
        return Err(not_found("Species not found"));
    };

    let base = sqlx::query_as::<_, SpeciesBaseRow>(
        "UPDATE species
         SET \"group\" = $2,
             phylum = $3,
             class = $4,
             \"order\" = $5,
             family = $6,
             genus = $7,
             species = $8,
             threatened_symbol = $9,
             impact = $10,
             description = $11,
             characteristic = $12,
             habitat = $13,
             vietnam_distribution = $14,
             global_distribution = $15,
             updated_at = NOW()
         WHERE id = $1::uuid
         RETURNING id::text, \"group\", phylum, class, \"order\", family, genus, species,
                   threatened_symbol, impact, description, characteristic,
                   habitat, vietnam_distribution, global_distribution",
    )
    .bind(id)
    .bind(&data.group)
    .bind(&data.phylum)
    .bind(&data.class)
    .bind(&data.order)
    .bind(&data.family)
    .bind(&data.genus)
    .bind(&data.species)
    .bind(&data.threatened_symbol)
    .bind(&data.impact)
    .bind(&data.description)
    .bind(&data.characteristic)
    .bind(&data.habitat)
    .bind(&data.vietnam_distribution)
    .bind(&data.global_distribution)
    .fetch_optional(&mut **tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Species not found");
        }
        map_species_write_error(e, "Failed to update species")
    })?;

    let Some(base) = base else {
        return Err(not_found("Species not found"));
    };

    if data.common_names.is_some() {
        sqlx::query("DELETE FROM common_names WHERE species_id = $1::uuid")
            .bind(&base.id)
            .execute(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to clear common_names on update: {e:?}");
                internal_server_error()
            })?;
    }
    if data.coordinates.is_some() {
        sqlx::query("DELETE FROM species_coordinates WHERE species_id = $1::uuid")
            .bind(&base.id)
            .execute(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to clear species_coordinates on update: {e:?}");
                internal_server_error()
            })?;
    }
    if data.references.is_some() {
        sqlx::query("DELETE FROM \"references\" WHERE species_id = $1::uuid")
            .bind(&base.id)
            .execute(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to clear references on update: {e:?}");
                internal_server_error()
            })?;
    }
    if data.thumbnails.is_some() {
        sqlx::query("DELETE FROM species_thumbnails WHERE species_id = $1::uuid")
            .bind(&base.id)
            .execute(&mut **tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to clear species_thumbnails on update: {e:?}");
                internal_server_error()
            })?;
    }

    insert_children(tx, &base.id, &data).await?;

    let mut hydrated = hydrate_species_with_conn(&mut *tx, vec![base]).await?;
    Ok((before, hydrated.remove(0)))
}

async fn hydrate_species_with_conn(
    conn: &mut PgConnection,
    bases: Vec<SpeciesBaseRow>,
) -> Result<Vec<SpeciesDetailResponse>, (StatusCode, Json<Value>)> {
    if bases.is_empty() {
        return Ok(Vec::new());
    }

    let ids: Vec<String> = bases.iter().map(|b| b.id.clone()).collect();

    let common_names = sqlx::query_as::<_, CommonNameRow>(
        "SELECT id::text, species_id::text, name
         FROM common_names
         WHERE species_id = ANY($1::text[]::uuid[])
         ORDER BY created_at ASC",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load common_names: {e:?}");
        internal_server_error()
    })?;

    let coordinates = sqlx::query_as::<_, CoordinateRow>(
        "SELECT id::text, species_id::text, latitude::float8 AS latitude,
                longitude::float8 AS longitude, location_name
         FROM species_coordinates
         WHERE species_id = ANY($1::text[]::uuid[])
         ORDER BY created_at ASC",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load coordinates: {e:?}");
        internal_server_error()
    })?;

    let references = sqlx::query_as::<_, ReferenceRow>(
        "SELECT id::text, species_id::text, path
         FROM \"references\"
         WHERE species_id = ANY($1::text[]::uuid[])
         ORDER BY created_at ASC",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load references: {e:?}");
        internal_server_error()
    })?;

    let thumbnails = sqlx::query_as::<_, ThumbnailRow>(
        "SELECT id::text, species_id::text, description, thumbnail,
                is_primary, cloudinary_public_id
         FROM species_thumbnails
         WHERE species_id = ANY($1::text[]::uuid[])
         ORDER BY is_primary DESC, created_at ASC",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load thumbnails: {e:?}");
        internal_server_error()
    })?;

    Ok(assemble_species(bases, common_names, coordinates, references, thumbnails))
}

async fn hydrate_species_from_pool(
    db: &PgPool,
    bases: Vec<SpeciesBaseRow>,
) -> Result<Vec<SpeciesDetailResponse>, (StatusCode, Json<Value>)> {
    if bases.is_empty() {
        return Ok(Vec::new());
    }
    let mut conn = db.acquire().await.map_err(|e| {
        eprintln!("Failed to acquire DB connection: {e:?}");
        internal_server_error()
    })?;
    hydrate_species_with_conn(&mut conn, bases).await
}

fn assemble_species(
    bases: Vec<SpeciesBaseRow>,
    common_names: Vec<CommonNameRow>,
    coordinates: Vec<CoordinateRow>,
    references: Vec<ReferenceRow>,
    thumbnails: Vec<ThumbnailRow>,
) -> Vec<SpeciesDetailResponse> {
    let mut names_map: HashMap<String, Vec<CommonNameRow>> = HashMap::new();
    for item in common_names {
        names_map.entry(item.species_id.clone()).or_default().push(item);
    }

    let mut coords_map: HashMap<String, Vec<CoordinateRow>> = HashMap::new();
    for item in coordinates {
        coords_map.entry(item.species_id.clone()).or_default().push(item);
    }

    let mut refs_map: HashMap<String, Vec<ReferenceRow>> = HashMap::new();
    for item in references {
        refs_map.entry(item.species_id.clone()).or_default().push(item);
    }

    let mut thumbs_map: HashMap<String, Vec<ThumbnailRow>> = HashMap::new();
    for item in thumbnails {
        thumbs_map.entry(item.species_id.clone()).or_default().push(item);
    }

    bases
        .into_iter()
        .map(|base| {
            let id = base.id.clone();
            SpeciesDetailResponse {
                id: base.id,
                group: base.group,
                phylum: base.phylum,
                class: base.class,
                order: base.order,
                family: base.family,
                genus: base.genus,
                species: base.species,
                threatened_symbol: base.threatened_symbol,
                impact: base.impact,
                description: base.description,
                characteristic: base.characteristic,
                habitat: base.habitat,
                vietnam_distribution: base.vietnam_distribution,
                global_distribution: base.global_distribution,
                common_names: names_map.remove(&id).unwrap_or_default(),
                coordinates: coords_map.remove(&id).unwrap_or_default(),
                references: refs_map.remove(&id).unwrap_or_default(),
                thumbnails: thumbs_map.remove(&id).unwrap_or_default(),
                taxonomy_counts: None,
            }
        })
        .collect()
}

pub(super) fn assemble_species_map_items(
    bases: Vec<SpeciesMapBaseRow>,
    common_names: Vec<SpeciesMapCommonNameRow>,
    coordinates: Vec<SpeciesMapCoordinateRow>,
    thumbnails: Vec<SpeciesMapThumbnailSlimRow>,
) -> Vec<SpeciesMapItemResponse> {
    let mut names_map: HashMap<String, Vec<SpeciesMapCommonNameRow>> = HashMap::new();
    for item in common_names {
        names_map.entry(item.species_id.clone()).or_default().push(item);
    }

    let mut coords_map: HashMap<String, Vec<SpeciesMapCoordinateRow>> = HashMap::new();
    for item in coordinates {
        coords_map.entry(item.species_id.clone()).or_default().push(item);
    }

    let mut thumbs_map: HashMap<String, Vec<SpeciesMapThumbnailSlimRow>> = HashMap::new();
    for item in thumbnails {
        thumbs_map.entry(item.species_id.clone()).or_default().push(item);
    }

    bases
        .into_iter()
        .map(|base| {
            let id = base.id.clone();
            SpeciesMapItemResponse {
                id: base.id,
                group: base.group,
                family: base.family,
                genus: base.genus,
                species: base.species,
                threatened_symbol: base.threatened_symbol,
                common_names: names_map.remove(&id).unwrap_or_default(),
                coordinates: coords_map.remove(&id).unwrap_or_default(),
                thumbnails: thumbs_map.remove(&id).unwrap_or_default(),
            }
        })
        .collect()
}

macro_rules! species_list_where_sql {
    () => {
        "WHERE ($1::text IS NULL OR s.\"group\" = $1)
           AND ($2::text IS NULL OR s.threatened_symbol = $2)
           AND ($3::text IS NULL OR LOWER(btrim(COALESCE(s.phylum, ''))) = LOWER($3))
           AND ($4::text IS NULL OR LOWER(btrim(COALESCE(s.class, ''))) = LOWER($4))
           AND ($5::text IS NULL OR LOWER(btrim(COALESCE(s.\"order\", ''))) = LOWER($5))
           AND ($6::text IS NULL OR LOWER(btrim(COALESCE(s.family, ''))) = LOWER($6))
           AND ($7::text IS NULL OR LOWER(btrim(COALESCE(s.genus, ''))) = LOWER($7))
           AND (
             $8::text IS NULL
             OR s.species ILIKE '%' || $8 || '%'
             OR COALESCE(s.genus, '') ILIKE '%' || $8 || '%'
             OR COALESCE(s.family, '') ILIKE '%' || $8 || '%'
             OR COALESCE(s.\"order\", '') ILIKE '%' || $8 || '%'
             OR COALESCE(s.class, '') ILIKE '%' || $8 || '%'
             OR COALESCE(s.phylum, '') ILIKE '%' || $8 || '%'
             OR COALESCE(s.\"group\", '') ILIKE '%' || $8 || '%'
             OR EXISTS (
               SELECT 1 FROM common_names cn
               WHERE cn.species_id = s.id AND cn.name ILIKE '%' || $8 || '%'
             )
           )"
    };
}

async fn fetch_taxonomy_counts(
    db: &PgPool,
    species: &SpeciesDetailResponse,
) -> Result<TaxonomyCountsResponse, (StatusCode, Json<Value>)> {
    let phylum = normalize_optional(species.phylum.clone());
    let class = normalize_optional(species.class.clone());
    let order = normalize_optional(species.order.clone());
    let family = normalize_optional(species.family.clone());
    let genus = normalize_optional(species.genus.clone());

    if phylum.is_none()
        && class.is_none()
        && order.is_none()
        && family.is_none()
        && genus.is_none()
    {
        return Ok(TaxonomyCountsResponse {
            phylum: None,
            class: None,
            order: None,
            family: None,
            genus: None,
        });
    }

    sqlx::query_as::<_, TaxonomyCountsResponse>(
        "SELECT
           CASE WHEN $1::text IS NULL THEN NULL::bigint
                ELSE COUNT(*) FILTER (WHERE LOWER(btrim(COALESCE(phylum, ''))) = LOWER($1))
           END AS phylum,
           CASE WHEN $2::text IS NULL THEN NULL::bigint
                ELSE COUNT(*) FILTER (WHERE LOWER(btrim(COALESCE(class, ''))) = LOWER($2))
           END AS class,
           CASE WHEN $3::text IS NULL THEN NULL::bigint
                ELSE COUNT(*) FILTER (WHERE LOWER(btrim(COALESCE(\"order\", ''))) = LOWER($3))
           END AS \"order\",
           CASE WHEN $4::text IS NULL THEN NULL::bigint
                ELSE COUNT(*) FILTER (WHERE LOWER(btrim(COALESCE(family, ''))) = LOWER($4))
           END AS family,
           CASE WHEN $5::text IS NULL THEN NULL::bigint
                ELSE COUNT(*) FILTER (WHERE LOWER(btrim(COALESCE(genus, ''))) = LOWER($5))
           END AS genus
         FROM species",
    )
    .bind(&phylum)
    .bind(&class)
    .bind(&order)
    .bind(&family)
    .bind(&genus)
    .fetch_one(db)
    .await
    .map_err(|e| {
        eprintln!("Failed to compute species taxonomy counts: {e:?}");
        internal_server_error()
    })
}

// ==================== Public Read Endpoints ====================

#[utoipa::path(
    get,
    path = "/species",
    tag = "Species",
    summary = "List species with pagination, search, and filters",
    params(SpeciesListQuery),
    responses(
        (status = 200, description = "Paginated species list", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_species(
    State(state): State<AppState>,
    Query(query): Query<SpeciesListQuery>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let page = query.page.unwrap_or(1).max(1);
    let limit = query
        .limit
        .unwrap_or(DEFAULT_PAGE_LIMIT)
        .clamp(1, MAX_PAGE_LIMIT);
    let offset = i64::from(page - 1) * i64::from(limit);
    let is_admin = query
        .view
        .as_deref()
        .is_some_and(|v| v.trim().eq_ignore_ascii_case("admin"));

    let group = normalize_optional(query.group).filter(|g| !g.eq_ignore_ascii_case("all"));
    let threatened = normalize_optional(query.threatened_symbol)
        .filter(|t| !t.eq_ignore_ascii_case("all"))
        .map(|t| t.to_uppercase());
    let phylum = normalize_optional(query.phylum);
    let class = normalize_optional(query.class);
    let order = normalize_optional(query.order);
    let family = normalize_optional(query.family);
    let genus = normalize_optional(query.genus);
    let search = normalize_optional(query.search);

    let total: i64 = sqlx::query_scalar(concat!(
        "SELECT COUNT(*) FROM species s ",
        species_list_where_sql!()
    ))
    .bind(&group)
    .bind(&threatened)
    .bind(&phylum)
    .bind(&class)
    .bind(&order)
    .bind(&family)
    .bind(&genus)
    .bind(&search)
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to count species: {e:?}");
        internal_server_error()
    })?;

    let bases = sqlx::query_as::<_, SpeciesListBaseRow>(concat!(
        "SELECT s.id::text, s.\"group\", s.family, s.genus, s.species, s.threatened_symbol
         FROM species s ",
        species_list_where_sql!(),
        " ORDER BY s.created_at DESC, s.species ASC
          LIMIT $9 OFFSET $10"
    ))
    .bind(&group)
    .bind(&threatened)
    .bind(&phylum)
    .bind(&class)
    .bind(&order)
    .bind(&family)
    .bind(&genus)
    .bind(&search)
    .bind(i64::from(limit))
    .bind(offset)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to list species: {e:?}");
        internal_server_error()
    })?;

    let items = if bases.is_empty() {
        Vec::new()
    } else {
        let ids: Vec<String> = bases.iter().map(|b| b.id.clone()).collect();
        let mut conn = state.db.acquire().await.map_err(|e| {
            eprintln!("Failed to acquire DB connection for list_species: {e:?}");
            internal_server_error()
        })?;

        let common_names = sqlx::query_as::<_, CommonNameRow>(
            "SELECT DISTINCT ON (species_id)
                    id::text, species_id::text, name
             FROM common_names
             WHERE species_id = ANY($1::text[]::uuid[])
             ORDER BY species_id, created_at ASC, id ASC",
        )
        .bind(&ids)
        .fetch_all(&mut *conn)
        .await
        .map_err(|e| {
            eprintln!("Failed to load species list common_names: {e:?}");
            internal_server_error()
        })?;

        let thumbnails = sqlx::query_as::<_, SpeciesMapThumbnailRow>(
            "SELECT DISTINCT ON (species_id)
                    id::text, species_id::text, description, thumbnail, is_primary
             FROM species_thumbnails
             WHERE species_id = ANY($1::text[]::uuid[])
             ORDER BY species_id, is_primary DESC, created_at ASC, id ASC",
        )
        .bind(&ids)
        .fetch_all(&mut *conn)
        .await
        .map_err(|e| {
            eprintln!("Failed to load species list thumbnails: {e:?}");
            internal_server_error()
        })?;

        let counts = if is_admin {
            sqlx::query_as::<_, SpeciesListCountsRow>(
                "SELECT
                    ids.id::text AS species_id,
                    COALESCE(cn.cnt, 0)::bigint AS common_names,
                    COALESCE(sc.cnt, 0)::bigint AS coordinates,
                    COALESCE(rf.cnt, 0)::bigint AS references,
                    COALESCE(st.cnt, 0)::bigint AS thumbnails
                 FROM UNNEST($1::text[]::uuid[]) AS ids(id)
                 LEFT JOIN (
                    SELECT species_id, COUNT(*)::bigint AS cnt
                    FROM common_names
                    WHERE species_id = ANY($1::text[]::uuid[])
                    GROUP BY species_id
                 ) cn ON cn.species_id = ids.id
                 LEFT JOIN (
                    SELECT species_id, COUNT(*)::bigint AS cnt
                    FROM species_coordinates
                    WHERE species_id = ANY($1::text[]::uuid[])
                    GROUP BY species_id
                 ) sc ON sc.species_id = ids.id
                 LEFT JOIN (
                    SELECT species_id, COUNT(*)::bigint AS cnt
                    FROM \"references\"
                    WHERE species_id = ANY($1::text[]::uuid[])
                    GROUP BY species_id
                 ) rf ON rf.species_id = ids.id
                 LEFT JOIN (
                    SELECT species_id, COUNT(*)::bigint AS cnt
                    FROM species_thumbnails
                    WHERE species_id = ANY($1::text[]::uuid[])
                    GROUP BY species_id
                 ) st ON st.species_id = ids.id",
            )
            .bind(&ids)
            .fetch_all(&mut *conn)
            .await
            .map_err(|e| {
                eprintln!("Failed to load species list counts: {e:?}");
                internal_server_error()
            })?
        } else {
            Vec::new()
        };

        assemble_species_list_items(bases, common_names, thumbnails, is_admin, counts)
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
    patch,
    path = "/admin/species/bulk",
    tag = "Species",
    summary = "Patch core metadata (species, group, threatened_symbol) for multiple species (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = SpeciesBulkPatchRequest,
    responses(
        (status = 200, description = "Species patched successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "One or more species IDs were not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn bulk_patch_species(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<SpeciesBulkPatchRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    if body.items.is_empty() {
        return Err(bad_request("Provide at least one species to update"));
    }
    if body.items.len() > MAX_BULK_ITEMS {
        return Err(bad_request(
            "Batch size must be at most 100 species per request",
        ));
    }

    struct ValidatedPatchItem {
        id: String,
        species: String,
        group: Option<String>,
        threatened_symbol: Option<String>,
    }

    let mut validated = Vec::with_capacity(body.items.len());
    for (idx, item) in body.items.into_iter().enumerate() {
        let id = item.id.trim().to_string();
        if id.is_empty() {
            return Err(not_found(&format!("Item #{}: species not found", idx + 1)));
        }

        let map_err = |(status, Json(val)): (StatusCode, Json<Value>)| {
            let msg = val["message"].as_str().unwrap_or("Invalid input");
            (status, Json(json!({ "message": format!("Item #{}: {msg}", idx + 1) })))
        };

        let species =
            validate_required_max(item.species, "Species scientific name", MAX_SPECIES_NAME_CHARS)
                .map_err(map_err)?;
        let group =
            validate_optional_max(item.group, "Group", MAX_TAXONOMY_CHARS).map_err(map_err)?;
        let threatened_symbol = validate_optional_max(
            item.threatened_symbol,
            "Threatened symbol",
            MAX_THREATENED_SYMBOL_CHARS,
        )
        .map_err(map_err)?
        .map(|s| s.to_uppercase());

        validated.push(ValidatedPatchItem {
            id,
            species,
            group,
            threatened_symbol,
        });
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start bulk patch transaction: {e:?}");
        internal_server_error()
    })?;

    let mut updated_items = Vec::with_capacity(validated.len());
    for (idx, item) in validated.into_iter().enumerate() {
        let before = sqlx::query_as::<_, SpeciesListBaseRow>(
            "SELECT id::text, \"group\", family, genus, species, threatened_symbol
             FROM species
             WHERE id = $1::uuid
             FOR UPDATE",
        )
        .bind(&item.id)
        .fetch_optional(&mut *tx)
        .await
        .map_err(|e| {
            if is_pg_code(&e, "22P02") {
                return not_found(&format!("Item #{}: species not found", idx + 1));
            }
            eprintln!("Failed to lock species for bulk patch: {e:?}");
            internal_server_error()
        })?;

        let Some(before) = before else {
            return Err(not_found(&format!("Item #{}: species not found", idx + 1)));
        };

        let updated = sqlx::query_as::<_, SpeciesListBaseRow>(
            "UPDATE species
             SET species = $2,
                 \"group\" = $3,
                 threatened_symbol = $4,
                 updated_at = NOW()
             WHERE id = $1::uuid
             RETURNING id::text, \"group\", family, genus, species, threatened_symbol",
        )
        .bind(&item.id)
        .bind(&item.species)
        .bind(&item.group)
        .bind(&item.threatened_symbol)
        .fetch_one(&mut *tx)
        .await
        .map_err(|e| {
            map_species_write_error(e, &format!("Failed to patch species #{}", idx + 1))
        })?;

        record_audit_log_in_tx(
            &mut tx,
            &audit,
            AuditEntry {
                action: "species.bulk_patch",
                target_table: "species",
                target_id: &updated.id,
                before_state: serde_json::to_value(&before).ok(),
                after_state: serde_json::to_value(&updated).ok(),
            },
        )
        .await?;

        updated_items.push(updated);
    }

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit bulk patch transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": format!("Updated {} species successfully", updated_items.len()),
            "count": updated_items.len(),
            "items": updated_items,
        })),
    ))
}

#[utoipa::path(
    get,
    path = "/species/summary",
    tag = "Species",
    summary = "Lightweight counts of species and distribution coordinates",
    responses(
        (status = 200, description = "Species and coordinate totals", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_species_summary(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let summary = sqlx::query_as::<_, SpeciesSummaryResponse>(
        "SELECT
            (SELECT COUNT(*)::bigint FROM species) AS species_total,
            (SELECT COUNT(*)::bigint FROM species_coordinates) AS coordinates_total,
            (SELECT COUNT(DISTINCT species_id)::bigint FROM species_coordinates) AS mapped_species_total",
    )
    .fetch_one(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query species summary: {e:?}");
        internal_server_error()
    })?;

    Ok((StatusCode::OK, Json(json!(summary))))
}

#[utoipa::path(
    get,
    path = "/species/map",
    tag = "Species",
    summary = "List slim species records with distribution coordinates for map view",
    params(SpeciesMapQuery),
    responses(
        (status = 200, description = "Slim species list with coordinates", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_species_for_map(
    State(state): State<AppState>,
    Query(query): Query<SpeciesMapQuery>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let group = normalize_optional(query.group).filter(|g| !g.eq_ignore_ascii_case("all"));
    let threatened = normalize_optional(query.threatened_symbol)
        .filter(|t| !t.eq_ignore_ascii_case("all"))
        .map(|t| t.to_uppercase());
    let search = normalize_optional(query.search);

    let bases = sqlx::query_as::<_, SpeciesMapBaseRow>(
        "SELECT s.id::text, s.\"group\", s.family, s.genus, s.species,
                s.threatened_symbol
         FROM species s
         WHERE EXISTS (SELECT 1 FROM species_coordinates sc WHERE sc.species_id = s.id)
           AND ($1::text IS NULL OR s.\"group\" = $1)
           AND ($2::text IS NULL OR s.threatened_symbol = $2)
           AND (
             $3::text IS NULL
             OR s.species ILIKE '%' || $3 || '%'
             OR COALESCE(s.genus, '') ILIKE '%' || $3 || '%'
             OR COALESCE(s.family, '') ILIKE '%' || $3 || '%'
             OR EXISTS (
               SELECT 1 FROM common_names cn
               WHERE cn.species_id = s.id AND cn.name ILIKE '%' || $3 || '%'
             )
           )
         ORDER BY s.species ASC",
    )
    .bind(&group)
    .bind(&threatened)
    .bind(&search)
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query species map data: {e:?}");
        internal_server_error()
    })?;

    if bases.is_empty() {
        return Ok((StatusCode::OK, Json(json!({ "items": [] }))));
    }

    let ids: Vec<String> = bases.iter().map(|b| b.id.clone()).collect();
    let mut conn = state.db.acquire().await.map_err(|e| {
        eprintln!("Failed to acquire DB connection for map: {e:?}");
        internal_server_error()
    })?;

    let common_names = sqlx::query_as::<_, SpeciesMapCommonNameRow>(
        "SELECT species_id::text, name
         FROM common_names
         WHERE species_id = ANY($1::text[]::uuid[])
         ORDER BY created_at ASC",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load map common_names: {e:?}");
        internal_server_error()
    })?;

    let coordinates = sqlx::query_as::<_, SpeciesMapCoordinateRow>(
        "SELECT species_id::text, latitude::float8 AS latitude,
                longitude::float8 AS longitude
         FROM species_coordinates
         WHERE species_id = ANY($1::text[]::uuid[])
         ORDER BY created_at ASC",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load map coordinates: {e:?}");
        internal_server_error()
    })?;

    let thumbnails = sqlx::query_as::<_, SpeciesMapThumbnailSlimRow>(
        "SELECT DISTINCT ON (species_id)
                species_id::text, thumbnail
         FROM species_thumbnails
         WHERE species_id = ANY($1::text[]::uuid[])
         ORDER BY species_id, is_primary DESC, created_at ASC",
    )
    .bind(&ids)
    .fetch_all(&mut *conn)
    .await
    .map_err(|e| {
        eprintln!("Failed to load map primary thumbnails: {e:?}");
        internal_server_error()
    })?;

    let items = assemble_species_map_items(bases, common_names, coordinates, thumbnails);
    Ok((StatusCode::OK, Json(json!({ "items": items }))))
}

#[utoipa::path(
    get,
    path = "/species/groups",
    tag = "Species",
    summary = "List distinct species groups for filters",
    responses(
        (status = 200, description = "Distinct species groups", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_species_groups(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let groups = sqlx::query_scalar::<_, String>(
        "SELECT DISTINCT \"group\"
         FROM species
         WHERE \"group\" IS NOT NULL AND btrim(\"group\") <> ''
         ORDER BY \"group\" ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query species groups: {e:?}");
        internal_server_error()
    })?;

    Ok((StatusCode::OK, Json(json!({ "groups": groups }))))
}

#[utoipa::path(
    get,
    path = "/species/threatened-levels",
    tag = "Species",
    summary = "List IUCN threatened levels",
    responses(
        (status = 200, description = "IUCN threatened levels", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn list_threatened_levels(
    State(state): State<AppState>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let levels = sqlx::query_as::<_, ThreatenedLevelRow>(
        "SELECT id::text, level, hex_color, threatened_code, label
         FROM threatened_levels
         ORDER BY level ASC NULLS LAST, threatened_code ASC",
    )
    .fetch_all(&state.db)
    .await
    .map_err(|e| {
        eprintln!("Failed to query threatened levels: {e:?}");
        internal_server_error()
    })?;

    Ok((StatusCode::OK, Json(json!({ "levels": levels }))))
}

#[utoipa::path(
    post,
    path = "/admin/species/threatened-levels",
    tag = "Species",
    summary = "Create an IUCN threatened level (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = ThreatenedLevelUpsertRequest,
    responses(
        (status = 201, description = "Threatened level created successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 409, description = "Threatened code already exists", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_threatened_level(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<ThreatenedLevelUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let data = validate_threatened_level_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start create threatened level transaction: {e:?}");
        internal_server_error()
    })?;

    let created = sqlx::query_as::<_, ThreatenedLevelRow>(
        "INSERT INTO threatened_levels (level, hex_color, threatened_code, label)
         VALUES ($1, $2, $3, $4)
         RETURNING id::text, level, hex_color, threatened_code, label",
    )
    .bind(data.level)
    .bind(&data.hex_color)
    .bind(&data.threatened_code)
    .bind(&data.label)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "23505") {
            return conflict("Threatened code already exists");
        }
        eprintln!("Failed to create threatened level: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "species.threatened_level.create",
            target_table: "threatened_levels",
            target_id: &created.id,
            before_state: None,
            after_state: serde_json::to_value(&created).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit create threatened level transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Created threatened level successfully",
            "threatened_level": created,
        })),
    ))
}

#[utoipa::path(
    put,
    path = "/admin/species/threatened-levels/{id}",
    tag = "Species",
    summary = "Update an IUCN threatened level (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Threatened level UUID")),
    request_body = ThreatenedLevelUpsertRequest,
    responses(
        (status = 200, description = "Threatened level updated successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "Threatened level not found", content_type = "application/json"),
        (status = 409, description = "Threatened code already exists", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_threatened_level(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<ThreatenedLevelUpsertRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Threatened level not found"));
    }

    let data = validate_threatened_level_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update threatened level transaction: {e:?}");
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, ThreatenedLevelRow>(
        "SELECT id::text, level, hex_color, threatened_code, label
         FROM threatened_levels
         WHERE id = $1::uuid
         FOR UPDATE",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Threatened level not found");
        }
        eprintln!("Failed to query threatened level before update: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = before else {
        return Err(not_found("Threatened level not found"));
    };

    let updated = sqlx::query_as::<_, ThreatenedLevelRow>(
        "UPDATE threatened_levels
         SET level = $2,
             hex_color = $3,
             threatened_code = $4,
             label = $5,
             updated_at = NOW()
         WHERE id = $1::uuid
         RETURNING id::text, level, hex_color, threatened_code, label",
    )
    .bind(&id)
    .bind(data.level)
    .bind(&data.hex_color)
    .bind(&data.threatened_code)
    .bind(&data.label)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "23505") {
            return conflict("Threatened code already exists");
        }
        eprintln!("Failed to update threatened level: {e:?}");
        internal_server_error()
    })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "species.threatened_level.update",
            target_table: "threatened_levels",
            target_id: &updated.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&updated).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update threatened level transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated threatened level successfully",
            "threatened_level": updated,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/species/threatened-levels/{id}",
    tag = "Species",
    summary = "Delete an unused IUCN threatened level (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Threatened level UUID")),
    responses(
        (status = 200, description = "Threatened level deleted successfully", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 404, description = "Threatened level not found", content_type = "application/json"),
        (status = 409, description = "Threatened level is in use by species", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_threatened_level(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Threatened level not found"));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start delete threatened level transaction: {e:?}");
        internal_server_error()
    })?;

    let before = sqlx::query_as::<_, ThreatenedLevelRow>(
        "SELECT id::text, level, hex_color, threatened_code, label
         FROM threatened_levels
         WHERE id = $1::uuid
         FOR UPDATE",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Threatened level not found");
        }
        eprintln!("Failed to query threatened level before delete: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = before else {
        return Err(not_found("Threatened level not found"));
    };

    let used_count: i64 = sqlx::query_scalar(
        "SELECT COUNT(*) FROM species WHERE threatened_symbol = $1",
    )
    .bind(&before.threatened_code)
    .fetch_one(&mut *tx)
    .await
    .map_err(|e| {
        eprintln!("Failed to count species referencing threatened level: {e:?}");
        internal_server_error()
    })?;

    if used_count > 0 {
        return Err(conflict(&format!(
            "Cannot delete IUCN level '{}' because it is assigned to {used_count} species",
            before.threatened_code
        )));
    }

    sqlx::query("DELETE FROM threatened_levels WHERE id = $1::uuid")
        .bind(&id)
        .execute(&mut *tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to delete threatened level: {e:?}");
            internal_server_error()
        })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "species.threatened_level.delete",
            target_table: "threatened_levels",
            target_id: &before.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: None,
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit delete threatened level transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Deleted threatened level successfully",
            "id": before.id,
        })),
    ))
}

#[utoipa::path(
    get,
    path = "/species/{id}",
    tag = "Species",
    summary = "Get detailed info of a single species by ID",
    params(("id" = String, Path, description = "Species UUID")),
    responses(
        (status = 200, description = "Species detail", content_type = "application/json"),
        (status = 404, description = "Species not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn get_species_detail(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Species not found"));
    }

    let base = sqlx::query_as::<_, SpeciesBaseRow>(
        "SELECT id::text, \"group\", phylum, class, \"order\", family, genus, species,
                threatened_symbol, impact, description, characteristic,
                habitat, vietnam_distribution, global_distribution
         FROM species
         WHERE id = $1::uuid
         LIMIT 1",
    )
    .bind(&id)
    .fetch_optional(&state.db)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("Species not found");
        }
        eprintln!("Failed to get species detail: {e:?}");
        internal_server_error()
    })?;

    let Some(base) = base else {
        return Err(not_found("Species not found"));
    };

    let mut items = hydrate_species_from_pool(&state.db, vec![base]).await?;
    let mut detail = items.remove(0);
    detail.taxonomy_counts = Some(fetch_taxonomy_counts(&state.db, &detail).await?);
    Ok((
        StatusCode::OK,
        Json(json!({ "species": detail })),
    ))
}

// ==================== Admin Write Endpoints ====================

#[utoipa::path(
    post,
    path = "/admin/species",
    tag = "Species",
    summary = "Create a single species with optional nested details (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = SpeciesCreateInput,
    responses(
        (status = 201, description = "Species created successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn create_species(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<SpeciesCreateInput>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let data = validate_create_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start create species transaction: {e:?}");
        internal_server_error()
    })?;

    let created = insert_species_in_tx(&mut tx, data).await?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "species.create",
            target_table: "species",
            target_id: &created.id,
            before_state: None,
            after_state: serde_json::to_value(&created).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit create species transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": "Created species successfully",
            "species": created,
        })),
    ))
}

#[utoipa::path(
    post,
    path = "/admin/species/bulk",
    tag = "Species",
    summary = "Create multiple species in one transaction (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = SpeciesBulkCreateRequest,
    responses(
        (status = 201, description = "Species batch created successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 401, description = "Unauthorized", content_type = "application/json"),
        (status = 403, description = "Forbidden", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn bulk_create_species(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<SpeciesBulkCreateRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    if body.items.is_empty() {
        return Err(bad_request("Provide at least one species to create"));
    }
    if body.items.len() > MAX_BULK_ITEMS {
        return Err(bad_request(
            "Batch size must be at most 100 species per request",
        ));
    }

    let mut validated = Vec::with_capacity(body.items.len());
    for (idx, item) in body.items.into_iter().enumerate() {
        let data = validate_create_input(item).map_err(|(status, Json(mut payload))| {
            if let Some(msg) = payload.get("message").and_then(|v| v.as_str()) {
                payload["message"] = json!(format!("Item #{}: {msg}", idx + 1));
            }
            (status, Json(payload))
        })?;
        validated.push(data);
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start bulk create transaction: {e:?}");
        internal_server_error()
    })?;

    let mut created = Vec::with_capacity(validated.len());
    for data in validated {
        let item = insert_species_in_tx(&mut tx, data).await?;
        record_audit_log_in_tx(
            &mut tx,
            &audit,
            AuditEntry {
                action: "species.bulk_create",
                target_table: "species",
                target_id: &item.id,
                before_state: None,
                after_state: serde_json::to_value(&item).ok(),
            },
        )
        .await?;
        created.push(item);
    }

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit bulk create transaction: {e:?}");
        internal_server_error()
    })?;

    let count = created.len();
    Ok((
        StatusCode::CREATED,
        Json(json!({
            "message": format!("Created {count} species successfully"),
            "count": count,
            "items": created,
        })),
    ))
}

pub(super) fn collect_removed_thumbnail_public_ids(
    before: &[ThumbnailRow],
    after: &[ThumbnailRow],
) -> Vec<String> {
    let kept: HashSet<&str> = after
        .iter()
        .filter_map(|thumb| thumb.cloudinary_public_id.as_deref())
        .map(str::trim)
        .filter(|pid| !pid.is_empty())
        .collect();

    let mut removed = Vec::new();
    for old_thumb in before {
        if let Some(old_pid) = old_thumb.cloudinary_public_id.as_deref().map(str::trim)
            && !old_pid.is_empty()
            && !kept.contains(old_pid)
            && !removed.iter().any(|existing| existing == old_pid)
        {
            removed.push(old_pid.to_string());
        }
    }
    removed
}

#[utoipa::path(
    put,
    path = "/admin/species/{id}",
    tag = "Species",
    summary = "Update a single species and optionally replace child lists (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Species UUID")),
    request_body = SpeciesUpdateInput,
    responses(
        (status = 200, description = "Species updated successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Species not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn update_species(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
    Json(body): Json<SpeciesUpdateInput>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Species not found"));
    }
    let data = validate_update_input(body)?;

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start update species transaction: {e:?}");
        internal_server_error()
    })?;

    let (before, updated) = update_species_in_tx(&mut tx, &id, data).await?;
    let removed_cloudinary_public_ids =
        collect_removed_thumbnail_public_ids(&before.thumbnails, &updated.thumbnails);

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "species.update",
            target_table: "species",
            target_id: &updated.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: serde_json::to_value(&updated).ok(),
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit update species transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Updated species successfully",
            "species": updated,
            "removed_cloudinary_public_ids": removed_cloudinary_public_ids,
        })),
    ))
}

#[utoipa::path(
    put,
    path = "/admin/species/bulk",
    tag = "Species",
    summary = "Update multiple species in one transaction (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = SpeciesBulkUpdateRequest,
    responses(
        (status = 200, description = "Species batch updated successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Species not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn bulk_update_species(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<SpeciesBulkUpdateRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    if body.items.is_empty() {
        return Err(bad_request("Provide at least one species to update"));
    }
    if body.items.len() > MAX_BULK_ITEMS {
        return Err(bad_request(
            "Batch size must be at most 100 species per request",
        ));
    }

    let mut validated = Vec::with_capacity(body.items.len());
    for (idx, item) in body.items.into_iter().enumerate() {
        let id = item.id.trim().to_string();
        if id.is_empty() {
            return Err(not_found("Species not found"));
        }
        let data = validate_update_input(item.data).map_err(|(status, Json(mut payload))| {
            if let Some(msg) = payload.get("message").and_then(|v| v.as_str()) {
                payload["message"] = json!(format!("Item #{}: {msg}", idx + 1));
            }
            (status, Json(payload))
        })?;
        validated.push((id, data));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start bulk update transaction: {e:?}");
        internal_server_error()
    })?;

    let mut updated = Vec::with_capacity(validated.len());
    let mut removed_cloudinary_public_ids = Vec::new();
    for (id, data) in validated {
        let (before, after) = update_species_in_tx(&mut tx, &id, data).await?;
        for pid in collect_removed_thumbnail_public_ids(&before.thumbnails, &after.thumbnails) {
            if !removed_cloudinary_public_ids.iter().any(|existing| existing == &pid) {
                removed_cloudinary_public_ids.push(pid);
            }
        }
        record_audit_log_in_tx(
            &mut tx,
            &audit,
            AuditEntry {
                action: "species.bulk_update",
                target_table: "species",
                target_id: &after.id,
                before_state: serde_json::to_value(&before).ok(),
                after_state: serde_json::to_value(&after).ok(),
            },
        )
        .await?;
        updated.push(after);
    }

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit bulk update transaction: {e:?}");
        internal_server_error()
    })?;

    let count = updated.len();
    Ok((
        StatusCode::OK,
        Json(json!({
            "message": format!("Updated {count} species successfully"),
            "count": count,
            "items": updated,
            "removed_cloudinary_public_ids": removed_cloudinary_public_ids,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/species/{id}",
    tag = "Species",
    summary = "Delete a single species (Admin/Operator)",
    security(("bearer_auth" = [])),
    params(("id" = String, Path, description = "Species UUID")),
    responses(
        (status = 200, description = "Species deleted successfully", content_type = "application/json"),
        (status = 404, description = "Species not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn delete_species(
    State(state): State<AppState>,
    audit: AuditContext,
    Path(id): Path<String>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let id = id.trim().to_string();
    if id.is_empty() {
        return Err(not_found("Species not found"));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start delete species transaction: {e:?}");
        internal_server_error()
    })?;

    let Some(before) = fetch_species_by_id_with_conn(&mut tx, &id).await? else {
        return Err(not_found("Species not found"));
    };

    let public_ids: Vec<String> = before
        .thumbnails
        .iter()
        .filter_map(|t| t.cloudinary_public_id.clone())
        .collect();

    sqlx::query("DELETE FROM species WHERE id = $1::uuid")
        .bind(&id)
        .execute(&mut *tx)
        .await
        .map_err(|e| {
            eprintln!("Failed to delete species: {e:?}");
            internal_server_error()
        })?;

    record_audit_log_in_tx(
        &mut tx,
        &audit,
        AuditEntry {
            action: "species.delete",
            target_table: "species",
            target_id: &before.id,
            before_state: serde_json::to_value(&before).ok(),
            after_state: None,
        },
    )
    .await?;

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit delete species transaction: {e:?}");
        internal_server_error()
    })?;

    Ok((
        StatusCode::OK,
        Json(json!({
            "message": "Deleted species successfully",
            "id": before.id,
            "deleted_cloudinary_public_ids": public_ids,
        })),
    ))
}

#[utoipa::path(
    delete,
    path = "/admin/species/bulk",
    tag = "Species",
    summary = "Delete multiple species by IDs (Admin/Operator)",
    security(("bearer_auth" = [])),
    request_body = SpeciesBulkDeleteRequest,
    responses(
        (status = 200, description = "Species deleted successfully", content_type = "application/json"),
        (status = 400, description = "Invalid input", content_type = "application/json"),
        (status = 404, description = "Species not found", content_type = "application/json"),
        (status = 500, description = "Internal server error", content_type = "application/json"),
    )
)]
#[axum::debug_handler]
pub async fn bulk_delete_species(
    State(state): State<AppState>,
    audit: AuditContext,
    Json(body): Json<SpeciesBulkDeleteRequest>,
) -> Result<(StatusCode, Json<Value>), (StatusCode, Json<Value>)> {
    let mut ids = Vec::with_capacity(body.ids.len());
    for raw in body.ids {
        let trimmed = raw.trim().to_string();
        if !trimmed.is_empty() && !ids.iter().any(|existing| existing == &trimmed) {
            ids.push(trimmed);
        }
    }

    if ids.is_empty() {
        return Err(bad_request("Provide at least one species id to delete"));
    }
    if ids.len() > MAX_BULK_ITEMS {
        return Err(bad_request(
            "Batch size must be at most 100 species per request",
        ));
    }

    let mut tx = state.db.begin().await.map_err(|e| {
        eprintln!("Failed to start bulk delete transaction: {e:?}");
        internal_server_error()
    })?;

    let bases = sqlx::query_as::<_, SpeciesBaseRow>(
        "SELECT id::text, \"group\", phylum, class, \"order\", family, genus, species,
                threatened_symbol, impact, description, characteristic,
                habitat, vietnam_distribution, global_distribution
         FROM species
         WHERE id = ANY($1::text[]::uuid[])",
    )
    .bind(&ids)
    .fetch_all(&mut *tx)
    .await
    .map_err(|e| {
        if is_pg_code(&e, "22P02") {
            return not_found("One or more species IDs were not found");
        }
        eprintln!("Failed to query bulk delete species details: {e:?}");
        internal_server_error()
    })?;

    let before_list = hydrate_species_with_conn(&mut tx, bases).await?;
    let mut deleted_ids = Vec::with_capacity(before_list.len());
    let mut public_ids = Vec::new();
    for item in &before_list {
        deleted_ids.push(item.id.clone());
        for thumb in &item.thumbnails {
            if let Some(pid) = thumb.cloudinary_public_id.as_ref() {
                public_ids.push(pid.clone());
            }
        }
    }

    if !deleted_ids.is_empty() {
        sqlx::query("DELETE FROM species WHERE id = ANY($1::text[]::uuid[])")
            .bind(&deleted_ids)
            .execute(&mut *tx)
            .await
            .map_err(|e| {
                eprintln!("Failed to bulk delete species: {e:?}");
                internal_server_error()
            })?;
    }

    for before in before_list {
        record_audit_log_in_tx(
            &mut tx,
            &audit,
            AuditEntry {
                action: "species.bulk_delete",
                target_table: "species",
                target_id: &before.id,
                before_state: serde_json::to_value(&before).ok(),
                after_state: None,
            },
        )
        .await?;
    }

    tx.commit().await.map_err(|e| {
        eprintln!("Failed to commit bulk delete transaction: {e:?}");
        internal_server_error()
    })?;

    let count = deleted_ids.len();
    Ok((
        StatusCode::OK,
        Json(json!({
            "message": format!("Deleted {count} species successfully"),
            "count": count,
            "deleted_ids": deleted_ids,
            "deleted_cloudinary_public_ids": public_ids,
        })),
    ))
}
