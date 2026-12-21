use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

#[derive(Deserialize, ToSchema)]
pub struct CommonNameInput {
    #[schema(example = "Cá ngựa đen")]
    pub name: String,
}

#[derive(Deserialize, ToSchema)]
pub struct CoordinateInput {
    #[schema(example = 16.151419)]
    pub latitude: f64,
    #[schema(example = 108.260551)]
    pub longitude: f64,
    #[schema(example = "Đà Nẵng")]
    pub location_name: Option<String>,
}

#[derive(Deserialize, ToSchema)]
pub struct ReferenceInput {
    #[schema(example = "https://www.marinespecies.org/aphia.php?p=taxdetails&id=159451")]
    pub path: String,
}

#[derive(Deserialize, ToSchema)]
pub struct ThumbnailInput {
    #[schema(example = "https://res.cloudinary.com/.../image/upload/.../species.jpg")]
    pub thumbnail: String,
    #[schema(example = "San hô cứng ngoài tự nhiên")]
    pub description: Option<String>,
    #[serde(default)]
    #[schema(example = true)]
    pub is_primary: bool,
    #[schema(example = "svbvn_web/species/isopora-palifera-1")]
    pub cloudinary_public_id: Option<String>,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesCreateInput {
    #[schema(example = "Isopora palifera (Lamarck, 1816)")]
    pub species: String,
    #[schema(example = "San hô cứng")]
    pub group: Option<String>,
    #[schema(example = "Cnidaria")]
    pub phylum: Option<String>,
    #[schema(example = "Hexacorallia")]
    pub class: Option<String>,
    #[schema(example = "Scleractinia")]
    pub order: Option<String>,
    #[schema(example = "Acroporidae")]
    pub family: Option<String>,
    #[schema(example = "Isopora")]
    pub genus: Option<String>,
    #[schema(example = "NE")]
    pub threatened_symbol: Option<String>,
    #[schema(example = "Tạo rạn và làm tăng đa dạng sinh học biển.")]
    pub impact: Option<String>,
    #[schema(example = "Tập đoàn dạng tấm phủ...")]
    pub description: Option<String>,
    #[schema(example = "Thường có màu kem nhạt hoặc nâu.")]
    pub characteristic: Option<String>,
    #[schema(example = "Ở Việt Nam từ mũi Đà Nẵng đến Vịnh Thái Lan, độ sâu 1-35 m.")]
    pub habitat: Option<String>,
    #[schema(example = "Đà Nẵng đến Kiên Giang")]
    pub vietnam_distribution: Option<String>,
    #[schema(example = "Vùng Ấn Độ - Thái Bình Dương")]
    pub global_distribution: Option<String>,
    #[serde(default)]
    pub common_names: Vec<CommonNameInput>,
    #[serde(default)]
    pub coordinates: Vec<CoordinateInput>,
    #[serde(default)]
    pub references: Vec<ReferenceInput>,
    #[serde(default)]
    pub thumbnails: Vec<ThumbnailInput>,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesBulkCreateRequest {
    pub items: Vec<SpeciesCreateInput>,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesUpdateInput {
    #[schema(example = "Isopora palifera (Lamarck, 1816)")]
    pub species: String,
    pub group: Option<String>,
    pub phylum: Option<String>,
    pub class: Option<String>,
    pub order: Option<String>,
    pub family: Option<String>,
    pub genus: Option<String>,
    pub threatened_symbol: Option<String>,
    pub impact: Option<String>,
    pub description: Option<String>,
    pub characteristic: Option<String>,
    pub habitat: Option<String>,
    pub vietnam_distribution: Option<String>,
    pub global_distribution: Option<String>,
    pub common_names: Option<Vec<CommonNameInput>>,
    pub coordinates: Option<Vec<CoordinateInput>>,
    pub references: Option<Vec<ReferenceInput>>,
    pub thumbnails: Option<Vec<ThumbnailInput>>,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesBulkUpdateItem {
    #[schema(example = "550e8400-e29b-41d4-a716-446655440000")]
    pub id: String,
    #[serde(flatten)]
    pub data: SpeciesUpdateInput,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesBulkUpdateRequest {
    pub items: Vec<SpeciesBulkUpdateItem>,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesBulkPatchItem {
    #[schema(example = "550e8400-e29b-41d4-a716-446655440000")]
    pub id: String,
    #[schema(example = "Isopora palifera (Lamarck, 1816)")]
    pub species: String,
    pub group: Option<String>,
    pub threatened_symbol: Option<String>,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesBulkPatchRequest {
    pub items: Vec<SpeciesBulkPatchItem>,
}

#[derive(Deserialize, ToSchema)]
pub struct SpeciesBulkDeleteRequest {
    pub ids: Vec<String>,
}

#[derive(Deserialize, IntoParams)]
pub struct SpeciesListQuery {
    pub page: Option<u32>,
    pub limit: Option<u32>,
    pub view: Option<String>,
    pub search: Option<String>,
    pub group: Option<String>,
    pub threatened_symbol: Option<String>,
    pub phylum: Option<String>,
    pub class: Option<String>,
    pub order: Option<String>,
    pub family: Option<String>,
    pub genus: Option<String>,
}

#[derive(Deserialize, IntoParams)]
pub struct SpeciesMapQuery {
    pub search: Option<String>,
    pub group: Option<String>,
    pub threatened_symbol: Option<String>,
}

#[derive(Deserialize, ToSchema)]
pub struct ThreatenedLevelUpsertRequest {
    #[schema(example = 4)]
    pub level: i32,
    #[schema(example = "#F9E814")]
    pub hex_color: String,
    #[schema(example = "VU")]
    pub threatened_code: String,
    #[schema(example = "Sắp nguy cấp")]
    pub label: String,
}
