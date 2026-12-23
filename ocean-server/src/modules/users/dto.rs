use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

use crate::config::r#enum::{AccountStatus, UserRole, UserSex};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum UserRoleFilter {
    #[default]
    All,
    LeadDeveloper,
    Superadmin,
    Developer,
    Operator,
    Member,
    User,
}

impl UserRoleFilter {
    pub fn as_filter_str(self) -> Option<&'static str> {
        match self {
            Self::All => None,
            Self::LeadDeveloper => Some("lead_developer"),
            Self::Superadmin => Some("superadmin"),
            Self::Developer => Some("developer"),
            Self::Operator => Some("operator"),
            Self::Member => Some("member"),
            Self::User => Some("user"),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum AccountStatusFilter {
    #[default]
    All,
    PendingVerification,
    Active,
    Blocked,
}

impl AccountStatusFilter {
    pub fn as_filter_str(self) -> Option<&'static str> {
        match self {
            Self::All => None,
            Self::PendingVerification => Some("pending_verification"),
            Self::Active => Some("active"),
            Self::Blocked => Some("blocked"),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum UserSortOrder {
    #[default]
    Newest,
    Oldest,
    NameAsc,
}

impl UserSortOrder {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Newest => "newest",
            Self::Oldest => "oldest",
            Self::NameAsc => "name_asc",
        }
    }
}

#[derive(Deserialize, IntoParams)]
pub struct AdminUserListQuery {
    pub page: Option<u32>,
    pub limit: Option<u32>,
    pub search: Option<String>,
    pub role: Option<UserRoleFilter>,
    pub status: Option<AccountStatusFilter>,
    pub sort: Option<UserSortOrder>,
}

#[derive(Deserialize, ToSchema)]
pub struct UpdateUserStatusRequest {
    pub status: AccountStatus,
}

#[derive(Deserialize, ToSchema)]
pub struct UpdateUserRoleRequest {
    pub role: UserRole,
}

#[derive(Deserialize, ToSchema)]
pub struct AdminUpdateUserRequest {
    #[schema(example = "Nguyen Van A")]
    pub name: Option<String>,
    #[schema(example = "0901234567")]
    pub phone: Option<String>,
    #[schema(example = "Ha Noi, Viet Nam")]
    pub address: Option<String>,
    pub sex: Option<UserSex>,
}
