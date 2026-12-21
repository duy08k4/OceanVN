import React from "react";
import { Loader2 } from "lucide-react";

interface AdminPageHeaderProps {
  title: string;
  description?: string;
  meta?: string;
  isUpdating?: boolean;
  actions?: React.ReactNode;
}

export default function AdminPageHeader({
  title,
  description,
  meta,
  isUpdating = false,
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {title}
          </h1>
          {meta && (
            <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground-subtle">
              {meta}
            </span>
          )}
          {isUpdating && (
            <span
              aria-live="polite"
              className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-foreground-muted"
            >
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              <span>Đang tải...</span>
            </span>
          )}
        </div>
        {description && (
          <p className="text-[13px] leading-relaxed text-foreground-muted">
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
