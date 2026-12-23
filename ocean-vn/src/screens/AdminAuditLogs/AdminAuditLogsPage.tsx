"use client";

import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, Loader2, RefreshCw, Search } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { useResponsiveAdminPagination } from "@/src/lib/device";
import { formatDateTimeVi } from "@/src/lib/format";
import { hasAnyPermission } from "@/src/lib/permissions";
import {
  AUDIT_ACTION_LABELS,
  formatAdminErrorMessage,
} from "@/src/screens/Admin/adminConfig";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { AuditActionBadge } from "@/src/screens/Admin/components/AdminStatusBadge";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { AuditLogListItem } from "@/src/types";
import AuditDetailDrawer from "./components/AuditDetailDrawer";
import {
  ADMIN_AUDIT_QUERY_KEYS,
  fetchAuditLogFilters,
  fetchAuditLogs,
} from "./service";

export default function AdminAuditLogsPage() {
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canReadDetail = hasAnyPermission(role, permissions, [
    "audit::log::read",
  ]);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [tableFilter, setTableFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const { page, pageSize, setPage } = useResponsiveAdminPagination();
  const [selectedEntry, setSelectedEntry] = useState<AuditLogListItem | null>(
    null
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fromIso = fromDate
    ? new Date(`${fromDate}T00:00:00`).toISOString()
    : undefined;
  const toIso = toDate
    ? new Date(`${toDate}T23:59:59.999`).toISOString()
    : undefined;

  const listParams = {
    page,
    limit: pageSize,
    search: debouncedSearch || undefined,
    action: actionFilter,
    target_table: tableFilter,
    from: fromIso,
    to: toIso,
    sort: sortOrder,
  };

  const logsQuery = useQuery({
    queryKey: ADMIN_AUDIT_QUERY_KEYS.list(listParams),
    queryFn: () => fetchAuditLogs(listParams),
    placeholderData: (prev) => prev,
  });

  const filtersQuery = useQuery({
    queryKey: ADMIN_AUDIT_QUERY_KEYS.filters,
    queryFn: fetchAuditLogFilters,
  });

  const logs = logsQuery.data?.items ?? [];
  const total = logsQuery.data?.total ?? 0;
  const currentPage = logsQuery.data?.page ?? page;
  const availableActions = filtersQuery.data?.actions ?? [];
  const availableTables = filtersQuery.data?.target_tables ?? [];

  useEffect(() => {
    if (logsQuery.isError && !logsQuery.isFetching) {
      toast.error(formatAdminErrorMessage(logsQuery.error), {
        id: "admin-audit-load-error",
      });
    }
  }, [logsQuery.isError, logsQuery.isFetching, logsQuery.error]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Nhật ký thao tác"
        description="Theo dõi lịch sử tạo, chỉnh sửa và xóa dữ liệu kèm người thực hiện và địa chỉ IP."
        meta={`${total} bản ghi`}
        isUpdating={logsQuery.isFetching && !logsQuery.isPending}
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm người thực hiện, ID bản ghi, hành động..."
            className="h-9 w-full rounded-md border border-border-strong bg-background pr-3 pl-9 text-sm focus:border-foreground focus:outline-none"
          />
        </div>

        <select
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo hành động"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs lg:col-span-2"
        >
          <option value="all">Mọi hành động</option>
          {availableActions.map((act) => (
            <option key={act} value={act}>
              {AUDIT_ACTION_LABELS[act]
                ? `${act} — ${AUDIT_ACTION_LABELS[act]}`
                : act}
            </option>
          ))}
        </select>

        <select
          value={tableFilter}
          onChange={(e) => {
            setTableFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo bảng dữ liệu"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs lg:col-span-2"
        >
          <option value="all">Mọi bảng</option>
          {availableTables.map((tbl) => (
            <option key={tbl} value={tbl}>
              {tbl}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setFromDate(e.target.value);
            setPage(1);
          }}
          aria-label="Từ ngày"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs lg:col-span-2"
        />

        <div className="flex min-w-0 gap-2 lg:col-span-2">
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-label="Đến ngày"
            className="h-9 w-full min-w-0 flex-1 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs"
          />
          <select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value as "desc" | "asc");
              setPage(1);
            }}
            aria-label="Sắp xếp"
            className="h-9 shrink-0 rounded-md border border-border-strong bg-background px-2 text-xs font-medium"
          >
            <option value="desc">Mới</option>
            <option value="asc">Cũ</option>
          </select>
        </div>
      </div>

      {logsQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải nhật ký hệ thống...</span>
        </div>
      ) : logsQuery.isError && logs.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatAdminErrorMessage(logsQuery.error)}</span>
          <button
            type="button"
            onClick={() => void logsQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {logsQuery.isError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-2.5 text-xs text-status-danger">
              <span>{formatAdminErrorMessage(logsQuery.error)}</span>
              <button
                type="button"
                onClick={() => void logsQuery.refetch()}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-status-danger/30 bg-background px-2.5 font-medium text-foreground hover:bg-surface"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          )}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div
            className={cn(
              "divide-y divide-border transition-opacity duration-150 md:hidden",
              logsQuery.isFetching &&
                !logsQuery.isPending &&
                "pointer-events-none opacity-60"
            )}
          >
            {logs.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Không có bản ghi nhật ký phù hợp.
              </p>
            ) : (
              logs.map((entry) => {
                const actionLabel = AUDIT_ACTION_LABELS[entry.action];
                return (
                  <div key={entry.id} className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <AuditActionBadge action={entry.action} />
                        {actionLabel && (
                          <p className="text-xs font-medium text-foreground">
                            {actionLabel}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedEntry(entry)}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xem</span>
                      </button>
                    </div>

                    <div className="space-y-0.5 text-xs">
                      <p className="truncate font-medium text-foreground">
                        {entry.actor_name ?? "Hệ thống"}
                        {entry.actor_email ? ` (${entry.actor_email})` : ""}
                      </p>
                      <p className="truncate font-mono text-[11px] text-foreground-muted">
                        {entry.target_table} / {entry.target_id}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-foreground-subtle">
                      <span>{formatDateTimeVi(entry.created_at)}</span>
                      {entry.ip_address && <span>• IP: {entry.ip_address}</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="px-4 py-2.5">Thời gian</th>
                  <th className="px-3 py-2.5">Người thực hiện</th>
                  <th className="px-3 py-2.5">Hành động</th>
                  <th className="px-3 py-2.5">Đối tượng</th>
                  <th className="px-3 py-2.5">IP</th>
                  <th className="px-4 py-2.5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody
                className={cn(
                  "divide-y divide-border transition-opacity duration-150",
                  logsQuery.isFetching &&
                    !logsQuery.isPending &&
                    "pointer-events-none opacity-60"
                )}
              >
                {logs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Không có bản ghi nhật ký phù hợp.
                    </td>
                  </tr>
                ) : (
                  logs.map((entry) => {
                    const actionLabel = AUDIT_ACTION_LABELS[entry.action];
                    return (
                      <tr key={entry.id} className="hover:bg-surface/70">
                        <td className="px-4 py-3 font-mono text-xs text-foreground-muted">
                          {formatDateTimeVi(entry.created_at)}
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-medium text-foreground">
                            {entry.actor_name ?? "Hệ thống"}
                          </p>
                          <p className="font-mono text-[11px] text-foreground-muted">
                            {entry.actor_email ?? "—"}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <div className="space-y-0.5">
                            <AuditActionBadge action={entry.action} />
                            {actionLabel && (
                              <p className="text-[11px] text-foreground-muted">
                                {actionLabel}
                              </p>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs">
                          <span className="font-medium text-foreground">
                            {entry.target_table}
                          </span>
                          <span className="text-foreground-subtle">
                            {" "}
                            / {entry.target_id}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-foreground-muted">
                          {entry.ip_address ?? "—"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedEntry(entry)}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Xem</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <AdminPagination
            page={currentPage}
            pageSize={pageSize}
            total={total}
            itemLabel="bản ghi"
            onPageChange={setPage}
          />
          </div>
        </div>
      )}

      <AuditDetailDrawer
        open={Boolean(selectedEntry)}
        entry={selectedEntry}
        canFetchFreshDetail={canReadDetail}
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  );
}
