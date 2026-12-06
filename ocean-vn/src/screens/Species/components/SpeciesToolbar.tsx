"use client";

import React, { useState } from "react";
import {
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  SPECIES_GROUP_PLACEHOLDER_OPTIONS,
  SPECIES_REGION_PLACEHOLDER_OPTIONS,
  THREATENED_SPECIES_LEVELS,
} from "@/src/config";
import { cn } from "@/src/lib/cn";
import type { SpeciesThreatenedFilter } from "@/src/types";

interface SpeciesToolbarProps {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onClearSearch: () => void;
  threatenedFilter: SpeciesThreatenedFilter;
  onThreatenedFilterChange: (nextFilter: SpeciesThreatenedFilter) => void;
  groupFilter: string;
  onGroupFilterChange: (nextValue: string) => void;
  regionFilter: string;
  onRegionFilterChange: (nextValue: string) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

export default function SpeciesToolbar({
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  onClearSearch,
  threatenedFilter,
  onThreatenedFilterChange,
  groupFilter,
  onGroupFilterChange,
  regionFilter,
  onRegionFilterChange,
  hasActiveFilters,
  onResetFilters,
}: SpeciesToolbarProps) {
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const hasDropdownFilter =
    threatenedFilter !== "all" ||
    groupFilter !== "all" ||
    regionFilter !== "all";

  return (
    <div className="sticky top-[70px] z-30 rounded-xl border border-border bg-white/95 p-3 shadow-card backdrop-blur-md sm:p-4 lg:top-[78px]">
      <form
        onSubmit={onSearchSubmit}
        className="flex items-center gap-2 sm:gap-2.5"
      >
        <label htmlFor="species-search-input" className="sr-only">
          Tìm kiếm sinh vật biển
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-steel sm:left-3.5"
            aria-hidden="true"
          />
          <input
            id="species-search-input"
            type="search"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder="Tìm tên khoa học, tên tiếng Việt, họ..."
            className="h-9 w-full rounded-md border border-border-strong bg-background pr-8 pl-9 text-sm text-foreground placeholder:text-foreground-subtle transition-colors focus:border-brand-sky focus:outline-none sm:h-10 sm:pr-9 sm:pl-10"
          />
          {searchInput && (
            <button
              type="button"
              onClick={onClearSearch}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute top-1/2 right-2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-foreground-subtle transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Nút thu gọn/mở bộ lọc trên mobile để thanh sticky luôn gọn */}
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          aria-expanded={isMobileFiltersOpen}
          aria-label="Mở bộ lọc sinh vật"
          className={cn(
            "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border transition-colors sm:hidden",
            isMobileFiltersOpen || hasDropdownFilter
              ? "border-brand-sky bg-brand-sky-soft text-brand-sky-dark"
              : "border-border-strong bg-surface text-foreground-secondary"
          )}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {hasDropdownFilter && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-brand-coral"
            />
          )}
        </button>

        <button
          type="submit"
          className="inline-flex h-9 shrink-0 items-center justify-center rounded-md bg-brand-sky px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-brand-sky-dark hover:text-white sm:h-10 sm:px-4"
        >
          <span className="sm:hidden">Tìm</span>
          <span className="hidden sm:inline">Tìm kiếm</span>
        </button>
      </form>

      {/* Hàng bộ lọc: luôn hiện trên desktop (>= sm), mở gọn khi bấm trên mobile */}
      <div
        className={cn(
          "mt-3 flex-wrap items-center justify-between gap-2.5 border-t border-border pt-3",
          isMobileFiltersOpen ? "flex" : "hidden sm:flex"
        )}
      >
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
          <div className="relative flex w-full items-center sm:w-auto">
            <ShieldAlert
              className="pointer-events-none absolute left-3 h-4 w-4 text-brand-steel"
              aria-hidden="true"
            />
            <label htmlFor="species-iucn-filter" className="sr-only">
              Lọc theo mức độ đe dọa IUCN
            </label>
            <select
              id="species-iucn-filter"
              value={threatenedFilter}
              onChange={(e) =>
                onThreatenedFilterChange(
                  e.target.value as SpeciesThreatenedFilter
                )
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background pr-8 pl-9 text-xs font-medium text-foreground transition-colors focus:border-brand-sky focus:outline-none sm:w-auto sm:text-sm"
            >
              <option value="all">Tất cả mức độ IUCN</option>
              {THREATENED_SPECIES_LEVELS.map((level) => (
                <option key={level.code} value={level.code}>
                  {level.code} — {level.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 sm:flex-none">
            <label htmlFor="species-group-filter" className="sr-only">
              Lọc theo nhóm loài
            </label>
            <select
              id="species-group-filter"
              value={groupFilter}
              onChange={(e) => onGroupFilterChange(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground-muted transition-colors focus:border-brand-sky focus:outline-none sm:w-auto sm:text-sm"
            >
              {SPECIES_GROUP_PLACEHOLDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 sm:flex-none">
            <label htmlFor="species-region-filter" className="sr-only">
              Lọc theo vùng biển
            </label>
            <select
              id="species-region-filter"
              value={regionFilter}
              onChange={(e) => onRegionFilterChange(e.target.value)}
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground-muted transition-colors focus:border-brand-sky focus:outline-none sm:w-auto sm:text-sm"
            >
              {SPECIES_REGION_PLACEHOLDER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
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
