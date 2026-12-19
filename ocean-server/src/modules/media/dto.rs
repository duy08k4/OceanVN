use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize, ToSchema)]
#[serde(rename_all = "snake_case")]
pub enum CloudinaryFolderScope {
    Species,
    Posts,
    #[serde(alias = "org/members")]
    OrgMembers,
    #[serde(alias = "org/contributors")]
    OrgContributors,
    #[serde(alias = "org/partners")]
    OrgPartners,
    #[serde(alias = "org/qrs")]
    OrgQrs,
    Documents,
}

impl CloudinaryFolderScope {
    pub fn as_segment(self) -> &'static str {
        match self {
            Self::Species => "species",
            Self::Posts => "posts",
            Self::OrgMembers => "org/members",
            Self::OrgContributors => "org/contributors",
            Self::OrgPartners => "org/partners",
            Self::OrgQrs => "org/qrs",
            Self::Documents => "documents",
        }
    }
}

#[derive(Deserialize, ToSchema)]
pub struct CloudinarySignatureRequest {
    #[schema(example = "species")]
    pub folder: CloudinaryFolderScope,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct CloudinarySignatureResponse {
    pub cloud_name: String,
    pub api_key: String,
    pub timestamp: i64,
    pub folder: String,
    pub signature: String,
    pub upload_url: String,
}

#[derive(Deserialize, ToSchema)]
pub struct CloudinaryDeleteRequest {
    #[schema(example = json!(["svbvn_web/species/isopora-palifera-1"]))]
    pub public_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, ToSchema)]
pub struct CloudinaryDeleteFailure {
    pub public_id: String,
    pub reason: String,
}
