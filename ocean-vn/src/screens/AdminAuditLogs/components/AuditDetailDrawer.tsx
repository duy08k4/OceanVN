"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { formatDateTimeVi } from "@/src/lib/format";
import {
  AUDIT_ACTION_LABELS,
  formatAdminErrorMessage,
} from "@/src/screens/Admin/adminConfig";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import { AuditActionBadge } from "@/src/screens/Admin/components/AdminStatusBadge";
import type { AuditLogEntry, AuditLogListItem } from "@/src/types";
import { ADMIN_AUDIT_QUERY_KEYS, fetchAuditLogDetail } from "../service";

interface AuditDetailDrawerProps {
  open: boolean;
  entry: AuditLogListItem | AuditLogEntry | null;
  canFetchFreshDetail?: boolean;
  onClose: () => void;
}

export default function AuditDetailDrawer({
  open,
  entry,
  canFetchFreshDetail = false,
  onClose,
}: AuditDetailDrawerProps) {
  const hasFullDetail = Boolean(entry && "before_state" in entry);

  const detailQuery = useQuery({
    queryKey: entry
      ? ADMIN_AUDIT_QUERY_KEYS.detail(entry.id)
      : ["admin", "audit-logs", "detail", "none"],
    queryFn: () => fetchAuditLogDetail(entry!.id),
    enabled: Boolean(open && entry && canFetchFreshDetail),
    initialData: hasFullDetail ? (entry as AuditLogEntry) : undefined,
  });

  if (!entry) return null;

  const summaryEntry = detailQuery.data ?? entry;
  const fullEntry =
    detailQuery.data ?? (hasFullDetail ? (entry as AuditLogEntry) : null);

  const changedKeys = new Set<string>();
  const before = fullEntry?.before_state ?? {};
  const after = fullEntry?.after_state ?? {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changedKeys.add(key);
    }
  }

  const actionLabel = AUDIT_ACTION_LABELS[summaryEntry.action];

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Chi tiết nhật ký thao tác"
      subtitle={`${summaryEntry.target_table} / ${summaryEntry.target_id}`}
      maxWidthClassName="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 rounded-md border border-border bg-surface p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-foreground-subtle">Hành động</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <AuditActionBadge action={summaryEntry.action} />
              {actionLabel && (
                <span className="font-medium text-foreground">
                  {actionLabel}
                </span>
              )}
            </div>
          </div>
          <div>
            <p className="text-foreground-subtle">Thời gian</p>
            <p className="mt-1 font-mono font-medium text-foreground">
              {formatDateTimeVi(summaryEntry.created_at)}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Người thực hiện</p>
            <p className="mt-1 font-medium text-foreground">
              {summaryEntry.actor_name ?? "Hệ thống"}
            </p>
            <p className="font-mono text-[11px] text-foreground-muted">
              {summaryEntry.actor_email ?? "—"}
              {fullEntry?.user_id ? ` • ${fullEntry.user_id}` : ""}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Đối tượng</p>
            <p className="mt-1 font-mono font-medium text-foreground">
              {summaryEntry.target_table} / {summaryEntry.target_id}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Địa chỉ IP</p>
            <p className="mt-1 font-mono text-foreground">
              {summaryEntry.ip_address ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Trình duyệt / Thiết bị</p>
            <p className="mt-1 truncate font-mono text-[11px] text-foreground-muted">
              {fullEntry?.user_agent ?? "—"}
            </p>
          </div>
        </div>

        {canFetchFreshDetail && !fullEntry && detailQuery.isPending ? (
          <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-6 text-xs text-foreground-muted">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Đang tải dữ liệu thay đổi (before/after)...</span>
          </div>
        ) : canFetchFreshDetail && !fullEntry && detailQuery.isError ? (
          <div className="space-y-3 rounded-md border border-status-danger/30 bg-status-danger-soft p-4 text-xs text-status-danger">
            <p>{formatAdminErrorMessage(detailQuery.error)}</p>
            <button
              type="button"
              onClick={() => void detailQuery.refetch()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        ) : !fullEntry ? (
          <p className="rounded-md border border-border bg-surface px-4 py-3 text-xs text-foreground-muted">
            Cần quyền <code className="font-mono">audit::log::read</code> để xem
            dữ liệu thay đổi before/after.
          </p>
        ) : (
          <>
            {changedKeys.size > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-foreground">
                  Các trường thay đổi
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(changedKeys).map((key) => (
                    <span
                      key={key}
                      className="rounded border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-foreground"
                    >
                      {key}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-foreground-muted">
                  Dữ liệu trước thay đổi
                </h3>
                <pre className="max-h-80 overflow-auto rounded-md border border-border bg-surface p-3.5 font-mono text-xs leading-relaxed text-foreground-secondary">
                  {fullEntry.before_state
                    ? JSON.stringify(fullEntry.before_state, null, 2)
                    : "Không có (tạo mới)"}
                </pre>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-foreground-muted">
                  Dữ liệu sau thay đổi
                </h3>
                <pre className="max-h-80 overflow-auto rounded-md border border-border bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground">
                  {fullEntry.after_state
                    ? JSON.stringify(fullEntry.after_state, null, 2)
                    : "Không có (đã xóa)"}
                </pre>
              </div>
            </div>
          </>
        )}
      </div>
    </AdminDrawer>
  );
}
