"use client";

import React, { useMemo, useRef, useState } from "react";
import { FileSearch } from "lucide-react";
import ScrollToTopButton from "@/src/components/ScrollToTopButton";
import {
  SPECIES_MOBILE_LAYOUT_OPTIONS,
  SPECIES_PAGE_SIZE,
} from "@/src/config";
import { cn } from "@/src/lib/cn";
import type {
  Species,
  SpeciesMobileColumns,
  SpeciesThreatenedFilter,
} from "@/src/types";
import { MOCK_SPECIES } from "./speciesData";
import { filterSpeciesList } from "./speciesHelpers";
import SpeciesCard from "./components/SpeciesCard";
import SpeciesMapBanner from "./components/SpeciesMapBanner";
import SpeciesPagination from "./components/SpeciesPagination";
import SpeciesToolbar from "./components/SpeciesToolbar";

interface SpeciesPageProps {
  speciesList?: Species[];
  initialQuery?: string;
}

const MOBILE_GRID_CLASS_MAP: Record<SpeciesMobileColumns, string> = {
  1: "grid-cols-1 gap-4 sm:gap-5",
  2: "grid-cols-2 gap-3 sm:gap-5",
  4: "grid-cols-4 gap-1.5 sm:gap-5",
  5: "grid-cols-5 gap-1 sm:gap-5",
};

