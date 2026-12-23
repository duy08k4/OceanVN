use serde::{Deserialize, Serialize};
use utoipa::ToSchema;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[sqlx(type_name = "account_status", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum AccountStatus {
    PendingVerification,
    Active,
    Blocked,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[sqlx(type_name = "user_sex", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum UserSex {
    Male,
    Female,
    Other,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[sqlx(type_name = "user_role", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum UserRole {
    LeadDeveloper,
    Superadmin,
    Developer,
    Operator,
    Member,
    User,
}

impl UserRole {
    /// Roles allowed to sign into `/admin` routes (subject to granular permissions).
    pub const ADMIN_PORTAL_ROLES: &'static [Self] = &[
        Self::LeadDeveloper,
        Self::Superadmin,
        Self::Developer,
        Self::Operator,
        Self::Member,
    ];

    /// Top privileged roles allowed to register accounts, change roles, and manage permissions.
    pub const TOP_ADMIN_ROLES: &'static [Self] = &[Self::LeadDeveloper, Self::Superadmin];

    /// Privilege rank from highest (`LeadDeveloper = 5`) to lowest (`User = 0`).
    pub const fn rank(self) -> u8 {
        match self {
            Self::LeadDeveloper => 5,
            Self::Superadmin => 4,
            Self::Developer => 3,
            Self::Operator => 2,
            Self::Member => 1,
            Self::User => 0,
        }
    }

    /// Returns `true` for full-access roles (`LeadDeveloper` and `Superadmin`) that bypass permission lookups.
    pub const fn is_full_access(self) -> bool {
        matches!(self, Self::LeadDeveloper | Self::Superadmin)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[sqlx(type_name = "post_type", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum PostType {
    /// Only admin
    Draft,
    News,
    Activity,
    Event,
    Announcement,
    Project,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, ToSchema, sqlx::Type)]
#[sqlx(type_name = "auth_token_purpose", rename_all = "snake_case")]
#[serde(rename_all = "snake_case")]
pub enum AuthTokenPurpose {
    EmailVerification,
    PhoneVerification,
    PasswordReset,
}