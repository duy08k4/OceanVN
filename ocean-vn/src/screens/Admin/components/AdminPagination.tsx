"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { buildPaginationItems } from "@/src/lib/pagination";

interface AdminPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  itemLabel: string;
  onPageChange: (nextPage: number) => void;
}

export default function AdminPagination({
  page,
  pageSize,
  total,
  itemLabel,
  onPageChange,
}: AdminPaginationProps) {
  if (total === 0) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  const items = buildPaginationItems(page, totalPages);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 sm:flex-row">
      <p className="font-mono text-xs text-foreground-muted">
        {start}–{end} / {total} {itemLabel}
      </p>

      {totalPages > 1 && (
        <nav
          aria-label={`Phân trang ${itemLabel}`}
          className="flex flex-wrap items-center justify-center gap-1"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Trang trước"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-md border text-xs transition-colors",
              page <= 1
                ? "cursor-not-allowed border-border text-foreground-subtle"
                : "border-border bg-background text-foreground hover:bg-surface-muted"
            )}
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {items.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`e-${idx}`}
                className="px-1.5 font-mono text-xs text-foreground-subtle"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                aria-current={item === page ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 font-mono text-xs transition-colors",
                  item === page
                    ? "border-foreground bg-foreground font-semibold text-background"
                    : "border-border bg-background text-foreground-secondary hover:bg-surface-muted"
                )}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Trang sau"
            className={cn(
              "inline-flex h-8 w-8 items-center justify-center rounded-md border text-xs transition-colors",
              page >= totalPages
                ? "cursor-not-allowed border-border text-foreground-subtle"
                : "border-border bg-background text-foreground hover:bg-surface-muted"
            )}
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
