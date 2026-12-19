"use client";

import React from "react";
import { formatDateTimeVi } from "@/src/lib/format";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import { AuditActionBadge } from "@/src/screens/Admin/components/AdminStatusBadge";
import type { AuditLogEntry } from "@/src/types";

interface AuditDetailDrawerProps {
  open: boolean;
  entry: AuditLogEntry | null;
  onClose: () => void;
}

export default function AuditDetailDrawer({
  open,
  entry,
  onClose,
}: AuditDetailDrawerProps) {
  if (!entry) return null;

  const changedKeys = new Set<string>();
  const before = entry.before_state ?? {};
  const after = entry.after_state ?? {};
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      changedKeys.add(key);
    }
  }

  return (
    <AdminDrawer
      open={open}
      onClose={onClose}
      title="Chi tiết nhật ký thao tác"
      subtitle={`${entry.target_table} / ${entry.target_id}`}
      maxWidthClassName="max-w-3xl"
    >
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 rounded-md border border-border bg-surface p-4 text-xs sm:grid-cols-2">
          <div>
            <p className="text-foreground-subtle">Hành động</p>
            <div className="mt-1">
              <AuditActionBadge action={entry.action} />
            </div>
          </div>
          <div>
            <p className="text-foreground-subtle">Thời gian</p>
            <p className="mt-1 font-mono font-medium text-foreground">
              {formatDateTimeVi(entry.created_at)}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Người thực hiện</p>
            <p className="mt-1 font-medium text-foreground">
              {entry.actor_name ?? "Hệ thống"}
            </p>
            <p className="font-mono text-[11px] text-foreground-muted">
              {entry.actor_email ?? "—"}
              {entry.user_id ? ` • ${entry.user_id}` : ""}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Đối tượng</p>
            <p className="mt-1 font-mono font-medium text-foreground">
              {entry.target_table} / {entry.target_id}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Địa chỉ IP</p>
            <p className="mt-1 font-mono text-foreground">
              {entry.ip_address ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-foreground-subtle">Trình duyệt / Thiết bị</p>
            <p className="mt-1 truncate font-mono text-[11px] text-foreground-muted">
              {entry.user_agent ?? "—"}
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
              {entry.before_state
                ? JSON.stringify(entry.before_state, null, 2)
                : "Không có (tạo mới)"}
            </pre>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-foreground-muted">
              Dữ liệu sau thay đổi
            </h3>
            <pre className="max-h-80 overflow-auto rounded-md border border-border bg-background p-3.5 font-mono text-xs leading-relaxed text-foreground">
              {entry.after_state
                ? JSON.stringify(entry.after_state, null, 2)
                : "Không có (đã xóa)"}
            </pre>
          </div>
        </div>
      </div>
    </AdminDrawer>
  );
}
