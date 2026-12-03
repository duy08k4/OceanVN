"use client";

import React from "react";
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Calendar,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import type {
  ActivitySortOrder,
  ActivityTimeRange,
  ActivityTypeFilter,
} from "@/src/types";
import { ACTIVITY_TYPE_TABS, TIME_RANGE_OPTIONS } from "../activityUtils";

interface ActivitiesToolbarProps {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onClearSearch: () => void;
  postType: ActivityTypeFilter;
  onPostTypeChange: (nextType: ActivityTypeFilter) => void;
  timeRange: ActivityTimeRange;
  onTimeRangeChange: (nextRange: ActivityTimeRange) => void;
  sort: ActivitySortOrder;
  onSortToggle: () => void;
  countsByType: Record<ActivityTypeFilter, number>;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

export default function ActivitiesToolbar({
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  onClearSearch,
  postType,
  onPostTypeChange,
  timeRange,
  onTimeRangeChange,
  sort,
  onSortToggle,
  countsByType,
  hasActiveFilters,
  onResetFilters,
}: ActivitiesToolbarProps) {
  return (
    <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
      {/* Hàng 1: Ô tìm kiếm + Lọc thời gian + Sắp xếp */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <form
          onSubmit={onSearchSubmit}
          className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <label htmlFor="activities-search-input" className="sr-only">
            Tìm kiếm bài viết hoạt động
          </label>
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-brand-steel"
              aria-hidden="true"
            />
            <input
              id="activities-search-input"
              type="search"
              value={searchInput}
              onChange={(e) => onSearchInputChange(e.target.value)}
              placeholder="Tìm theo tiêu đề, mô tả hoặc tác giả nguồn..."
              className="h-10 w-full rounded-md border border-border-strong bg-background pr-9 pl-10 text-sm text-foreground placeholder:text-foreground-subtle transition-colors focus:border-brand-sky focus:outline-none"
            />
            {searchInput && (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute top-1/2 right-2.5 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-foreground-subtle transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-md bg-brand-sky px-4 text-sm font-semibold text-foreground transition-colors hover:bg-brand-sky-dark hover:text-white"
          >
            Tìm kiếm
          </button>
        </form>

        {/* Bộ lọc thời gian đăng bài & Thứ tự sắp xếp */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex items-center">
            <Calendar
              className="pointer-events-none absolute left-3 h-4 w-4 text-brand-steel"
              aria-hidden="true"
            />
            <label htmlFor="activities-time-filter" className="sr-only">
              Lọc theo thời gian đăng bài
            </label>
            <select
              id="activities-time-filter"
              value={timeRange}
              onChange={(e) =>
                onTimeRangeChange(e.target.value as ActivityTimeRange)
              }
              className="h-10 rounded-md border border-border-strong bg-background pr-8 pl-9 text-sm font-medium text-foreground transition-colors focus:border-brand-sky focus:outline-none"
            >
              {TIME_RANGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onSortToggle}
            aria-label={
              sort === "desc"
                ? "Đang sắp xếp mới nhất, bấm để chuyển cũ nhất"
                : "Đang sắp xếp cũ nhất, bấm để chuyển mới nhất"
            }
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border-strong bg-background px-3.5 text-sm font-medium text-foreground transition-colors hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
          >
            {sort === "desc" ? (
              <>
                <ArrowDownWideNarrow
                  className="h-4 w-4 text-brand-steel"
                  aria-hidden="true"
                />
                <span>Mới nhất</span>
              </>
            ) : (
              <>
                <ArrowUpNarrowWide
                  className="h-4 w-4 text-brand-steel"
                  aria-hidden="true"
                />
                <span>Cũ nhất</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Hàng 2: Bộ lọc theo loại hoạt động */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
        <div
          role="tablist"
          aria-label="Lọc theo loại bài viết"
          className="flex flex-wrap items-center gap-1.5"
        >
          {ACTIVITY_TYPE_TABS.map((tab) => {
            const isActive = postType === tab.value;
            const count = countsByType[tab.value] ?? 0;

            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onPostTypeChange(tab.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm transition-colors",
                  isActive
                    ? "border-brand-sky/40 bg-brand-sky-soft font-semibold text-brand-sky-dark"
                    : "border-transparent bg-background text-foreground-secondary hover:border-border hover:text-foreground"
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "font-mono text-xs",
                    isActive ? "text-brand-sky-dark" : "text-foreground-subtle"
                  )}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold text-brand-coral transition-colors hover:bg-brand-coral-soft"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đặt lại bộ lọc</span>
          </button>
        )}
      </div>
    </div>
  );
}
