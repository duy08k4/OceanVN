"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileSearch, X } from "lucide-react";
import {
  PublicErrorNotice,
  PublicUpdatingBadge,
} from "@/src/components/PublicSectionState";
import ScrollReveal from "@/src/components/ScrollReveal";
import ScrollToTopButton from "@/src/components/ScrollToTopButton";
import {
  SPECIES_MOBILE_LAYOUT_OPTIONS,
  SPECIES_PAGE_SIZE,
  THREATENED_SPECIES_LEVELS,
} from "@/src/config";
import { cn } from "@/src/lib/cn";
import { formatPublicErrorMessage } from "@/src/lib/errorMessages";
import type {
  SpeciesMobileColumns,
  SpeciesTaxonomyFilters,
  SpeciesTaxonomyRank,
  SpeciesThreatenedFilter,
} from "@/src/types";
import ScientificName from "./components/ScientificName";
import SpeciesCard from "./components/SpeciesCard";
import SpeciesMapBanner from "./components/SpeciesMapBanner";
import SpeciesPagination from "./components/SpeciesPagination";
import SpeciesToolbar from "./components/SpeciesToolbar";
import {
  fetchPublicSpeciesGroups,
  fetchPublicSpeciesList,
  fetchPublicSpeciesSummary,
  fetchPublicThreatenedLevels,
  PUBLIC_SPECIES_QUERY_KEYS,
} from "./service";
import { SPECIES_TAXONOMY_RANKS } from "./speciesHelpers";

interface SpeciesPageProps {
  initialQuery?: string;
  initialTaxonomyFilters?: SpeciesTaxonomyFilters;
}

function buildSpeciesPageUrl(
  searchQuery: string,
  taxonomy: SpeciesTaxonomyFilters
): string {
  const params = new URLSearchParams();
  if (searchQuery.trim()) {
    params.set("q", searchQuery.trim());
  }
  for (const { key } of SPECIES_TAXONOMY_RANKS) {
    const val = taxonomy[key]?.trim();
    if (val) {
      params.set(key, val);
    }
  }
  const serialized = params.toString();
  return serialized ? `/species?${serialized}` : "/species";
}

const MOBILE_GRID_CLASS_MAP: Record<SpeciesMobileColumns, string> = {
  1: "grid-cols-1 gap-4 sm:gap-5",
  2: "grid-cols-2 gap-3 sm:gap-5",
  4: "grid-cols-4 gap-1.5 sm:gap-5",
  5: "grid-cols-5 gap-1 sm:gap-5",
};

