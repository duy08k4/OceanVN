"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Compass, Minus, Plus } from "lucide-react";
import {
  THREATENED_SPECIES_LEVELS,
  VIETNAM_MARINE_MAP_CONFIG,
} from "@/src/config";
import { cn } from "@/src/lib/cn";
import { MOCK_SPECIES } from "@/src/screens/Species/speciesData";
import { filterSpeciesList } from "@/src/screens/Species/speciesHelpers";
import type { Species, SpeciesThreatenedFilter } from "@/src/types";
import type { BottomSheetSnap } from "./components/MobileBottomSheet";
import type { MapFocusTarget } from "./components/SpeciesMapCanvas";
import SpeciesMapDetailPanel from "./components/SpeciesMapDetailPanel";
import SpeciesMapSidebar from "./components/SpeciesMapSidebar";

const SpeciesMapCanvas = dynamic(
  () => import("./components/SpeciesMapCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-brand-sky-soft">
        <p className="font-mono text-xs text-foreground-muted">
          Đang tải bản đồ phân bố sinh vật biển Việt Nam...
        </p>
      </div>
    ),
  }
);

interface SpeciesMapPageProps {
  speciesList?: Species[];
}

export default function SpeciesMapPage({
  speciesList = MOCK_SPECIES,
}: SpeciesMapPageProps) {
  const [searchInput, setSearchInput] = useState("");
  const [threatenedFilter, setThreatenedFilter] =
    useState<SpeciesThreatenedFilter>("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [selectedSpeciesId, setSelectedSpeciesId] = useState<string | null>(
    null
  );
  const [mobileListSnap, setMobileListSnap] = useState<BottomSheetSnap>("peek");
  const [mobileDetailSnap, setMobileDetailSnap] =
    useState<BottomSheetSnap>("half");
  const [focusTarget, setFocusTarget] = useState<MapFocusTarget | null>(null);
  const [resetViewSeq, setResetViewSeq] = useState(0);
  const [zoomInSeq, setZoomInSeq] = useState(0);
  const [zoomOutSeq, setZoomOutSeq] = useState(0);
  const focusSeqRef = useRef(0);

  const filteredSpecies = useMemo(
    () =>
      filterSpeciesList(speciesList, {
        query: searchInput,
        threatenedFilter,
        groupFilter,
      }),
    [groupFilter, searchInput, speciesList, threatenedFilter]
  );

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

  const hasActiveFilters =
    searchInput.trim() !== "" ||
    threatenedFilter !== "all" ||
    groupFilter !== "all";

  useEffect(() => {
    if (!selectedSpeciesId) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSelectedSpeciesId(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedSpeciesId]);

  const handleResetFilters = useCallback(() => {
    setSearchInput("");
    setThreatenedFilter("all");
    setGroupFilter("all");
    setSelectedSpeciesId(null);
  }, []);

  const handleSelectSpeciesFromMap = useCallback(
    (item: Species, latitude: number, longitude: number) => {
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

  const handleSelectSpeciesFromList = useCallback((item: Species) => {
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
    setMobileListSnap("peek");
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-brand-sky-soft">
      {/* Bản đồ vector toàn trang */}
      <SpeciesMapCanvas
        species={filteredSpecies}
        selectedSpeciesId={selectedSpecies?.id ?? null}
        focusTarget={focusTarget}
        resetViewSeq={resetViewSeq}
        zoomInSeq={zoomInSeq}
        zoomOutSeq={zoomOutSeq}
        onSelectSpecies={handleSelectSpeciesFromMap}
        onClearSelection={handleClearSelection}
      />

      {/* Thanh tìm kiếm & danh sách loài (Bottom Sheet 1 tay trên mobile, Sidebar trái trên desktop) */}
      <SpeciesMapSidebar
        filteredSpecies={filteredSpecies}
        totalCoordinates={totalCoordinates}
        searchInput={searchInput}
        onSearchInputChange={setSearchInput}
        threatenedFilter={threatenedFilter}
        onThreatenedFilterChange={setThreatenedFilter}
        groupFilter={groupFilter}
        onGroupFilterChange={setGroupFilter}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={handleResetFilters}
        selectedSpeciesId={selectedSpecies?.id ?? null}
        hasSelectedSpecies={Boolean(selectedSpecies)}
        mobileSheetSnap={mobileListSnap}
        onMobileSheetSnapChange={setMobileListSnap}
        onSelectSpeciesFromList={handleSelectSpeciesFromList}
      />

      {/* Cụm điều khiển bản đồ:
          - Mobile: góc dưới phải phía trên thanh dock 110px
          - Desktop: góc trên phải và tự dịch trái khi mở panel chi tiết */}
      <div
        className={cn(
          "pointer-events-none absolute right-3 bottom-[124px] z-10 flex flex-col items-end gap-2 transition-all sm:top-4 sm:right-4 sm:bottom-auto sm:flex-row sm:items-center",
          selectedSpecies && "hidden sm:flex sm:right-[412px]",
          mobileListSnap !== "peek" && "hidden sm:flex"
        )}
      >
        <div className="pointer-events-auto inline-flex flex-col overflow-hidden rounded-xl border border-border bg-white/95 shadow-elevated sm:order-2 sm:flex-row sm:rounded-lg">
          <button
            type="button"
            onClick={() => setZoomInSeq((prev) => prev + 1)}
            aria-label="Phóng to bản đồ"
            className="inline-flex h-10 w-10 items-center justify-center border-b border-border text-foreground transition-colors hover:bg-surface-muted sm:h-9 sm:w-9 sm:border-r sm:border-b-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setZoomOutSeq((prev) => prev + 1)}
            aria-label="Thu nhỏ bản đồ"
            className="inline-flex h-10 w-10 items-center justify-center text-foreground transition-colors hover:bg-surface-muted sm:h-9 sm:w-9"
          >
            <Minus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setResetViewSeq((prev) => prev + 1)}
          className="pointer-events-auto inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-white/95 px-3.5 text-xs font-semibold text-brand-steel-dark shadow-elevated transition-colors hover:bg-white hover:text-brand-sky-dark sm:order-1 sm:h-9 sm:rounded-lg sm:px-3"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sm:hidden">Về VN</span>
          <span className="hidden sm:inline">Về vùng biển Việt Nam</span>
        </button>
      </div>

      {/* Chú thích màu IUCN ở giữa phía dưới (trên desktop) */}
      <div className="pointer-events-auto absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 rounded-lg border border-border bg-white/95 px-3 py-2 shadow-elevated lg:block">
        <div className="flex items-center gap-2.5">
          <span className="text-[11px] font-semibold text-foreground">
            IUCN:
          </span>
          {THREATENED_SPECIES_LEVELS.map((level) => (
            <span
              key={level.code}
              title={`${level.code} — ${level.label}`}
              className="inline-flex items-center gap-1 font-mono text-[10px] font-medium text-foreground-secondary"
            >
              <span
                className={
                  level.code === "NE"
                    ? `h-2.5 w-2.5 rounded-full border border-border-strong ${level.color}`
                    : `h-2.5 w-2.5 rounded-full border border-black/20 ${level.color}`
                }
              />
              <span>{level.code}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Panel thông tin chi tiết loài: Bottom Sheet kéo tự do trên mobile, Panel phải trên desktop */}
      {selectedSpecies && (
        <SpeciesMapDetailPanel
          species={selectedSpecies}
          mobileSnap={mobileDetailSnap}
          onMobileSnapChange={setMobileDetailSnap}
          onClose={handleClearSelection}
          onFocusCoordinate={handleFocusCoordinate}
        />
      )}
    </div>
  );
}
