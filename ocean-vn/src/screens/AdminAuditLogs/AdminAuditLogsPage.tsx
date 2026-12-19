"use client";

import React, { useMemo, useState } from "react";
import { Eye, Search } from "lucide-react";
import { formatDateTimeVi, normalizeVietnameseText } from "@/src/lib/format";
import { MOCK_AUDIT_LOGS } from "@/src/screens/Admin/adminData";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { AuditActionBadge } from "@/src/screens/Admin/components/AdminStatusBadge";
import type { AuditLogEntry } from "@/src/types";
import AuditDetailDrawer from "./components/AuditDetailDrawer";

const PAGE_SIZE = 10;

export default function AdminAuditLogsPage() {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [tableFilter, setTableFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(1);
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(
    null
  );

  const availableActions = useMemo(
    () => Array.from(new Set(MOCK_AUDIT_LOGS.map((l) => l.action))).sort(),
    []
  );
  const availableTables = useMemo(
    () => Array.from(new Set(MOCK_AUDIT_LOGS.map((l) => l.target_table))).sort(),
    []
  );

  const filtered = useMemo(() => {
    const q = normalizeVietnameseText(search);
    const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null;
    const toMs = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null;

    const list = MOCK_AUDIT_LOGS.filter((log) => {
      if (actionFilter !== "all" && log.action !== actionFilter) return false;
      if (tableFilter !== "all" && log.target_table !== tableFilter) {
        return false;
      }

      const createdMs = new Date(log.created_at).getTime();
      if (fromMs !== null && createdMs < fromMs) return false;
      if (toMs !== null && createdMs > toMs) return false;

      if (!q) return true;
      return [
        log.actor_name ?? "",
        log.actor_email ?? "",
        log.target_table,
        log.target_id,
        log.ip_address ?? "",
        log.action,
      ].some((f) => normalizeVietnameseText(f).includes(q));
    });

    return [...list].sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return sortOrder === "desc" ? tb - ta : ta - tb;
    });
  }, [search, actionFilter, tableFilter, fromDate, toDate, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedLogs = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Nhật ký thao tác"
        description="Theo dõi lịch sử tạo, chỉnh sửa và xóa dữ liệu kèm người thực hiện và địa chỉ IP."
        meta={`${filtered.length} bản ghi`}
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
        <div className="relative sm:col-span-2 lg:col-span-4">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm người thực hiện, ID bản ghi, IP..."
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
          className="h-9 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs lg:col-span-2"
        >
          <option value="all">Mọi hành động</option>
          {availableActions.map((act) => (
            <option key={act} value={act}>
              {act}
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
          className="h-9 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs lg:col-span-2"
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
          className="h-9 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs lg:col-span-2"
        />

        <div className="flex gap-2 lg:col-span-2">
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            aria-label="Đến ngày"
            className="h-9 min-w-0 flex-1 rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs"
          />
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "desc" | "asc")}
            aria-label="Sắp xếp"
            className="h-9 rounded-md border border-border-strong bg-background px-2 text-xs font-medium"
          >
            <option value="desc">Mới</option>
            <option value="asc">Cũ</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="overflow-x-auto">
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
            <tbody className="divide-y divide-border">
              {paginatedLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-foreground-muted"
                  >
                    Không có bản ghi nhật ký phù hợp.
                  </td>
                </tr>
              ) : (
                paginatedLogs.map((entry) => (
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
                      <AuditActionBadge action={entry.action} />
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
                ))
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          itemLabel="bản ghi"
          onPageChange={setPage}
        />
      </div>

      <AuditDetailDrawer
        open={Boolean(selectedEntry)}
        entry={selectedEntry}
        onClose={() => setSelectedEntry(null)}
      />
    </div>
  );
}
