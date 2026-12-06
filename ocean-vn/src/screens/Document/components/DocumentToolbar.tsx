"use client";

import React, { useState } from "react";
import {
  ArrowDownUp,
  Calendar,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  DOCUMENT_SORT_OPTIONS,
  DOCUMENT_YEAR_PERIOD_OPTIONS,
} from "@/src/config";
import { cn } from "@/src/lib/cn";
import type { DocumentSortOption, DocumentYearPeriod } from "@/src/types";

interface DocumentToolbarProps {
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  onSearchSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onClearSearch: () => void;
  localityFilter: string;
  localities: string[];
  onLocalityFilterChange: (nextLocality: string) => void;
  yearPeriod: DocumentYearPeriod;
  onYearPeriodChange: (nextPeriod: DocumentYearPeriod) => void;
  sort: DocumentSortOption;
  onSortChange: (nextSort: DocumentSortOption) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

export default function DocumentToolbar({
  searchInput,
  onSearchInputChange,
  onSearchSubmit,
  onClearSearch,
  localityFilter,
  localities,
  onLocalityFilterChange,
  yearPeriod,
  onYearPeriodChange,
  sort,
  onSortChange,
  hasActiveFilters,
  onResetFilters,
}: DocumentToolbarProps) {
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  const hasDropdownFilter =
    localityFilter !== "all" || yearPeriod !== "all" || sort !== "year-desc";

  return (
    <div className="sticky top-[70px] z-30 rounded-xl border border-border bg-white/95 p-3 shadow-card backdrop-blur-md sm:p-4 lg:top-[78px]">
      <form
        onSubmit={onSearchSubmit}
        className="flex items-center gap-2 sm:gap-2.5"
      >
        <label htmlFor="document-search-input" className="sr-only">
          Tìm kiếm tài liệu khoa học biển
        </label>
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-steel sm:left-3.5"
            aria-hidden="true"
          />
          <input
            id="document-search-input"
            type="search"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder="Tìm tên tài liệu, tác giả, vùng biển hoặc từ khóa trong tóm tắt..."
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

        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen((prev) => !prev)}
          aria-expanded={isMobileFiltersOpen}
          aria-label="Mở bộ lọc tài liệu"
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

      {/* Hàng bộ lọc: Vùng nghiên cứu, Mốc năm phát hành & Sắp xếp */}
      <div
        className={cn(
          "mt-3 flex-wrap items-center justify-between gap-2.5 border-t border-border pt-3",
          isMobileFiltersOpen ? "flex" : "hidden sm:flex"
        )}
      >
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
          {/* Lọc vùng nghiên cứu (locality) */}
          <div className="relative flex w-full items-center sm:w-auto">
            <MapPin
              className="pointer-events-none absolute left-3 h-4 w-4 text-brand-steel"
              aria-hidden="true"
            />
            <label htmlFor="document-locality-filter" className="sr-only">
              Lọc theo vùng nghiên cứu
            </label>
            <select
              id="document-locality-filter"
              value={localityFilter}
              onChange={(e) => onLocalityFilterChange(e.target.value)}
              className="h-9 w-full rounded-md border border-border-strong bg-background pr-8 pl-9 text-xs font-medium text-foreground transition-colors focus:border-brand-sky focus:outline-none sm:w-auto sm:text-sm"
            >
              <option value="all">Tất cả vùng nghiên cứu</option>
              {localities.map((locality) => (
                <option key={locality} value={locality}>
                  {locality}
                </option>
              ))}
            </select>
          </div>

          {/* Lọc năm phát hành (release_year) */}
          <div className="relative flex flex-1 items-center sm:flex-none">
            <Calendar
              className="pointer-events-none absolute left-3 h-4 w-4 text-brand-steel"
              aria-hidden="true"
            />
            <label htmlFor="document-year-filter" className="sr-only">
              Lọc theo năm phát hành
            </label>
            <select
              id="document-year-filter"
              value={yearPeriod}
              onChange={(e) =>
                onYearPeriodChange(e.target.value as DocumentYearPeriod)
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background pr-8 pl-9 text-xs font-medium text-foreground transition-colors focus:border-brand-sky focus:outline-none sm:w-auto sm:text-sm"
            >
              {DOCUMENT_YEAR_PERIOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sắp xếp */}
          <div className="relative flex flex-1 items-center sm:flex-none">
            <ArrowDownUp
              className="pointer-events-none absolute left-3 h-4 w-4 text-brand-steel"
              aria-hidden="true"
            />
            <label htmlFor="document-sort-select" className="sr-only">
              Sắp xếp tài liệu
            </label>
            <select
              id="document-sort-select"
              value={sort}
              onChange={(e) =>
                onSortChange(e.target.value as DocumentSortOption)
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background pr-8 pl-9 text-xs font-medium text-foreground transition-colors focus:border-brand-sky focus:outline-none sm:w-auto sm:text-sm"
            >
              {DOCUMENT_SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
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
