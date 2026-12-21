import { apiGet, buildQueryString } from "@/src/lib/apiClient";
import type {
  DocumentItem,
  DocumentSortOption,
  DocumentYearPeriod,
} from "@/src/types";

export interface PublicDocumentListParams {
  page?: number;
  limit?: number;
  search?: string;
  locality?: string;
  year_period?: DocumentYearPeriod;
  sort?: DocumentSortOption;
}

export interface PaginatedPublicDocumentsResponse {
  items: DocumentItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export const PUBLIC_DOCUMENTS_QUERY_KEYS = {
  all: ["public", "documents"] as const,
  list: (params: PublicDocumentListParams) =>
    ["public", "documents", "list", params] as const,
  localities: ["public", "documents", "localities"] as const,
};

export function fetchPublicDocuments(
  params: PublicDocumentListParams,
  options?: { cache?: RequestCache }
): Promise<PaginatedPublicDocumentsResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
    locality:
      params.locality && params.locality !== "all" ? params.locality : undefined,
    year_period: params.year_period,
    sort: params.sort,
  });
  return apiGet<PaginatedPublicDocumentsResponse>(`/documents${qs}`, {
    auth: false,
    cache: options?.cache,
  });
}

export async function fetchPublicDocumentLocalities(): Promise<string[]> {
  const res = await apiGet<{ localities: string[] }>("/documents/localities", {
    auth: false,
  });
  return res.localities;
}
