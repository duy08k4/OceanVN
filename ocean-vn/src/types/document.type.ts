/**
 * Bản ghi tài liệu thư viện theo schema bảng `documents`.
 */
export interface DocumentItem {
  id: string;
  name: string;
  path: string;
  release_year: string | null;
  author: string | null;
  locality: string | null;
  abstract: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Bản ghi danh sách tài liệu rút gọn trong Admin (`GET /documents?view=admin`).
 */
export type DocumentAdminListItem = Omit<DocumentItem, "abstract"> & {
  abstract?: string | null;
};

export type DocumentYearPeriod =
  | "all"
  | "2020-now"
  | "2010-2019"
  | "before-2010";

export type DocumentSortOption = "year-desc" | "year-asc" | "name-asc";
