"use client";

import React, { memo } from "react";
import { BookOpen, MapPin, X } from "lucide-react";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import ThreatenedLevelBar from "@/src/screens/Species/components/ThreatenedLevelBar";
import {
  getPrimaryThumbnail,
  getScientificName,
  getTaxonomyRows,
} from "@/src/screens/Species/speciesHelpers";
import type {
  Species,
  SpeciesMapItem,
  ThreatenedSpeciesLevel,
} from "@/src/types";
import MobileBottomSheet, { type BottomSheetSnap } from "./MobileBottomSheet";

interface SpeciesMapDetailPanelProps {
  species: SpeciesMapItem;
  detail?: Species | null;
  isDetailLoading?: boolean;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  mobileSnap: BottomSheetSnap;
  onMobileSnapChange: (nextSnap: BottomSheetSnap) => void;
  onClose: () => void;
  onFocusCoordinate: (latitude: number, longitude: number) => void;
}

const SpeciesDetailContent = memo(function SpeciesDetailContent({
  species,
  detail,
  isDetailLoading = false,
  threatenedLevels,
  onFocusCoordinate,
}: {
  species: SpeciesMapItem;
  detail?: Species | null;
  isDetailLoading?: boolean;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  onFocusCoordinate: (latitude: number, longitude: number) => void;
}) {
  const fullDetail = detail && detail.id === species.id ? detail : null;
  const displaySpecies = fullDetail ?? species;
  const scientificName = getScientificName(displaySpecies);
  const primaryThumb = getPrimaryThumbnail(displaySpecies);
  const taxonomyRows = getTaxonomyRows(displaySpecies);

  return (
    <div>
      <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-border bg-surface-muted">
        <MediaPlaceholder
          imageUrl={primaryThumb?.thumbnail}
          alt={primaryThumb?.description ?? scientificName}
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

          {primaryThumb?.description && (
            <p className="mt-1.5 text-xs leading-relaxed text-foreground-muted">
              {primaryThumb.description}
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
            <div className="h-3 w-24 animate-pulse rounded bg-surface-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-surface-muted" />
            <div className="h-3 w-5/6 animate-pulse rounded bg-surface-muted" />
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
                <li key={coord.id}>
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
  detail,
  isDetailLoading = false,
  threatenedLevels,
  mobileSnap,
  onMobileSnapChange,
  onClose,
  onFocusCoordinate,
}: SpeciesMapDetailPanelProps) {
  const scientificName = getScientificName(species);

  const mobileHeader = (
    <div className="flex items-center justify-between gap-2 px-4 pt-0.5 pb-2.5">
      <div className="min-w-0">
        <span className="block text-[11px] font-semibold text-brand-steel-dark">
          Hồ sơ sinh vật
        </span>
        <span className="block truncate font-sans text-sm font-bold text-foreground">
          <ScientificName item={species} />
        </span>
      </div>

      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng hồ sơ chi tiết loài"
        className="inline-flex h-8 w-8 shrink-0 touch-manipulation items-center justify-center rounded-md border border-border bg-surface text-foreground-muted transition-colors hover:text-foreground"
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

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
        ariaLabel={`Thông tin chi tiết loài ${scientificName}`}
        zIndexClassName="z-30"
      >
        <SpeciesDetailContent
          species={species}
          detail={detail}
          isDetailLoading={isDetailLoading}
          threatenedLevels={threatenedLevels}
          onFocusCoordinate={onFocusCoordinate}
        />
      </MobileBottomSheet>

      {/* DESKTOP (>= sm): Panel độc lập bên tay phải */}
      <aside
        aria-label={`Thông tin chi tiết loài ${scientificName}`}
        className="motion-enter-up pointer-events-auto absolute top-4 right-4 bottom-9 z-30 hidden w-[380px] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-elevated sm:flex"
      >
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
          <span className="text-xs font-semibold text-brand-steel-dark">
            Hồ sơ sinh vật
          </span>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ chi tiết loài"
            className="motion-btn inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-foreground-muted hover:border-border hover:bg-background hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <SpeciesDetailContent
            species={species}
            threatenedLevels={threatenedLevels}
            onFocusCoordinate={onFocusCoordinate}
          />
        </div>
      </aside>
    </>
  );
}
