"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/src/lib/cn";

interface ActivitiesPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

function buildPageList(currentPage: number, totalPages: number): (number | "ellipsis")[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages: (number | "ellipsis")[] = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) {
    pages.push("ellipsis");
  }
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < totalPages - 1) {
    pages.push("ellipsis");
  }
  pages.push(totalPages);

  return pages;
}

export default function ActivitiesPagination({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
}: ActivitiesPaginationProps) {
  if (total === 0) return null;

  const startItem = (page - 1) * pageSize + 1;
  const endItem = Math.min(page * pageSize, total);
  const pageList = buildPageList(page, totalPages);

  return (
    <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
      <p className="font-mono text-xs text-foreground-muted">
        Hiển thị {startItem}–{endItem} / {total} bài viết
      </p>

      {totalPages > 1 && (
        <nav
          aria-label="Phân trang hoạt động"
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className={cn(
              "inline-flex h-9 items-center gap-1 rounded-md border px-3 text-sm font-medium transition-colors",
              page <= 1
                ? "cursor-not-allowed border-border bg-surface text-foreground-subtle"
                : "border-border-strong bg-background text-foreground hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
            )}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            <span>Trước</span>
          </button>

          {pageList.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`ellipsis-${idx}`}
                aria-hidden="true"
                className="px-2 font-mono text-sm text-foreground-subtle"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === page ? "page" : undefined}
                onClick={() => onPageChange(item)}
                className={cn(
                  "inline-flex h-9 min-w-9 items-center justify-center rounded-md border px-2.5 font-mono text-sm font-medium transition-colors",
                  item === page
                    ? "border-brand-sky bg-brand-sky font-semibold text-foreground"
                    : "border-border bg-background text-foreground-secondary hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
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
            className={cn(
              "inline-flex h-9 items-center gap-1 rounded-md border px-3 text-sm font-medium transition-colors",
              page >= totalPages
                ? "cursor-not-allowed border-border bg-surface text-foreground-subtle"
                : "border-border-strong bg-background text-foreground hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
            )}
          >
            <span>Sau</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