export default function SpeciesPage({
  initialQuery = "",
  initialTaxonomyFilters = {},
}: SpeciesPageProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState(initialQuery.trim());
  const [taxonomyFilters, setTaxonomyFilters] =
    useState<SpeciesTaxonomyFilters>(initialTaxonomyFilters);
  const [threatenedFilter, setThreatenedFilter] =
    useState<SpeciesThreatenedFilter>("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [mobileColumns, setMobileColumns] = useState<SpeciesMobileColumns>(1);
  const [page, setPage] = useState(1);

  const listTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listParams = {
    page,
    limit: SPECIES_PAGE_SIZE,
    search: debouncedSearch || undefined,
    group: groupFilter,
    threatened_symbol: threatenedFilter,
    phylum: taxonomyFilters.phylum,
    class: taxonomyFilters.class,
    order: taxonomyFilters.order,
    family: taxonomyFilters.family,
    genus: taxonomyFilters.genus,
  };

  const speciesQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.list(listParams),
    queryFn: () => fetchPublicSpeciesList(listParams),
    placeholderData: (prev) => prev,
    retry: 1,
  });

  const groupsQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.groups,
    queryFn: () => fetchPublicSpeciesGroups(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const threatenedLevelsQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.threatenedLevels,
    queryFn: () => fetchPublicThreatenedLevels(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const summaryQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.summary,
    queryFn: () => fetchPublicSpeciesSummary(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const paginatedItems = speciesQuery.data?.items ?? [];
  const total = speciesQuery.data?.total ?? 0;
  const totalPages = speciesQuery.data?.total_pages ?? 1;
  const safePage = speciesQuery.data?.page ?? page;
  const groups = groupsQuery.data ?? [];
  const threatenedLevels =
    threatenedLevelsQuery.data ?? THREATENED_SPECIES_LEVELS;

  const totalDatasetCoordinates = summaryQuery.data?.coordinates_total ?? 0;
  const totalDatasetSpecies = summaryQuery.data?.species_total ?? total;
  const speciesErrorMessage = speciesQuery.isError
    ? formatPublicErrorMessage(speciesQuery.error, "danh mục sinh vật biển")
    : null;

  useEffect(() => {
    if (speciesQuery.isError && !speciesQuery.isFetching && speciesErrorMessage) {
      toast.error(speciesErrorMessage, { id: "public-species-load-error" });
    }
  }, [speciesQuery.isError, speciesQuery.isFetching, speciesErrorMessage]);

  const activeTaxonomyEntries = SPECIES_TAXONOMY_RANKS.reduce<
    Array<{ key: SpeciesTaxonomyRank; label: string; value: string }>
  >((acc, { key, label }) => {
    const val = taxonomyFilters[key]?.trim();
    if (val) acc.push({ key, label, value: val });
    return acc;
  }, []);

  const appliedQuery = debouncedSearch;
  const hasActiveFilters =
    appliedQuery !== "" ||
    threatenedFilter !== "all" ||
    groupFilter !== "all" ||
    activeTaxonomyEntries.length > 0;

  function handleRemoveTaxonomyFilter(rank: SpeciesTaxonomyRank) {
    const nextTaxonomy: SpeciesTaxonomyFilters = { ...taxonomyFilters };
    delete nextTaxonomy[rank];
    setTaxonomyFilters(nextTaxonomy);
    setPage(1);
    router.replace(buildSpeciesPageUrl(debouncedSearch, nextTaxonomy), {
      scroll: false,
    });
  }

  function handleResetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setTaxonomyFilters({});
    setThreatenedFilter("all");
    setGroupFilter("all");
    setPage(1);
    if (activeTaxonomyEntries.length > 0 || initialQuery) {
      router.replace("/species", { scroll: false });
    }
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
              className="motion-enter-up text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Dữ liệu sinh vật biển
            </h1>
            <p
              style={{ "--m-delay": "110ms" } as React.CSSProperties}
              className="motion-enter-up mt-2 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base"
            >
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
        <div
          style={{ "--m-delay": "180ms" } as React.CSSProperties}
          className="motion-enter-up"
        >
          <SpeciesMapBanner
            totalSpecies={totalDatasetSpecies}
            totalCoordinates={totalDatasetCoordinates}
          />
        </div>

        <div
          style={{ "--m-delay": "260ms" } as React.CSSProperties}
          className="motion-enter-up"
        >
          <SpeciesToolbar
          searchInput={searchInput}
          onSearchInputChange={(value) => {
            setSearchInput(value);
            setPage(1);
          }}
          onSearchSubmit={(e) => {
            e.preventDefault();
            setDebouncedSearch(searchInput.trim());
            setPage(1);
          }}
          onClearSearch={() => {
            setSearchInput("");
            setDebouncedSearch("");
            setPage(1);
          }}
          threatenedFilter={threatenedFilter}
          threatenedLevels={threatenedLevels}
          onThreatenedFilterChange={(nextFilter) => {
            setThreatenedFilter(nextFilter);
            setPage(1);
          }}
          groupFilter={groupFilter}
          groups={groups}
          onGroupFilterChange={(nextValue) => {
            setGroupFilter(nextValue);
            setPage(1);
          }}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
        />
        </div>

        {activeTaxonomyEntries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-medium text-foreground-muted">
              Đang lọc phân loại:
            </span>
            {activeTaxonomyEntries.map((entry) => (
              <span
                key={entry.key}
                className="inline-flex items-center gap-1.5 rounded-full border border-brand-sky/40 bg-brand-sky-soft px-3 py-1 font-medium text-brand-sky-dark"
              >
                <span>
                  {entry.label}:{" "}
                  {entry.key === "genus" ? (
                    <ScientificName
                      item={{ genus: null, species: entry.value }}
                    />
                  ) : (
                    entry.value
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveTaxonomyFilter(entry.key)}
                  aria-label={`Bỏ lọc ${entry.label} ${entry.value}`}
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-brand-sky/25"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}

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
                      ? "bg-brand-sky text-white shadow-2xs"
                      : "text-foreground-muted hover:text-foreground"
                  )}
                >
                  {option.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {speciesQuery.isFetching && !speciesQuery.isPending && (
              <PublicUpdatingBadge label="Đang tải danh sách..." />
            )}
            <span className="hidden font-mono text-foreground-muted sm:inline">
              Trang {safePage}/{totalPages} • Tối đa {SPECIES_PAGE_SIZE} loài/trang
            </span>
          </div>
        </div>

        {/* Lưới danh sách 120 loài/trang */}
        {speciesQuery.isPending ? (
          <div className="space-y-4">
            <PublicUpdatingBadge label="Đang tải dữ liệu sinh vật biển..." />
            <div
              className={cn(
                "grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
                MOBILE_GRID_CLASS_MAP[mobileColumns]
              )}
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="overflow-hidden rounded-xl border border-border bg-background"
                >
                  <div className="aspect-[4/3] w-full animate-pulse bg-surface-muted" />
                  <div className="space-y-2 p-3.5">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-surface-muted" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : speciesQuery.isError && paginatedItems.length === 0 ? (
          <PublicErrorNotice
            title="Không thể tải danh mục sinh vật biển"
            message={
              speciesErrorMessage ??
              "Kết nối tới máy chủ đang gián đoạn. Vui lòng thử lại sau."
            }
            isRetrying={speciesQuery.isFetching}
            onRetry={() => void speciesQuery.refetch()}
          />
        ) : total === 0 ? (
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
                className="motion-btn mt-5 inline-flex items-center rounded-md bg-brand-sky px-4 py-2 text-sm font-semibold text-white hover:bg-brand-sky-dark"
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div key={safePage} className="space-y-4">
            {speciesQuery.isError && speciesErrorMessage && (
              <PublicErrorNotice
                compact
                title="Không thể cập nhật dữ liệu mới"
                message={speciesErrorMessage}
                isRetrying={speciesQuery.isFetching}
                onRetry={() => void speciesQuery.refetch()}
              />
            )}
            <div
              className={cn(
                "grid transition-opacity duration-150 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
                MOBILE_GRID_CLASS_MAP[mobileColumns],
                speciesQuery.isFetching && !speciesQuery.isPending && "pointer-events-none opacity-60"
              )}
            >
              {paginatedItems.map((item, idx) => (
                <ScrollReveal
                  key={item.id}
                  delayMs={(idx % 4) * 90}
                  distance="md"
                  className="flex flex-col"
                >
                  <SpeciesCard
                    item={item}
                    mobileColumns={mobileColumns}
                    threatenedLevels={threatenedLevels}
                  />
                </ScrollReveal>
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
