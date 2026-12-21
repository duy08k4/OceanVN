use serde::Deserialize;
use utoipa::{IntoParams, ToSchema};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "kebab-case")]
pub enum DocumentYearPeriod {
    #[default]
    All,
    #[serde(rename = "2020-now")]
    From2020Now,
    #[serde(rename = "2010-2019")]
    From2010To2019,
    #[serde(rename = "before-2010")]
    Before2010,
}

impl DocumentYearPeriod {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::All => "all",
            Self::From2020Now => "2020-now",
            Self::From2010To2019 => "2010-2019",
            Self::Before2010 => "before-2010",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, ToSchema, Default)]
#[serde(rename_all = "kebab-case")]
pub enum DocumentSortOption {
    #[default]
    YearDesc,
    YearAsc,
    NameAsc,
}

impl DocumentSortOption {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::YearDesc => "year-desc",
            Self::YearAsc => "year-asc",
            Self::NameAsc => "name-asc",
        }
    }
}

#[derive(Deserialize, IntoParams)]
pub struct DocumentListQuery {
    pub page: Option<u32>,
    pub limit: Option<u32>,
    pub view: Option<String>,
    pub search: Option<String>,
    pub locality: Option<String>,
    pub year_period: Option<DocumentYearPeriod>,
    pub sort: Option<DocumentSortOption>,
}

#[derive(Deserialize, ToSchema)]
pub struct DocumentUpsertRequest {
    #[schema(example = "Đa dạng thành phần loài cá rạn san hô vùng biển Vịnh Nha Trang")]
    pub name: String,
    #[schema(example = "https://www.marinespecies.org")]
    pub path: String,
    #[schema(example = "2025")]
    pub release_year: Option<String>,
    #[schema(example = "Nguyễn Văn Long, Võ Sĩ Tuấn")]
    pub author: Option<String>,
    #[schema(example = "Vịnh Nha Trang")]
    pub locality: Option<String>,
    #[serde(rename = "abstract")]
    #[schema(example = "Báo cáo tổng hợp kết quả khảo sát tuyến mặt cắt lặn...")]
    pub abstract_text: Option<String>,
}
