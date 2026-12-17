use serde::Serialize;
use utoipa::ToSchema;

#[derive(Debug, Clone, Copy, Serialize, ToSchema)]
pub struct PermissionDefinition {
    pub code: &'static str,
    pub group: &'static str,
    pub description: &'static str,
}

/// Master catalog of valid system permissions.
/// Populate entries after all API endpoints and their required permissions are finalized.
pub const PERMISSION_CATALOG: &[PermissionDefinition] = &[];
