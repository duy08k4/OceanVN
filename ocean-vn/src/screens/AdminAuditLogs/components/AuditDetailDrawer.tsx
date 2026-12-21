"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { formatDateTimeVi } from "@/src/lib/format";
import { AUDIT_ACTION_LABELS } from "@/src/screens/Admin/adminConfig";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import { AuditActionBadge } from "@/src/screens/Admin/components/AdminStatusBadge";
import type { AuditLogEntry } from "@/src/types";
import { ADMIN_AUDIT_QUERY_KEYS, fetchAuditLogDetail } from "../service";

interface AuditDetailDrawerProps {
  open: boolean;
  entry: AuditLogEntry | null;
  canFetchFreshDetail?: boolean;
  onClose: () => void;
}

export default function AuditDetailDrawer({
  open,
  entry,
  canFetchFreshDetail = false,
  onClose,
}: AuditDetailDrawerProps) {
  const detailQuery = useQuery({
    queryKey: entry
      ? ADMIN_AUDIT_QUERY_KEYS.detail(entry.id)
      : ["admin", "audit-logs", "detail", "none"],
    queryFn: () => fetchAuditLogDetail(entry!.id),
    enabled: Boolean(open && entry && canFetchFreshDetail),
    initialData: entry ?? undefined,
  });

  const activeEntry = detailQuery.data ?? entry;
  if (!activeEntry) return null;

  const changedKeys = new Set<string>();
  const before = activeEntry.before_state ?? {};
  const after = activeEntry.after_state ?? {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changedKeys.add(key);
    }
  }

  const actionLabel = AUDIT_ACTION_LABELS[activeEntry.action];

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Chi tiết nhật ký thao tác"
      subtitle={`${activeEntry.target_table} / ${activeEntry.target_id}`}
      maxWidthClassName="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 rounded-md border border-border bg-surface p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-foreground-subtle">Hành động</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <AuditActionBadge action={activeEntry.action} />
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
              {formatDateTimeVi(activeEntry.created_at)}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Người thực hiện</p>
            <p className="mt-1 font-medium text-foreground">
              {activeEntry.actor_name ?? "Hệ thống"}
            </p>
            <p className="font-mono text-[11px] text-foreground-muted">
              {activeEntry.actor_email ?? "—"}
              {activeEntry.user_id ? ` • ${activeEntry.user_id}` : ""}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Đối tượng</p>
            <p className="mt-1 font-mono font-medium text-foreground">
              {activeEntry.target_table} / {activeEntry.target_id}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Địa chỉ IP</p>
            <p className="mt-1 font-mono text-foreground">
              {activeEntry.ip_address ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Trình duyệt / Thiết bị</p>
            <p className="mt-1 truncate font-mono text-[11px] text-foreground-muted">
              {activeEntry.user_agent ?? "—"}
            </p>
          </div>
        </div>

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
              {activeEntry.before_state
                ? JSON.stringify(activeEntry.before_state, null, 2)
                : "Không có (tạo mới)"}
            </pre>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-foreground-muted">
              Dữ liệu sau thay đổi
            </h3>
            <pre className="max-h-80 overflow-auto rounded-md border border-border bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground">
              {activeEntry.after_state
                ? JSON.stringify(activeEntry.after_state, null, 2)
                : "Không có (đã xóa)"}
            </pre>
          </div>
        </div>
      </div>
    </AdminDrawer>
  );
}
