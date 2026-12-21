import React from "react";

interface AdminPageHeaderProps {
  title: string;
  description?: string;
  meta?: string;
  actions?: React.ReactNode;
}

export default function AdminPageHeader({
  title,
  description,
  meta,
  actions,
}: AdminPageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 border-b border-border pb-4 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {title}
          </h1>
          {meta && (
            <span className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground-subtle">
              {meta}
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
