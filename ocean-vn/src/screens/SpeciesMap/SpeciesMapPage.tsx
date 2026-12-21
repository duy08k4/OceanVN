"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Compass, Loader2, Minus, Plus, RefreshCw } from "lucide-react";
import ThemeToggle from "@/src/components/ThemeToggle";
import {
  THREATENED_SPECIES_LEVELS,
  VIETNAM_MARINE_MAP_CONFIG,
} from "@/src/config";
import { cn } from "@/src/lib/cn";
import { formatPublicErrorMessage } from "@/src/lib/errorMessages";
import { normalizeVietnameseText } from "@/src/lib/format";
import {
  fetchPublicSpeciesDetail,
  fetchPublicSpeciesGroups,
  fetchPublicThreatenedLevels,
  PUBLIC_SPECIES_QUERY_KEYS,
} from "@/src/screens/Species/service";
import {
  buildSpeciesSearchText,
  isLightHexColor,
} from "@/src/screens/Species/speciesHelpers";
import type { SpeciesMapItem, SpeciesThreatenedFilter } from "@/src/types";
import type { BottomSheetSnap } from "./components/MobileBottomSheet";
import type {
  MapClusterSummaryPopup,
  MapFocusTarget,
} from "./components/SpeciesMapCanvas";
import SpeciesMapDetailPanel, {
  type ClusterSpeciesSelection,
} from "./components/SpeciesMapDetailPanel";
import SpeciesMapSidebar from "./components/SpeciesMapSidebar";
import { fetchSpeciesForMap, PUBLIC_SPECIES_MAP_QUERY_KEYS } from "./service";

const SpeciesMapCanvas = dynamic(
  () => import("./components/SpeciesMapCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-surface">
        <p className="font-mono text-xs text-foreground-muted">
          Đang tải bản đồ phân bố sinh vật biển Việt Nam...
        </p>
      </div>
    ),
  }
);

