import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  purgePublicCache,
} from "@/src/lib/apiClient";
import { buildQueryString } from "@/src/screens/Admin/adminConfig";
import type {
  DocumentAdminListItem,
  DocumentItem,
  DocumentSortOption,
  DocumentYearPeriod,
} from "@/src/types";

export interface DocumentListParams {
  page?: number;
  limit?: number;
  search?: string;
  locality?: string;
  year_period?: DocumentYearPeriod;
  sort?: DocumentSortOption;
}

export interface PaginatedDocumentsResponse {
  items: DocumentAdminListItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface DocumentUpsertPayload {
  name: string;
  path: string;
  release_year: string | null;
  author: string | null;
  locality: string | null;
  abstract: string | null;
}

export const ADMIN_DOCUMENTS_QUERY_KEYS = {
  all: ["admin", "documents"] as const,
  list: (params: DocumentListParams) =>
    ["admin", "documents", "list", params] as const,
  detail: (id: string) => ["admin", "documents", "detail", id] as const,
  localities: ["admin", "documents", "localities"] as const,
};

export function fetchAdminDocuments(
  params: DocumentListParams
): Promise<PaginatedDocumentsResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    view: "admin",
    search: params.search,
    locality: params.locality && params.locality !== "all" ? params.locality : undefined,
    year_period: params.year_period,
    sort: params.sort,
  });
  return apiGet<PaginatedDocumentsResponse>(`/documents${qs}`);
}

export async function fetchAdminDocumentDetail(
  id: string
): Promise<DocumentItem> {
  const res = await apiGet<{ document: DocumentItem }>(
    `/documents/${encodeURIComponent(id)}`
  );
  return res.document;
}

export async function fetchDocumentLocalities(): Promise<string[]> {
  const res = await apiGet<{ localities: string[] }>("/documents/localities");
  return res.localities;
}

export async function createDocument(
  payload: DocumentUpsertPayload
): Promise<{
  message: string;
  document: DocumentItem;
}> {
  const res = await apiPost<{
    message: string;
    document: DocumentItem;
  }>("/admin/documents", payload);
  await purgePublicCache(["documents"]);
  return res;
}

export async function updateDocument(
  id: string,
  payload: DocumentUpsertPayload
): Promise<{
  message: string;
  document: DocumentItem;
}> {
  const res = await apiPut<{
    message: string;
    document: DocumentItem;
  }>(`/admin/documents/${encodeURIComponent(id)}`, payload);
  await purgePublicCache(["documents", `documents:${id}`]);
  return res;
}

export async function deleteDocument(id: string): Promise<{
  message: string;
  id: string;
}> {
  const res = await apiDelete<{
    message: string;
    id: string;
  }>(`/admin/documents/${encodeURIComponent(id)}`);
  await purgePublicCache(["documents", `documents:${id}`]);
  return res;
}
