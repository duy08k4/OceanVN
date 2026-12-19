use serde::Deserialize;
use utoipa::ToSchema;

#[derive(Deserialize, ToSchema)]
pub struct UpsertOrganizationRequest {
    #[schema(example = "Nhóm Sinh vật biển Việt Nam")]
    pub name: String,
    #[schema(example = "Đoạn lời ngỏ hiển thị trên trang chủ...")]
    pub foreword: Option<String>,
    #[schema(example = "Đoạn giới thiệu hiển thị trên trang Về chúng tôi...")]
    pub introduction: Option<String>,
}

#[derive(Deserialize, ToSchema)]
pub struct PersonUpsertRequest {
    #[schema(example = "Nguyễn Minh Anh")]
    pub name: String,
    #[schema(example = "/images/team/member-1.jpg")]
    pub thumbnail: Option<String>,
    #[schema(example = "svbvn_web/org/members/member-1")]
    pub cloudinary_public_id: Option<String>,
    #[schema(example = "Viện Hải dương học")]
    pub affiliation: Option<String>,
    #[schema(example = "Phụ trách tổng hợp dữ liệu sinh vật biển.")]
    pub description: Option<String>,
}

#[derive(Deserialize, ToSchema)]
pub struct PartnerUpsertRequest {
    #[schema(example = "Viện Nghiên cứu Hải dương")]
    pub name: String,
    #[schema(example = "/images/partners/vnio.png")]
    pub logo_url: String,
    #[schema(example = "svbvn_web/org/partners/vnio")]
    pub cloudinary_public_id: Option<String>,
    #[schema(example = "https://www.vnio.org.vn")]
    pub website_url: String,
}

#[derive(Deserialize, ToSchema)]
pub struct ContributionQrUpsertRequest {
    #[schema(example = "Nhóm Sinh Vật Biển Việt Nam")]
    pub group_name: Option<String>,
    #[schema(example = "Đại diện Nhóm OceanVN")]
    pub representative: String,
    #[schema(example = "0123456789")]
    pub account_number: String,
    #[schema(example = "Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)")]
    pub bank_name: String,
    #[schema(example = "/images/contribution/qr-1.png")]
    pub qr_url: String,
    #[schema(example = "svbvn_web/org/qrs/qr-1")]
    pub cloudinary_public_id: Option<String>,
    #[schema(example = "Ung ho duy tri du lieu mo OceanVN")]
    pub note: Option<String>,
    #[schema(example = true)]
    pub is_active: Option<bool>,
}

#[derive(Deserialize, ToSchema)]
pub struct UpsertContributionFormRequest {
    #[schema(example = "media")]
    pub kind: String,
    #[schema(example = "Hình ảnh và video")]
    pub title: String,
    #[schema(example = "https://docs.google.com/forms/...")]
    pub form_url: String,
    #[schema(example = true)]
    pub is_active: Option<bool>,
}