export default function SpeciesMapPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [threatenedFilter, setThreatenedFilter] =
    useState<SpeciesThreatenedFilter>("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string | null>(
    null
  );
  const [clusterSelection, setClusterSelection] =
    useState<ClusterSpeciesSelection | null>(null);
  const [mobileListSnap, setMobileListSnap] = useState<BottomSheetSnap>("peek");
  const [mobileDetailSnap, setMobileDetailSnap] =
    useState<BottomSheetSnap>("half");
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);
  const [resetViewSeq, setResetViewSeq] = useState(0);
  const [zoomInSeq, setZoomInSeq] = useState(0);
  const [zoomOutSeq, setZoomOutSeq] = useState(0);
  const focusSeqRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const speciesMapQuery = useQuery({
    queryKey: PUBLIC_SPECIES_MAP_QUERY_KEYS.all,
    queryFn: () => fetchSpeciesForMap(),
    staleTime: 5 * 60_000,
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

  const selectedSpeciesDetailQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.detail(selectedSpeciesId ?? ""),
    queryFn: () => fetchPublicSpeciesDetail(selectedSpeciesId ?? ""),
    enabled: Boolean(selectedSpeciesId),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const threatenedLevels =
    threatenedLevelsQuery.data ?? THREATENED_SPECIES_LEVELS;
  const mapErrorMessage = speciesMapQuery.isError
    ? formatPublicErrorMessage(speciesMapQuery.error, "dữ liệu bản đồ")
    : undefined;
  const detailErrorMessage = selectedSpeciesDetailQuery.isError
    ? formatPublicErrorMessage(
        selectedSpeciesDetailQuery.error,
        "thông tin chi tiết loài"
      )
    : undefined;

  useEffect(() => {
    if (speciesMapQuery.isError && !speciesMapQuery.isFetching && mapErrorMessage) {
      toast.error(mapErrorMessage, { id: "public-species-map-error" });
    }
  }, [speciesMapQuery.isError, speciesMapQuery.isFetching, mapErrorMessage]);

  useEffect(() => {
    if (
      selectedSpeciesDetailQuery.isError &&
      !selectedSpeciesDetailQuery.isFetching &&
      detailErrorMessage
    ) {
      toast.error(detailErrorMessage, { id: "public-map-detail-error" });
    }
  }, [
    selectedSpeciesDetailQuery.isError,
    selectedSpeciesDetailQuery.isFetching,
    detailErrorMessage,
  ]);

  const indexedSpecies = useMemo(() => {
    const baseList = speciesMapQuery.data ?? [];
    return baseList.map((item) => ({
      item,
      searchText: buildSpeciesSearchText(item),
    }));
  }, [speciesMapQuery.data]);

  const filteredSpecies = useMemo(() => {
    const normalizedQuery = normalizeVietnameseText(debouncedSearch);
    return indexedSpecies
      .filter(({ item, searchText }) => {
        if (
          threatenedFilter !== "all" &&
          item.threatened_symbol !== threatenedFilter
        ) {
          return false;
        }
        if (groupFilter !== "all" && item.group !== groupFilter) {
          return false;
        }
        if (!normalizedQuery) return true;
        return searchText.includes(normalizedQuery);
      })
      .map(({ item }) => item);
  }, [debouncedSearch, groupFilter, indexedSpecies, threatenedFilter]);

  const totalCoordinates = useMemo(
    () =>
      filteredSpecies.reduce((sum, item) => sum + item.coordinates.length, 0),
    [filteredSpecies]
  );

  const selectedSpecies = useMemo(() => {
    if (!selectedSpeciesId) return null;
    return (
      filteredSpecies.find((item) => item.id === selectedSpeciesId) ?? null
    );
  }, [filteredSpecies, selectedSpeciesId]);

  const activeClusterSelection = useMemo<ClusterSpeciesSelection | null>(() => {
    if (!clusterSelection) return null;
    const allowedIds = new Set(filteredSpecies.map((item) => item.id));
    const visibleSpecies = clusterSelection.species.filter((item) =>
      allowedIds.has(item.id)
    );
    if (visibleSpecies.length === 0) return null;
    return {
      ...clusterSelection,
      species: visibleSpecies,
    };
  }, [clusterSelection, filteredSpecies]);

  const clusterPopup = useMemo<MapClusterSummaryPopup | null>(() => {
    if (selectedSpecies || !activeClusterSelection) return null;
    return {
      speciesCount: activeClusterSelection.species.length,
      latitude: activeClusterSelection.latitude,
      longitude: activeClusterSelection.longitude,
    };
  }, [activeClusterSelection, selectedSpecies]);

  const hasRightPanelOpen = Boolean(selectedSpecies || activeClusterSelection);

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    threatenedFilter !== "all" ||
    groupFilter !== "all";

  useEffect(() => {
    if (!selectedSpeciesId && !clusterSelection) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (selectedSpeciesId && clusterSelection) {
          setSelectedSpeciesId(null);
          return;
        }
        setSelectedSpeciesId(null);
        setClusterSelection(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [clusterSelection, selectedSpeciesId]);

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setDebouncedSearch("");
    setThreatenedFilter("all");
    setGroupFilter("all");
    setSelectedSpeciesId(null);
    setClusterSelection(null);
  }, []);

  const handleSelectSpeciesFromMap = useCallback(
    (item: SpeciesMapItem, latitude: number, longitude: number) => {
      setClusterSelection(null);
      setSelectedSpeciesId(item.id);
      setMobileListSnap("peek");
      setMobileDetailSnap("half");
      setFocusTarget({
        latitude,
        longitude,
        zoom: VIETNAM_MARINE_MAP_CONFIG.maxZoom,
        seq: ++focusSeqRef.current,
      });
    },
    []
  );

  const handleSelectClusterSpecies = useCallback(
    (
      items: SpeciesMapItem[],
      latitude: number,
      longitude: number,
      totalPoints: number,
      suggestedZoom?: number
    ) => {
      setSelectedSpeciesId(null);
      setClusterSelection({
        species: items,
        latitude,
        longitude,
        totalPoints,
      });
      setMobileListSnap("peek");
      setMobileDetailSnap("half");
      setFocusTarget({
        latitude,
        longitude,
        zoom: suggestedZoom,
        seq: ++focusSeqRef.current,
      });
    },
    []
  );

  const handleSelectSpeciesFromCluster = useCallback(
    (item: SpeciesMapItem) => {
      setSelectedSpeciesId(item.id);
      setMobileListSnap("peek");
      setMobileDetailSnap("half");
      const anchor = clusterSelection;
      const targetCoord =
        anchor && item.coordinates.length > 0
          ? item.coordinates.reduce((best, curr) => {
              const bestDist =
                (best.latitude - anchor.latitude) ** 2 +
                (best.longitude - anchor.longitude) ** 2;
              const currDist =
                (curr.latitude - anchor.latitude) ** 2 +
                (curr.longitude - anchor.longitude) ** 2;
              return currDist < bestDist ? curr : best;
            }, item.coordinates[0])
          : item.coordinates[0];
      if (targetCoord) {
        setFocusTarget({
          latitude: targetCoord.latitude,
          longitude: targetCoord.longitude,
          zoom: Math.min(10.5, VIETNAM_MARINE_MAP_CONFIG.maxZoom),
          seq: ++focusSeqRef.current,
        });
      }
    },
    [clusterSelection]
  );

  const handleBackToCluster = useCallback(() => {
    setSelectedSpeciesId(null);
    setMobileDetailSnap("half");
    if (clusterSelection) {
      setFocusTarget({
        latitude: clusterSelection.latitude,
        longitude: clusterSelection.longitude,
        zoom: Math.min(10.5, VIETNAM_MARINE_MAP_CONFIG.maxZoom),
        seq: ++focusSeqRef.current,
      });
    }
  }, [clusterSelection]);

  const handleSelectSpeciesFromList = useCallback((item: SpeciesMapItem) => {
    setClusterSelection(null);
    setSelectedSpeciesId(item.id);
    setMobileListSnap("peek");
    setMobileDetailSnap("half");
    const firstCoord = item.coordinates[0];
    if (firstCoord) {
      setFocusTarget({
        latitude: firstCoord.latitude,
        longitude: firstCoord.longitude,
        zoom: VIETNAM_MARINE_MAP_CONFIG.maxZoom,
        seq: ++focusSeqRef.current,
      });
    }
  }, []);

  const handleFocusCoordinate = useCallback(
    (latitude: number, longitude: number) => {
      setFocusTarget({
        latitude,
        longitude,
        zoom: VIETNAM_MARINE_MAP_CONFIG.maxZoom,
        seq: ++focusSeqRef.current,
      });
    },
    []
  );

  const handleClearSelection = useCallback(() => {
    setSelectedSpeciesId(null);
    setClusterSelection(null);
    setMobileListSnap("peek");
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-surface">
      {/* Bản đồ vector toàn trang */}
      <SpeciesMapCanvas
        species={filteredSpecies}
        threatenedLevels={threatenedLevels}
        selectedSpeciesId={selectedSpecies?.id ?? null}
        clusterPopup={clusterPopup}
        focusTarget={focusTarget}
        resetViewSeq={resetViewSeq}
        zoomInSeq={zoomInSeq}
        zoomOutSeq={zoomOutSeq}
        onSelectSpecies={handleSelectSpeciesFromMap}
        onSelectClusterSpecies={handleSelectClusterSpecies}
        onClearSelection={handleClearSelection}
      />

      {speciesMapQuery.isPending && (
        <div className="pointer-events-none absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-background/95 px-3.5 py-1.5 text-xs font-medium text-foreground shadow-elevated">
          <Loader2
            className="h-3.5 w-3.5 animate-spin text-brand-sky-dark"
            aria-hidden="true"
          />
          <span>Đang tải tọa độ phân bố...</span>
        </div>
      )}

      {speciesMapQuery.isError && (
        <div
          role="alert"
          className="pointer-events-auto absolute top-4 left-1/2 z-20 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border border-status-danger/30 bg-background/95 px-3.5 py-1.5 text-xs text-status-danger shadow-elevated"
        >
          <span className="truncate">
            {mapErrorMessage ?? "Không thể tải dữ liệu bản đồ lúc này."}
          </span>
          <button
            type="button"
            onClick={() => void speciesMapQuery.refetch()}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-surface px-2 py-0.5 font-semibold text-foreground hover:bg-surface-muted"
          >
            <RefreshCw className="h-3 w-3" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      )}

      {/* Thanh tìm kiếm & danh sách loài (Bottom Sheet 1 tay trên mobile, Sidebar trái trên desktop) */}
      <SpeciesMapSidebar
        filteredSpecies={filteredSpecies}
        totalCoordinates={totalCoordinates}
        isLoading={speciesMapQuery.isPending}
        isError={speciesMapQuery.isError}
        errorMessage={mapErrorMessage}
        onRetry={() => void speciesMapQuery.refetch()}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        threatenedFilter={threatenedFilter}
        threatenedLevels={threatenedLevels}
        onThreatenedFilterChange={setThreatenedFilter}
        groupFilter={groupFilter}
        groups={groupsQuery.data ?? []}
        onGroupFilterChange={setGroupFilter}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        selectedSpeciesId={selectedSpecies?.id ?? null}
        hasSelectedSpecies={hasRightPanelOpen}
        mobileSheetSnap={mobileListSnap}
        onMobileSheetSnapChange={setMobileListSnap}
        onSelectSpeciesFromList={handleSelectSpeciesFromList}
      />

      {/* Cụm điều khiển bản đồ */}
      <div
        className={cn(
          "pointer-events-none absolute right-3 bottom-[124px] z-10 flex flex-col items-end gap-2 transition-all sm:top-4 sm:right-4 sm:bottom-auto sm:flex-row sm:items-center",
          hasRightPanelOpen && "hidden sm:flex sm:right-[412px]",
          mobileListSnap !== "peek" && "hidden sm:flex"
        )}
      >
        <div className="motion-enter-up pointer-events-auto inline-flex flex-col overflow-hidden rounded-xl border border-border bg-background/95 shadow-elevated sm:order-2 sm:flex-row sm:rounded-lg">
          <button
            type="button"
            onClick={() => setZoomInSeq((prev) => prev + 1)}
            aria-label="Phóng to bản đồ"
            className="inline-flex h-10 w-10 items-center justify-center border-b border-border text-foreground transition-colors hover:bg-surface-muted active:scale-95 sm:h-9 sm:w-9 sm:border-r sm:border-b-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoomOutSeq((prev) => prev + 1)}
            aria-label="Thu nhỏ bản đồ"
            className="inline-flex h-10 w-10 items-center justify-center text-foreground transition-colors hover:bg-surface-muted active:scale-95 sm:h-9 sm:w-9"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setResetViewSeq((prev) => prev + 1)}
          className="motion-btn motion-enter-up pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-background/95 px-3.5 text-xs font-semibold text-brand-steel-dark shadow-elevated hover:bg-background hover:text-brand-sky-dark sm:order-1 sm:h-9 sm:rounded-lg sm:px-3"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sm:hidden">Về VN</span>
          <span className="hidden sm:inline">Về vùng biển Việt Nam</span>
        </button>

        <ThemeToggle className="motion-btn motion-enter-up pointer-events-auto h-10 w-10 rounded-full bg-background/95 shadow-elevated sm:order-3 sm:h-9 sm:w-9 sm:rounded-lg" />
      </div>

      {/* Chú thích màu IUCN ở giữa phía dưới (trên desktop) */}
      <div className="motion-enter-up pointer-events-auto absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 rounded-lg border border-border bg-background/95 px-3 py-2 shadow-elevated lg:block">
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-semibold text-foreground">
            IUCN:
          </span>
          {threatenedLevels.map((level) => {
            const isLight = isLightHexColor(level.hex);
            return (
              <span
                key={level.code}
                title={`${level.code} — ${level.label}`}
                className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-foreground-secondary"
              >
                <span
                  style={{ backgroundColor: level.hex }}
                  className={cn(
                    "h-2.5 w-2.5 rounded-full border",
                    isLight ? "border-border-strong" : "border-black/20"
                  )}
                />
                <span>{level.code}</span>
              </span>
            );
          })}
        </div>
      </div>

      {/* Panel thông tin chi tiết loài hoặc danh sách loài tại cụm/tọa độ đang chọn */}
      {hasRightPanelOpen && (
        <SpeciesMapDetailPanel
          species={selectedSpecies}
          clusterSelection={activeClusterSelection}
          detail={selectedSpeciesDetailQuery.data}
          isDetailLoading={selectedSpeciesDetailQuery.isPending}
          isDetailError={selectedSpeciesDetailQuery.isError}
          detailErrorMessage={detailErrorMessage}
          onRetryDetail={() => void selectedSpeciesDetailQuery.refetch()}
          threatenedLevels={threatenedLevels}
          mobileSnap={mobileDetailSnap}
          onMobileSnapChange={setMobileDetailSnap}
          onClose={handleClearSelection}
          onBackToCluster={handleBackToCluster}
          onSelectSpeciesFromCluster={handleSelectSpeciesFromCluster}
          onFocusCoordinate={handleFocusCoordinate}
        />
      )}
    </div>
  );
}
