use serde::Deserialize;
use utoipa::ToSchema;

#[derive(Deserialize, ToSchema)]
pub struct GroupPermUpdateParameter {
    #[schema(example = "550e8400-e29b-41d4-a716-446655440000")]
    pub id: Option<String>,
    #[schema(example = "Editor")]
    pub group_name: String,
    #[schema(example = "Manage posts and content")]
    pub description: Option<String>,
    #[serde(default)]
    #[schema(example = json!(["posts:read", "posts:create", "posts:update"]))]
    pub permissions: Option<Vec<String>>,
}

#[derive(Deserialize, ToSchema)]
pub struct RemovePermGroupRequest {
    #[schema(example = "550e8400-e29b-41d4-a716-446655440000")]
    pub id: String,
}

#[derive(Deserialize, ToSchema)]
pub struct AssignPermissionRequest {
    #[schema(example = "550e8400-e29b-41d4-a716-446655440000")]
    pub user_id: String,
    #[schema(example = "550e8400-e29b-41d4-a716-446655440001")]
    pub group_id: Option<String>,
    #[schema(example = json!(["species:read", "species:update"]))]
    pub permissions: Option<Vec<String>>,
}

#[derive(Deserialize, ToSchema)]
pub struct UnassignPermissionRequest {
    #[schema(example = "550e8400-e29b-41d4-a716-446655440000")]
    pub user_id: String,
    #[serde(default)]
    #[schema(example = false)]
    pub remove_group: bool,
    #[schema(example = json!(["species:update"]))]
    pub permissions: Option<Vec<String>>,
}