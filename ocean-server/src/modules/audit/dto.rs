use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum AuditSortOrder {
    #[default]
    Desc,
    Asc,
}

impl AuditSortOrder {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Desc => "desc",
            Self::Asc => "asc",
        }
    }
}

#[derive(Deserialize, IntoParams)]
pub struct AuditLogListQuery {
    pub page: Option<u32>,
    pub limit: Option<u32>,
    pub action: Option<String>,
    pub target_table: Option<String>,
    pub target_id: Option<String>,
    pub user_id: Option<String>,
    pub account_id: Option<String>,
    pub search: Option<String>,
    pub from: Option<String>,
    pub to: Option<String>,
    pub sort: Option<AuditSortOrder>,
}
