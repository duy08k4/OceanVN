"use client";

import React, { memo, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import ScrollToTopButton from "@/src/components/ScrollToTopButton";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { cn } from "@/src/lib/cn";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import {
  getPrimaryCommonName,
  getPrimaryThumbnail,
  getScientificName,
  getThreatenedLevel,
  isLightHexColor,
} from "@/src/screens/Species/speciesHelpers";
import type {
  SpeciesMapItem,
  SpeciesThreatenedFilter,
  ThreatenedSpeciesLevel,
} from "@/src/types";
import MobileBottomSheet, { type BottomSheetSnap } from "./MobileBottomSheet";

const RESULT_BATCH_SIZE = 35;

interface SpeciesMapSidebarProps {
  filteredSpecies: SpeciesMapItem[];
  totalCoordinates: number;
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  searchInput: string;
  onSearchInputChange: (value: string) => void;
  threatenedFilter: SpeciesThreatenedFilter;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  onThreatenedFilterChange: (nextFilter: SpeciesThreatenedFilter) => void;
  groupFilter: string;
  groups: string[];
  onGroupFilterChange: (nextValue: string) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  selectedSpeciesId: string | null;
  hasSelectedSpecies: boolean;
  mobileSheetSnap: BottomSheetSnap;
  onMobileSheetSnapChange: (nextSnap: BottomSheetSnap) => void;
  onSelectSpeciesFromList: (item: SpeciesMapItem) => void;
}

const SpeciesResultList = memo(function SpeciesResultList({
  items,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  selectedSpeciesId,
  threatenedLevels,
  onSelect,
}: {
  items: SpeciesMapItem[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
  selectedSpeciesId: string | null;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  onSelect: (item: SpeciesMapItem) => void;
}) {
  const [limitState, setLimitState] = useState<{
    sourceItems: SpeciesMapItem[];
    limit: number;
  }>({ sourceItems: items, limit: RESULT_BATCH_SIZE });
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const effectiveLimit =
    limitState.sourceItems === items ? limitState.limit : RESULT_BATCH_SIZE;
  const hasMore = effectiveLimit < items.length;
  const visibleItems = hasMore ? items.slice(0, effectiveLimit) : items;

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLimitState((prev) => {
            const base =
              prev.sourceItems === items ? prev.limit : RESULT_BATCH_SIZE;
            if (base >= items.length) return prev;
            return {
              sourceItems: items,
              limit: Math.min(items.length, base + RESULT_BATCH_SIZE),
            };
          });
        }
      },
      { rootMargin: "120px" }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, items]);

  if (isLoading) {
    return (
      <div className="space-y-3 p-3">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-brand-sky-dark"
            aria-hidden="true"
          />
          <span>Đang tải danh sách sinh vật trên bản đồ...</span>
        </div>
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="flex items-start gap-3 py-1.5">
            <div className="h-14 w-16 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 animate-pulse rounded bg-surface-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (isError && items.length === 0) {
    return (
      <div className="m-3 rounded-lg border border-status-danger/30 bg-status-danger-soft p-4 text-center text-xs text-status-danger">
        <AlertCircle className="mx-auto h-5 w-5" aria-hidden="true" />
        <p className="mt-2 font-medium text-foreground">
          Không thể tải danh sách loài
        </p>
        <p className="mt-1 text-foreground-muted">
          {errorMessage ?? "Vui lòng kiểm tra kết nối mạng và thử lại."}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 inline-flex items-center gap-1 rounded border border-border-strong bg-background px-3 py-1.5 font-semibold text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        )}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="px-4 py-10 text-center">
        <p className="text-sm font-semibold text-foreground">
          Không tìm thấy loài phù hợp
        </p>
        <p className="mt-1 text-xs text-foreground-muted">
          Thử từ khóa khác hoặc đặt lại bộ lọc.
        </p>
      </div>
    );
  }

  return (
    <div>
      <ul className="divide-y divide-border">
        {visibleItems.map((item) => {
        const scientificName = getScientificName(item);
        const commonName = getPrimaryCommonName(item);
        const thumb = getPrimaryThumbnail(item);
        const level = getThreatenedLevel(
          item.threatened_symbol,
          threatenedLevels
        );
        const isLight = isLightHexColor(level.hex);
        const isSelected = selectedSpeciesId === item.id;

        return (
          <li
            key={item.id}
            className="[contain-intrinsic-size:auto_80px] [content-visibility:auto]"
          >
            <button
              type="button"
              onClick={() => onSelect(item)}
              className={cn(
                "flex w-full touch-manipulation items-start gap-3 border-l-2 p-3 text-left transition-colors",
                isSelected
                  ? "border-brand-sky bg-brand-sky-soft/75"
                  : "border-transparent hover:bg-surface"
              )}
            >
              <div className="relative h-14 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-muted">
                <MediaPlaceholder
                  imageUrl={thumb?.thumbnail}
                  alt={thumb?.description ?? scientificName}
                  aspectHint="4:3"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="truncate font-sans text-sm font-semibold text-foreground">
                    <ScientificName item={item} />
                  </p>
                  <span
                    style={{
                      backgroundColor: level.hex,
                      color: isLight ? "#0f172a" : "#ffffff",
                    }}
                    className={cn(
                      "shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none",
                      isLight ? "border-border-strong" : "border-black/15"
                    )}
                  >
                    {level.code}
                  </span>
                </div>

                {commonName && (
                  <p className="mt-0.5 truncate text-xs text-foreground-secondary">
                    {commonName}
                  </p>
                )}

                <div className="mt-1 flex items-center gap-2 text-[11px] text-foreground-muted">
                  {item.group && <span>{item.group}</span>}
                  <span className="inline-flex items-center gap-1 font-mono text-brand-steel-dark">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    <span>{item.coordinates.length} điểm</span>
                  </span>
                </div>
              </div>
            </button>
          </li>
        );
      })}
      </ul>

      {hasMore && (
        <div
          ref={sentinelRef}
          className="flex flex-col items-center gap-2 border-t border-border bg-surface/50 px-4 py-3 text-center"
        >
          <span className="font-mono text-[11px] text-foreground-muted">
            Đang hiển thị {visibleItems.length} / {items.length} loài
          </span>
          <button
            type="button"
            onClick={() =>
              setLimitState({
                sourceItems: items,
                limit: Math.min(items.length, effectiveLimit + RESULT_BATCH_SIZE),
              })
            }
            className="rounded-md border border-border-strong bg-background px-3 py-1 text-xs font-semibold text-brand-steel-dark transition-colors hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
          >
            Tải thêm loài
          </button>
        </div>
      )}
    </div>
  );
});