export default function SpeciesPage({
  speciesList = MOCK_SPECIES,
  initialQuery = "",
}: SpeciesPageProps) {
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [threatenedFilter, setThreatenedFilter] =
    useState<SpeciesThreatenedFilter>("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [regionFilter, setRegionFilter] = useState("all");
  const [mobileColumns, setMobileColumns] = useState<SpeciesMobileColumns>(1);
  const [page, setPage] = useState(1);

  const listTopRef = useRef<HTMLDivElement | null>(null);

  const totalDatasetCoordinates = useMemo(
    () =>
      speciesList.reduce((sum, item) => sum + item.coordinates.length, 0),
    [speciesList]
  );

  const { paginatedItems, total, totalPages, safePage } = useMemo(() => {
    const matched = filterSpeciesList(speciesList, {
      query: searchInput,
      threatenedFilter,
      groupFilter,
    });

    const computedTotal = matched.length;
    const computedTotalPages = Math.max(
      1,
      Math.ceil(computedTotal / SPECIES_PAGE_SIZE)
    );
    const currentPage = Math.min(Math.max(1, page), computedTotalPages);
    const startIndex = (currentPage - 1) * SPECIES_PAGE_SIZE;

    return {
      paginatedItems: matched.slice(startIndex, startIndex + SPECIES_PAGE_SIZE),
      total: computedTotal,
      totalPages: computedTotalPages,
      safePage: currentPage,
    };
  }, [groupFilter, page, searchInput, speciesList, threatenedFilter]);

  const appliedQuery = searchInput.trim();
  const hasActiveFilters =
    appliedQuery !== "" ||
    threatenedFilter !== "all" ||
    groupFilter !== "all" ||
    regionFilter !== "all";

  function handleResetFilters() {
    setSearchInput("");
    setThreatenedFilter("all");
    setGroupFilter("all");
    setRegionFilter("all");
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="bg-background text-foreground">
      {/* Header giới thiệu trang Dữ liệu sinh vật */}
      <section
        aria-labelledby="species-page-heading"
        className="border-b border-border bg-background py-10 sm:py-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl border-l-4 border-brand-sky pl-4">
            <h1
              id="species-page-heading"
              className="text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Dữ liệu sinh vật biển
            </h1>
            <p className="mt-2 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
              Tra cứu danh mục các loài sinh vật biển Việt&nbsp;Nam theo tên khoa
              học, tên phổ thông và mức độ đe dọa theo chuẩn&nbsp;IUCN.
            </p>
          </div>
        </div>
      </section>

      {/* Banner kêu gọi mở trang Bản đồ phân bố + Thanh tìm kiếm & Danh sách */}
      <section
        ref={listTopRef}
        aria-label="Danh sách sinh vật biển"
        className="mx-auto max-w-7xl scroll-mt-[84px] space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:pb-16"
      >
        <SpeciesMapBanner
          totalSpecies={speciesList.length}
          totalCoordinates={totalDatasetCoordinates}
        />

        <SpeciesToolbar
          searchInput={searchInput}
          onSearchInputChange={(value) => {
            setSearchInput(value);
            setPage(1);
          }}
          onSearchSubmit={(e) => {
            e.preventDefault();
            setPage(1);
          }}
          onClearSearch={() => {
            setSearchInput("");
            setPage(1);
          }}
          threatenedFilter={threatenedFilter}
          onThreatenedFilterChange={(nextFilter) => {
            setThreatenedFilter(nextFilter);
            setPage(1);
          }}
          groupFilter={groupFilter}
          onGroupFilterChange={(nextValue) => {
            setGroupFilter(nextValue);
            setPage(1);
          }}
          regionFilter={regionFilter}
          onRegionFilterChange={(nextValue) => {
            setRegionFilter(nextValue);
            setPage(1);
          }}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
        />

        {/* Dòng trạng thái kết quả + Bộ chọn chế độ hiển thị trên điện thoại */}
        <div
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-muted"
        >
          <span>
            Tìm thấy{" "}
            <strong className="font-mono font-semibold text-foreground">
              {total}
            </strong>{" "}
            loài sinh vật
            {appliedQuery ? (
              <>
                {" "}
                cho từ khóa{" "}
                <span className="font-medium text-foreground">
                  &ldquo;{appliedQuery}&rdquo;
                </span>
              </>
            ) : null}
          </span>

          {/* Bộ chọn 4 chế độ hiển thị chỉ hiện trên điện thoại (< sm) */}
          <div
            role="group"
            aria-label="Chế độ hiển thị lưới trên điện thoại"
            className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5 sm:hidden"
          >
            {SPECIES_MOBILE_LAYOUT_OPTIONS.map((option) => {
              const isActive = mobileColumns === option.columns;
              return (
                <button
                  key={option.columns}
                  type="button"
                  title={option.label}
                  aria-label={option.label}
                  aria-pressed={isActive}
                  onClick={() => setMobileColumns(option.columns)}
                  className={cn(
                    "rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors",
                    isActive
                      ? "bg-brand-sky text-foreground shadow-2xs"
                      : "text-foreground-muted hover:text-foreground"
                  )}
                >
                  {option.shortLabel}
                </button>
              );
            })}
          </div>

          <span className="hidden font-mono text-foreground-muted sm:inline">
            Trang {safePage}/{totalPages} • Tối đa {SPECIES_PAGE_SIZE} loài/trang
          </span>
        </div>

        {/* Lưới danh sách 60 loài/trang */}
        {total === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface px-6 py-16 text-center">
            <FileSearch
              className="h-10 w-10 text-foreground-subtle"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold text-foreground">
              Không tìm thấy loài phù hợp
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-foreground-muted">
              Thử thay đổi từ khóa tìm kiếm hoặc chọn mức độ đe dọa IUCN khác.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 inline-flex items-center rounded-md bg-brand-sky px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-brand-sky-dark hover:text-white"
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div>
            <div
              className={cn(
                "grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
                MOBILE_GRID_CLASS_MAP[mobileColumns]
              )}
            >
              {paginatedItems.map((item) => (
                <SpeciesCard
                  key={item.id}
                  item={item}
                  mobileColumns={mobileColumns}
                />
              ))}
            </div>

            <SpeciesPagination
              page={safePage}
              pageSize={SPECIES_PAGE_SIZE}
              total={total}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </section>

      {/* Nút tròn quay lại đầu trang tương phản cao kèm vòng tiến độ cuộn */}
      <ScrollToTopButton className="fixed right-4 bottom-5 z-40 sm:right-6 sm:bottom-6" />
    </div>
  );
}
