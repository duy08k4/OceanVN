import { apiGet } from "@/src/lib/apiClient";
import { buildQueryString } from "@/src/screens/Admin/adminConfig";
import type { AuditLogEntry, AuditLogListItem } from "@/src/types";

export interface AuditLogListParams {
  page?: number;
  limit?: number;
  action?: string;
  target_table?: string;
  target_id?: string;
  user_id?: string;
  account_id?: string;
  search?: string;
  from?: string;
  to?: string;
  sort?: "desc" | "asc";
}

export interface PaginatedAuditLogsResponse {
  items: AuditLogListItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface AuditLogFiltersResponse {
  actions: string[];
  target_tables: string[];
}

export const ADMIN_AUDIT_QUERY_KEYS = {
  all: ["admin", "audit-logs"] as const,
  list: (params: AuditLogListParams) =>
    ["admin", "audit-logs", "list", params] as const,
  filters: ["admin", "audit-logs", "filters"] as const,
  detail: (id: string) => ["admin", "audit-logs", "detail", id] as const,
};

export function fetchAuditLogs(
  params: AuditLogListParams
): Promise<PaginatedAuditLogsResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    action: params.action && params.action !== "all" ? params.action : undefined,
    target_table:
      params.target_table && params.target_table !== "all"
        ? params.target_table
        : undefined,
    target_id: params.target_id,
    user_id: params.user_id,
    account_id: params.account_id,
    search: params.search,
    from: params.from,
    to: params.to,
    sort: params.sort,
  });
  return apiGet<PaginatedAuditLogsResponse>(`/admin/audit-logs${qs}`);
}

export function fetchAuditLogFilters(): Promise<AuditLogFiltersResponse> {
  return apiGet<AuditLogFiltersResponse>("/admin/audit-logs/filters");
}

export async function fetchAuditLogDetail(id: string): Promise<AuditLogEntry> {
  const res = await apiGet<{ log: AuditLogEntry }>(
    `/admin/audit-logs/${encodeURIComponent(id)}`
  );
  return res.log;
}