export default function SpeciesMapSidebar({
  filteredSpecies,
  totalCoordinates,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
  searchInput,
  onSearchInputChange,
  threatenedFilter,
  threatenedLevels = THREATENED_SPECIES_LEVELS,
  onThreatenedFilterChange,
  groupFilter,
  groups,
  onGroupFilterChange,
  hasActiveFilters,
  onResetFilters,
  selectedSpeciesId,
  hasSelectedSpecies,
  mobileSheetSnap,
  onMobileSheetSnapChange,
  onSelectSpeciesFromList,
}: SpeciesMapSidebarProps) {
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [isDesktopListOpen, setIsDesktopListOpen] = useState(true);
  const desktopListScrollRef = useRef<HTMLDivElement | null>(null);

  const filterBlock = isFilterOpen ? (
    <div className="space-y-2.5 border-t border-border p-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div>
          <label
            htmlFor="map-iucn-filter"
            className="mb-1 block text-[11px] font-semibold text-foreground-muted"
          >
            Mức độ IUCN
          </label>
          <select
            id="map-iucn-filter"
            value={threatenedFilter}
            onChange={(e) =>
              onThreatenedFilterChange(
                e.target.value as SpeciesThreatenedFilter
              )
            }
            className="h-9 w-full rounded-md border border-border-strong bg-background px-2 text-xs text-foreground focus:border-brand-sky focus:outline-none sm:h-8"
          >
            <option value="all">Tất cả mức độ</option>
            {(threatenedLevels.length > 0
              ? threatenedLevels
              : THREATENED_SPECIES_LEVELS
            ).map((level) => (
              <option key={level.code} value={level.code}>
                {level.code} — {level.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="map-group-filter"
            className="mb-1 block text-[11px] font-semibold text-foreground-muted"
          >
            Nhóm loài
          </label>
          <select
            id="map-group-filter"
            value={groupFilter}
            onChange={(e) => onGroupFilterChange(e.target.value)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-2 text-xs text-foreground focus:border-brand-sky focus:outline-none sm:h-8"
          >
            <option value="all">Tất cả nhóm loài</option>
            {groups.map((grp) => (
              <option key={grp} value={grp}>
                {grp}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onResetFilters}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-coral hover:underline"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          <span>Đặt lại bộ lọc</span>
        </button>
      )}
    </div>
  ) : null;

  const mobileHeader = (
    <div>
      <div className="flex items-center justify-between gap-2 px-3 pt-0.5 pb-1.5">
        <div className="inline-flex items-center gap-1.5">
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
              <Loader2 className="h-3 w-3 animate-spin text-brand-sky-dark" aria-hidden="true" />
              <span>Đang tải dữ liệu...</span>
            </span>
          ) : (
            <>
              <span className="font-mono text-xs font-semibold text-foreground">
                {filteredSpecies.length} loài
              </span>
              <span className="text-xs text-foreground-muted">
                • {totalCoordinates} tọa độ
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() =>
            onMobileSheetSnapChange(
              mobileSheetSnap === "peek" ? "half" : "peek"
            )
          }
          className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-brand-steel-dark"
        >
          <span>{mobileSheetSnap === "peek" ? "Xem danh sách" : "Thu gọn"}</span>
          {mobileSheetSnap === "peek" ? (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="flex items-center gap-1.5 px-3 pb-2.5">
        <div className="relative flex-1">
          <label htmlFor="mobile-map-species-search" className="sr-only">
            Tìm loài trên bản đồ
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-brand-steel"
            aria-hidden="true"
          />
          <input
            id="mobile-map-species-search"
            type="search"
            value={searchInput}
            onFocus={() => {
              if (mobileSheetSnap === "peek") {
                onMobileSheetSnapChange("half");
              }
            }}
            onChange={(e) => {
              onSearchInputChange(e.target.value);
              if (mobileSheetSnap === "peek") {
                onMobileSheetSnapChange("half");
              }
            }}
            placeholder="Tìm tên khoa học, tên loài..."
            className="h-10 w-full rounded-xl border border-border bg-surface-muted/70 pr-8 pl-9 text-sm text-foreground placeholder:text-foreground-subtle focus:border-brand-sky focus:bg-background focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchInputChange("")}
              aria-label="Xóa từ khóa"
              className="absolute top-1/2 right-2 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-foreground-subtle"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setIsFilterOpen((prev) => !prev);
            if (mobileSheetSnap === "peek") {
              onMobileSheetSnapChange("half");
            }
          }}
          aria-expanded={isFilterOpen}
          aria-label="Bộ lọc bản đồ"
          className={cn(
            "relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors",
            isFilterOpen || hasActiveFilters
              ? "border-brand-sky bg-brand-sky-soft text-brand-sky-dark"
              : "border-border bg-surface text-foreground-secondary"
          )}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          {hasActiveFilters && (
            <span
              aria-hidden="true"
              className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full bg-brand-coral"
            />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* MOBILE (< sm): Pill thương hiệu + quay lại gọn ở góc trên trái */}
      <div className="pointer-events-none absolute top-3 left-3 z-20 flex items-center gap-2 sm:hidden">
        <Link
          href="/"
          aria-label="Về trang chủ SVBVN"
          className="pointer-events-auto inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-background/95 px-3 shadow-elevated"
        >
          <Image
            src="/OceanVN.png"
            alt="Logo SVBVN"
            width={20}
            height={20}
            className="h-5 w-5 shrink-0 object-contain"
          />
          <span className="text-xs font-bold tracking-wide text-foreground uppercase">
            SVBVN
          </span>
        </Link>

        <Link
          href="/species"
          className="pointer-events-auto inline-flex h-9 items-center gap-1 rounded-full border border-border bg-background/95 px-3 text-xs font-semibold text-foreground-secondary shadow-elevated"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Danh sách</span>
        </Link>
      </div>

      {/* MOBILE (< sm): Bottom Sheet giữ mount cố định để đóng/mở chi tiết loài tức thì */}
      <MobileBottomSheet
        snap={mobileSheetSnap}
        onSnapChange={onMobileSheetSnapChange}
        allowedSnaps={["peek", "low", "half", "high", "full"]}
        isHidden={hasSelectedSpecies}
        peekHeightPx={110}
        header={mobileHeader}
        ariaLabel="Tìm kiếm và danh sách sinh vật trên điện thoại"
        zIndexClassName="z-20"
      >
        {filterBlock}
        <SpeciesResultList
          items={filteredSpecies}
          isLoading={isLoading}
          isError={isError}
          errorMessage={errorMessage}
          onRetry={onRetry}
          selectedSpeciesId={selectedSpeciesId}
          threatenedLevels={threatenedLevels}
          onSelect={onSelectSpeciesFromList}
        />
      </MobileBottomSheet>

      {/* DESKTOP (>= sm): Thanh bên trái cố định như Google Maps */}
      <aside
        aria-label="Tìm kiếm và danh sách sinh vật trên bản đồ"
        className="pointer-events-none absolute top-4 bottom-4 left-4 z-20 hidden w-[360px] flex-col gap-2.5 sm:flex"
      >
        <div className="pointer-events-auto rounded-xl border border-border bg-background shadow-elevated">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-md py-0.5 pr-1 transition-opacity hover:opacity-85"
            >
              <Image
                src="/OceanVN.png"
                alt="Logo SVBVN"
                width={24}
                height={24}
                className="h-6 w-6 shrink-0 object-contain"
              />
              <span className="text-xs font-bold tracking-wide text-foreground uppercase">
                SVBVN
              </span>
              <span className="text-[11px] font-medium text-brand-steel">
                • Bản đồ
              </span>
            </Link>

            <Link
              href="/species"
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-[11px] font-semibold text-foreground-secondary transition-colors hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
            >
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              <span>Danh sách</span>
            </Link>
          </div>

          <div className="flex items-center gap-1.5 p-2">
            <div className="relative flex-1">
              <label htmlFor="desktop-map-species-search" className="sr-only">
                Tìm loài trên bản đồ
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-brand-steel"
                aria-hidden="true"
              />
              <input
                id="desktop-map-species-search"
                type="search"
                value={searchInput}
                onChange={(e) => {
                  onSearchInputChange(e.target.value);
                  setIsDesktopListOpen(true);
                }}
                placeholder="Tìm tên khoa học, tên loài..."
                className="h-9 w-full rounded-lg bg-surface-muted/70 pr-8 pl-8 text-sm text-foreground placeholder:text-foreground-subtle focus:bg-background focus:outline-none"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => onSearchInputChange("")}
                  aria-label="Xóa từ khóa"
                  className="absolute top-1/2 right-1.5 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-foreground-subtle hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsFilterOpen((prev) => !prev)}
              aria-expanded={isFilterOpen}
              aria-label="Mở bộ lọc bản đồ"
              className={cn(
                "relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
                isFilterOpen || hasActiveFilters
                  ? "border-brand-sky bg-brand-sky-soft text-brand-sky-dark"
                  : "border-transparent text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
              )}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              {hasActiveFilters && (
                <span
                  aria-hidden="true"
                  className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-brand-coral"
                />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsDesktopListOpen((prev) => !prev)}
              aria-expanded={isDesktopListOpen}
              aria-label={isDesktopListOpen ? "Thu gọn danh sách" : "Mở danh sách"}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              {isDesktopListOpen ? (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {filterBlock}
        </div>

        {isDesktopListOpen && (
          <div className="pointer-events-auto relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-elevated">
            <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-2.5">
              <span className="font-mono text-xs font-medium text-foreground-muted">
                {isLoading
                  ? "Đang tải..."
                  : `${filteredSpecies.length} loài • ${totalCoordinates} tọa độ`}
              </span>
              <span className="text-[11px] text-foreground-subtle">
                Chọn loài để xem chi tiết
              </span>
            </div>

            <div
              ref={desktopListScrollRef}
              className="flex-1 overflow-y-auto"
            >
              <SpeciesResultList
                items={filteredSpecies}
                isLoading={isLoading}
                isError={isError}
                errorMessage={errorMessage}
                onRetry={onRetry}
                selectedSpeciesId={selectedSpeciesId}
                threatenedLevels={threatenedLevels}
                onSelect={onSelectSpeciesFromList}
              />
            </div>

            <ScrollToTopButton
              scrollContainerRef={desktopListScrollRef}
              threshold={180}
              className="absolute right-3 bottom-3 z-10"
            />
          </div>
        )}
      </aside>
    </>
  );
}
