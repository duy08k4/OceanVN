import React from "react";
import { Loader2 } from "lucide-react";

export default function WebsiteLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
    >
      <div className="flex items-center gap-2.5 text-sm font-medium text-foreground-muted">
        <Loader2
          className="h-4 w-4 animate-spin text-brand-sky-dark"
          aria-hidden="true"
        />
        <span>Đang tải nội dung trang...</span>
      </div>

      <div className="mt-8 space-y-6">
        <div className="h-10 w-2/3 max-w-lg animate-pulse rounded-lg bg-surface-muted" />
        <div className="h-4 w-full max-w-2xl animate-pulse rounded bg-surface-muted" />
        <div className="grid grid-cols-1 gap-6 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="overflow-hidden rounded-xl border border-border bg-background"
            >
              <div className="aspect-[4/3] w-full animate-pulse bg-surface-muted" />
              <div className="space-y-2.5 p-4">
                <div className="h-4 w-3/4 animate-pulse rounded bg-surface-muted" />
                <div className="h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
