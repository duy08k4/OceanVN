import type { DocumentSortOption, DocumentYearPeriod } from "@/src/types";

export const DOCUMENTS_PAGE_SIZE = 20;

export const DOCUMENT_YEAR_PERIOD_OPTIONS: {
  value: DocumentYearPeriod;
  label: string;
}[] = [
  { value: "all", label: "Mọi năm phát hành" },
  { value: "2020-now", label: "2020 – nay" },
  { value: "2010-2019", label: "2010 – 2019" },
  { value: "before-2010", label: "Trước năm 2010" },
];

export const DOCUMENT_SORT_OPTIONS: {
  value: DocumentSortOption;
  label: string;
}[] = [
  { value: "year-desc", label: "Năm mới nhất" },
  { value: "year-asc", label: "Năm cũ nhất" },
  { value: "name-asc", label: "Tên tài liệu (A → Z)" },
];
