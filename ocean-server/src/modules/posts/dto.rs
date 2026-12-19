use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

use crate::config::r#enum::PostType;

fn default_post_type() -> PostType {
    PostType::News
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum PostTypeFilter {
    #[default]
    All,
    News,
    Activity,
    Event,
    Announcement,
    Project,
}

impl PostTypeFilter {
    pub fn as_filter_str(self) -> Option<&'static str> {
        match self {
            Self::All => None,
            Self::News => Some("news"),
            Self::Activity => Some("activity"),
            Self::Event => Some("event"),
            Self::Announcement => Some("announcement"),
            Self::Project => Some("project"),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum AdminPostTypeFilter {
    #[default]
    All,
    Draft,
    News,
    Activity,
    Event,
    Announcement,
    Project,
}

impl AdminPostTypeFilter {
    pub fn as_filter_str(self) -> Option<&'static str> {
        match self {
            Self::All => None,
            Self::Draft => Some("draft"),
            Self::News => Some("news"),
            Self::Activity => Some("activity"),
            Self::Event => Some("event"),
            Self::Announcement => Some("announcement"),
            Self::Project => Some("project"),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
pub enum PostTimeRange {
    #[default]
    #[serde(rename = "all")]
    All,
    #[serde(rename = "7d")]
    Last7Days,
    #[serde(rename = "30d")]
    Last30Days,
    #[serde(rename = "90d")]
    Last90Days,
    #[serde(rename = "year")]
    ThisYear,
}

impl PostTimeRange {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::All => "all",
            Self::Last7Days => "7d",
            Self::Last30Days => "30d",
            Self::Last90Days => "90d",
            Self::ThisYear => "year",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum PostPublishStatus {
    #[default]
    All,
    Published,
    Unpublished,
    Scheduled,
}

impl PostPublishStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::All => "all",
            Self::Published => "published",
            Self::Unpublished => "unpublished",
            Self::Scheduled => "scheduled",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "snake_case")]
pub enum PostSortOrder {
    #[default]
    Desc,
    Asc,
}

impl PostSortOrder {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Desc => "desc",
            Self::Asc => "asc",
        }
    }
}

#[derive(Deserialize, IntoParams)]
pub struct PostListQuery {
    pub page: Option<u32>,
    pub limit: Option<u32>,
    pub search: Option<String>,
    pub post_type: Option<PostTypeFilter>,
    pub time_range: Option<PostTimeRange>,
    pub sort: Option<PostSortOrder>,
}

#[derive(Deserialize, IntoParams)]
pub struct AdminPostListQuery {
    pub page: Option<u32>,
    pub limit: Option<u32>,
    pub search: Option<String>,
    pub post_type: Option<AdminPostTypeFilter>,
    pub is_external: Option<bool>,
    pub published_status: Option<PostPublishStatus>,
    pub sort: Option<PostSortOrder>,
}

#[derive(Deserialize, ToSchema)]
pub struct PostAssetInput {
    #[schema(example = "https://res.cloudinary.com/demo/image/upload/v1/ocean/survey.jpg")]
    pub url: String,
    #[serde(default)]
    pub is_primary: bool,
    #[schema(example = "Đội khảo sát thiết lập tuyến mặt cắt lặn ở độ sâu 12 m.")]
    pub description: Option<String>,
    #[schema(example = "svbvn_web/posts/survey-01")]
    pub cloudinary_public_id: Option<String>,
}

#[derive(Deserialize, ToSchema)]
pub struct PostUpsertRequest {
    #[schema(example = "Ghi nhận hơn 85 loài cá rạn trong đợt khảo sát tại vịnh Nha Trang")]
    pub title: String,
    #[schema(example = "Đội ngũ tình nguyện viên vừa hoàn tất 14 ca lặn chụp ảnh định danh theo tuyến mặt cắt.")]
    pub description: Option<String>,
    #[schema(example = "Trong hai tuần cuối tháng, nhóm khảo sát thực địa đã triển khai...")]
    pub content: Option<String>,
    #[serde(default = "default_post_type")]
    pub post_type: PostType,
    #[serde(default)]
    pub is_external: bool,
    #[schema(example = "2026-12-18T08:30:00+07:00")]
    pub published_at: Option<String>,
    #[schema(example = "2026-12-16T14:00:00+07:00")]
    pub source_published_at: Option<String>,
    #[schema(example = "https://www.iucn.org/story/coral-survey")]
    pub source_url: Option<String>,
    #[schema(example = "Nhóm Nghiên cứu Sinh thái Ven bờ")]
    pub source_author: Option<String>,
    pub assets: Option<Vec<PostAssetInput>>,
}
