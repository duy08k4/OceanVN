"use client";

import React, { memo, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Loader2,
  MapPin,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { normalizeVietnameseText } from "@/src/lib/format";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import ThreatenedLevelBar from "@/src/screens/Species/components/ThreatenedLevelBar";
import {
  buildSpeciesSearchText,
  getPrimaryCommonName,
  getPrimaryThumbnail,
  getScientificName,
  getTaxonomyRows,
  getThreatenedLevel,
  isLightHexColor,
} from "@/src/screens/Species/speciesHelpers";
import type {
  Species,
  SpeciesMapItem,
  ThreatenedSpeciesLevel,
} from "@/src/types";
import MobileBottomSheet, { type BottomSheetSnap } from "./MobileBottomSheet";

export interface ClusterSpeciesSelection {
  species: SpeciesMapItem[];
  latitude: number;
  longitude: number;
  totalPoints: number;
}

interface SpeciesMapDetailPanelProps {
  species: SpeciesMapItem | null;
  clusterSelection?: ClusterSpeciesSelection | null;
  detail?: Species | null;
  isDetailLoading?: boolean;
  isDetailError?: boolean;
  detailErrorMessage?: string;
  onRetryDetail?: () => void;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  mobileSnap: BottomSheetSnap;
  onMobileSnapChange: (nextSnap: BottomSheetSnap) => void;
  onClose: () => void;
  onBackToCluster?: () => void;
  onSelectSpeciesFromCluster?: (item: SpeciesMapItem) => void;
  onFocusCoordinate: (latitude: number, longitude: number) => void;
}

const ClusterSpeciesListContent = memo(function ClusterSpeciesListContent({
  clusterSelection,
  threatenedLevels,
  onSelectSpecies,
}: {
  clusterSelection: ClusterSpeciesSelection;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  onSelectSpecies: (item: SpeciesMapItem) => void;
}) {
  const [filterText, setFilterText] = useState("");

  const filteredItems = useMemo(() => {
    const q = normalizeVietnameseText(filterText);
    if (!q) return clusterSelection.species;
    return clusterSelection.species.filter((item) =>
      buildSpeciesSearchText(item).includes(q)
    );
  }, [clusterSelection.species, filterText]);

  return (
    <div className="flex flex-col">
      <div className="space-y-2 border-b border-border bg-surface/60 px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-foreground">
              {clusterSelection.species.length} loài tại vị trí này
            </p>
            <p className="mt-0.5 font-mono text-[11px] text-foreground-muted">
              {clusterSelection.latitude.toFixed(4)}°N,{" "}
              {clusterSelection.longitude.toFixed(4)}°E
              {clusterSelection.totalPoints > clusterSelection.species.length
                ? ` • ${clusterSelection.totalPoints} điểm ghi nhận`
                : ""}
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-brand-sky/35 bg-brand-sky-soft px-2.5 py-0.5 font-mono text-[11px] font-semibold text-brand-sky-dark">
            <MapPin className="h-3 w-3" aria-hidden="true" />
            <span>{clusterSelection.species.length} loài</span>
          </span>
        </div>

        {clusterSelection.species.length > 6 && (
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-foreground-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder={`Lọc nhanh trong ${clusterSelection.species.length} loài...`}
              aria-label="Lọc nhanh danh sách loài tại cụm này"
              className="h-8 w-full rounded-md border border-border bg-background pr-7 pl-8 text-xs text-foreground placeholder:text-foreground-subtle focus:border-brand-sky focus:outline-none"
            />
            {filterText && (
              <button
                type="button"
                onClick={() => setFilterText("")}
                aria-label="Xóa từ khóa lọc cụm"
                className="absolute top-1/2 right-1.5 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-foreground-subtle hover:text-foreground"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>

      {filteredItems.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-foreground-muted">
          Không có loài nào khớp từ khóa &ldquo;{filterText}&rdquo;.
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {filteredItems.map((item) => {
            const scientificName = getScientificName(item);
            const commonName = getPrimaryCommonName(item);
            const thumb = getPrimaryThumbnail(item);
            const level = getThreatenedLevel(
              item.threatened_symbol,
              threatenedLevels
            );
            const isLight = isLightHexColor(level.hex);

            return (
              <li
                key={item.id}
                className="[contain-intrinsic-size:auto_76px] [content-visibility:auto]"
              >
                <button
                  type="button"
                  onClick={() => onSelectSpecies(item)}
                  className="group flex w-full touch-manipulation items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface"
                >
                  <div className="relative h-12 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-muted">
                    <MediaPlaceholder
                      imageUrl={thumb?.thumbnail}
                      alt={scientificName}
                      aspectHint="4:3"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate font-sans text-sm font-semibold text-foreground transition-colors group-hover:text-brand-sky-dark">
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

                    {(item.group || item.family) && (
                      <p className="mt-0.5 truncate font-mono text-[10px] text-foreground-muted">
                        {[item.group, item.family].filter(Boolean).join(" • ")}
                      </p>
                    )}
                  </div>

                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand-sky-dark"
                    aria-hidden="true"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
});

const SpeciesDetailContent = memo(function SpeciesDetailContent({
  species,
  detail,
  isDetailLoading = false,
  isDetailError = false,
  detailErrorMessage,
  onRetryDetail,
  threatenedLevels,
  onFocusCoordinate,
}: {
  species: SpeciesMapItem;
  detail?: Species | null;
  isDetailLoading?: boolean;
  isDetailError?: boolean;
  detailErrorMessage?: string;
  onRetryDetail?: () => void;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  onFocusCoordinate: (latitude: number, longitude: number) => void;
}) {
  const fullDetail = detail && detail.id === species.id ? detail : null;
  const displaySpecies = fullDetail ?? species;
  const scientificName = getScientificName(displaySpecies);
  const primaryThumb = getPrimaryThumbnail(displaySpecies);
  const primaryThumbDescription = fullDetail
    ? getPrimaryThumbnail(fullDetail)?.description
    : null;
  const taxonomyRows = getTaxonomyRows(displaySpecies);

  return (
    <div>
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-surface-muted">
        <MediaPlaceholder
          imageUrl={primaryThumb?.thumbnail}
          alt={primaryThumbDescription ?? scientificName}
          aspectHint="Ảnh loài 16:10"
        />
      </div>

      <div className="space-y-4 p-4">
        <div>
          <h2 className="font-sans text-xl font-bold leading-snug text-foreground">
            <ScientificName item={displaySpecies} />
          </h2>

          {displaySpecies.common_names.length > 0 && (
            <p className="mt-1 text-sm font-medium text-foreground-secondary">
              {displaySpecies.common_names.map((cn) => cn.name).join(" • ")}
            </p>
          )}

          {primaryThumbDescription && (
            <p className="mt-1.5 text-xs leading-relaxed text-foreground-muted">
              {primaryThumbDescription}
            </p>
          )}

          <div className="mt-3 border-t border-border pt-3">
            <ThreatenedLevelBar
              symbol={displaySpecies.threatened_symbol}
              levels={threatenedLevels}
            />
          </div>
        </div>

        {taxonomyRows.length > 0 && (
          <div className="rounded-lg border border-border bg-surface p-3">
            <h3 className="text-xs font-semibold text-foreground">
              Phân loại học
            </h3>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
              {taxonomyRows.map((row) => (
                <div key={row.label} className="min-w-0">
                  <dt className="text-[11px] text-foreground-muted">
                    {row.label}
                  </dt>
                  <dd
                    className={
                      row.label === "Chi" || row.label === "Loài"
                        ? "truncate font-sans font-semibold text-foreground"
                        : "truncate font-medium text-foreground"
                    }
                  >
                    {row.label === "Chi" ? (
                      <ScientificName
                        item={{ genus: null, species: row.value }}
                      />
                    ) : row.label === "Loài" ? (
                      <ScientificName item={{ ...displaySpecies, genus: null }} />
                    ) : (
                      row.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {isDetailLoading && !fullDetail ? (
          <div className="space-y-2 rounded-lg border border-border bg-surface/60 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-sky-dark" aria-hidden="true" />
              <span>Đang tải mô tả chi tiết loài...</span>
            </div>
            <div className="h-3 w-full animate-pulse rounded bg-surface-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-surface-muted" />
          </div>
        ) : isDetailError && !fullDetail ? (
          <div className="space-y-2 rounded-lg border border-status-danger/30 bg-status-danger-soft p-3 text-xs text-status-danger">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <p>
                {detailErrorMessage ??
                  "Chưa tải được phần mô tả chi tiết của loài này."}
              </p>
            </div>
            {onRetryDetail && (
              <button
                type="button"
                onClick={onRetryDetail}
                className="inline-flex items-center gap-1 rounded border border-border-strong bg-background px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-surface"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {fullDetail?.description && (
              <div>
                <h3 className="text-xs font-semibold text-foreground">Mô tả</h3>
                <p className="mt-1 text-justify text-xs leading-relaxed text-foreground-secondary sm:text-sm">
                  {fullDetail.description}
                </p>
              </div>
            )}

            {fullDetail?.characteristic && (
              <div>
                <h3 className="text-xs font-semibold text-foreground">
                  Đặc điểm nhận dạng
                </h3>
                <p className="mt-1 text-justify text-xs leading-relaxed text-foreground-secondary sm:text-sm">
                  {fullDetail.characteristic}
                </p>
              </div>
            )}

            {fullDetail?.impact && (
              <div className="rounded-lg border border-brand-coral/25 bg-brand-coral-soft/60 p-3">
                <h3 className="text-xs font-semibold text-brand-coral-dark">
                  Tác động &amp; Mối đe dọa
                </h3>
                <p className="mt-1 text-justify text-xs leading-relaxed text-foreground-secondary">
                  {fullDetail.impact}
                </p>
              </div>
            )}
          </>
        )}

        {displaySpecies.coordinates.length > 0 && (
          <div className="border-t border-border pt-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                Điểm ghi nhận tọa độ
              </h3>
              <span className="font-mono text-[11px] text-foreground-muted">
                {displaySpecies.coordinates.length} vị trí
              </span>
            </div>

            <ul className="mt-2 space-y-1.5">
              {displaySpecies.coordinates.map((coord, idx) => (
                <li key={`${coord.latitude}:${coord.longitude}:${idx}`}>
                  <button
                    type="button"
                    onClick={() =>
                      onFocusCoordinate(coord.latitude, coord.longitude)
                    }
                    className="flex w-full items-center justify-between rounded-md border border-border bg-surface px-2.5 py-2 text-left font-mono text-[11px] text-foreground-secondary transition-colors hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark sm:py-1.5"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin
                        className="h-3.5 w-3.5 text-brand-sky-dark"
                        aria-hidden="true"
                      />
                      <span>
                        #{idx + 1}: {coord.latitude.toFixed(4)}°N,{" "}
                        {coord.longitude.toFixed(4)}°E
                      </span>
                    </span>
                    <span className="font-sans text-[11px] font-semibold text-brand-steel-dark">
                      Xem
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {fullDetail && fullDetail.references.length > 0 && (
          <div className="border-t border-border pt-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <BookOpen
                className="h-3.5 w-3.5 text-brand-steel"
                aria-hidden="true"
              />
              <span>Tài liệu tham khảo</span>
            </h3>
            <ul className="mt-1.5 space-y-1 text-xs text-brand-steel-dark">
              {fullDetail.references.map((ref) => (
                <li key={ref.id} className="break-all">
                  {ref.path}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
});

export default function SpeciesMapDetailPanel({
  species,
  clusterSelection,
  detail,
  isDetailLoading = false,
  isDetailError = false,
  detailErrorMessage,
  onRetryDetail,
  threatenedLevels,
  mobileSnap,
  onMobileSnapChange,
  onClose,
  onBackToCluster,
  onSelectSpeciesFromCluster,
  onFocusCoordinate,
}: SpeciesMapDetailPanelProps) {
  const isClusterListMode =
    !species && Boolean(clusterSelection && clusterSelection.species.length > 0);
  const clusterCount = clusterSelection?.species.length ?? 0;
  const scientificName = species ? getScientificName(species) : "";
  const panelAriaLabel = isClusterListMode
    ? `Danh sách ${clusterCount} loài tại vị trí đang chọn`
    : `Thông tin chi tiết loài ${scientificName}`;

  const backButtonNode =
    species && clusterSelection && clusterSelection.species.length >= 2 && onBackToCluster ? (
      <button
        type="button"
        onClick={onBackToCluster}
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-brand-steel-dark transition-colors hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Danh sách cụm ({clusterCount} loài)</span>
      </button>
    ) : null;

  const mobileHeader = (
    <div className="flex items-center justify-between gap-2 px-4 pt-0.5 pb-2.5">
      <div className="min-w-0 flex-1">
        {isClusterListMode ? (
          <>
            <span className="block text-[11px] font-semibold text-brand-steel-dark">
              Danh sách theo cụm vị trí
            </span>
            <span className="block truncate text-sm font-bold text-foreground">
              {clusterCount} loài tại tọa độ đang chọn
            </span>
          </>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              {backButtonNode}
              {!backButtonNode && (
                <span className="block text-[11px] font-semibold text-brand-steel-dark">
                  Hồ sơ sinh vật
                </span>
              )}
            </div>
            {species && (
              <span className="mt-0.5 block truncate font-sans text-sm font-bold text-foreground">
                <ScientificName item={species} />
              </span>
            )}
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label={
          isClusterListMode
            ? "Đóng danh sách loài tại cụm"
            : "Đóng hồ sơ chi tiết loài"
        }
        className="inline-flex h-8 w-8 shrink-0 touch-manipulation items-center justify-center rounded-md border border-border bg-surface text-foreground-muted transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  const panelBody = isClusterListMode && clusterSelection ? (
    <ClusterSpeciesListContent
      key={`${clusterSelection.latitude.toFixed(5)}:${clusterSelection.longitude.toFixed(5)}:${clusterSelection.species.length}`}
      clusterSelection={clusterSelection}
      threatenedLevels={threatenedLevels}
      onSelectSpecies={(item) => onSelectSpeciesFromCluster?.(item)}
    />
  ) : species ? (
    <SpeciesDetailContent
      species={species}
      detail={detail}
      isDetailLoading={isDetailLoading}
      isDetailError={isDetailError}
      detailErrorMessage={detailErrorMessage}
      onRetryDetail={onRetryDetail}
      threatenedLevels={threatenedLevels}
      onFocusCoordinate={onFocusCoordinate}
    />
  ) : null;

  if (!panelBody) return null;

  return (
    <>
      {/* MOBILE (< sm): Bottom Sheet 5 nấc kéo tự do theo ngón tay */}
      <MobileBottomSheet
        snap={mobileSnap}
        onSnapChange={onMobileSnapChange}
        allowedSnaps={["peek", "low", "half", "high", "full"]}
        peekHeightPx={74}
        onDismiss={onClose}
        header={mobileHeader}
        ariaLabel={panelAriaLabel}
        zIndexClassName="z-30"
      >
        {panelBody}
      </MobileBottomSheet>

      {/* DESKTOP (>= sm): Panel độc lập bên tay phải */}
      <aside
        aria-label={panelAriaLabel}
        className="motion-enter-up pointer-events-auto absolute top-4 right-4 bottom-9 z-30 hidden w-[380px] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-elevated sm:flex"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
          {backButtonNode ?? (
            <span className="text-xs font-semibold text-brand-steel-dark">
              {isClusterListMode ? "Danh sách theo cụm vị trí" : "Hồ sơ sinh vật"}
            </span>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={
              isClusterListMode
                ? "Đóng danh sách loài tại cụm"
                : "Đóng hồ sơ chi tiết loài"
            }
            className="motion-btn inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-foreground-muted hover:border-border hover:bg-background hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">{panelBody}</div>
      </aside>
    </>
  );
}
