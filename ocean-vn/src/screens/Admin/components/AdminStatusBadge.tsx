import React from "react";
import { cn } from "@/src/lib/cn";
import type { AccountStatus, UserRole } from "@/src/types";

const ROLE_META: Record<
  UserRole,
  { label: string; dotClassName: string; textClassName: string }
> = {
  superadmin: {
    label: "Superadmin",
    dotClassName: "bg-brand-coral",
    textClassName: "text-foreground",
  },
  operator: {
    label: "Operator",
    dotClassName: "bg-brand-sky",
    textClassName: "text-foreground",
  },
  user: {
    label: "User",
    dotClassName: "bg-foreground-subtle",
    textClassName: "text-foreground-muted",
  },
};

const STATUS_META: Record<
  AccountStatus,
  { label: string; dotClassName: string; textClassName: string }
> = {
  active: {
    label: "Hoạt động",
    dotClassName: "bg-status-safe",
    textClassName: "text-foreground-secondary",
  },
  pending_verification: {
    label: "Chờ xác thực",
    dotClassName: "bg-status-warning",
    textClassName: "text-status-warning",
  },
  blocked: {
    label: "Đã khóa",
    dotClassName: "bg-status-danger",
    textClassName: "text-status-danger",
  },
};

function getAuditActionStyle(action: string): string {
  if (action.includes("delete")) {
    return "border-status-danger/25 bg-status-danger-soft text-status-danger";
  }
  if (action.includes("create") || action.includes("register")) {
    return "border-status-safe/25 bg-status-safe-soft text-status-safe";
  }
  if (action.includes("status") || action.includes("role") || action.includes("assign")) {
    return "border-status-warning/25 bg-status-warning-soft text-status-warning";
  }
  return "border-border bg-surface text-foreground-secondary";
}

export function RoleBadge({ role }: { role: UserRole | null }) {
  const safeRole: UserRole = role ?? "user";
  const meta = ROLE_META[safeRole];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium",
        meta.textClassName
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", meta.dotClassName)}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function AccountStatusBadge({
  status,
}: {
  status: AccountStatus | null;
}) {
  if (!status) {
    return <span className="text-xs text-foreground-subtle">—</span>;
  }
  const meta = STATUS_META[status];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium",
        meta.textClassName
      )}
    >
      <span
        className={cn("h-1.5 w-1.5 rounded-full", meta.dotClassName)}
        aria-hidden="true"
      />
      <span>{meta.label}</span>
    </span>
  );
}

export function AuditActionBadge({ action }: { action: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-medium",
        getAuditActionStyle(action)
      )}
    >
      {action}
    </span>
  );
}
