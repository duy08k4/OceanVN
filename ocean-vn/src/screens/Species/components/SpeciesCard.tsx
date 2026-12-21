import React from "react";
import Link from "next/link";
import { cn } from "@/src/lib/cn";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import type {
  SpeciesListItem,
  SpeciesMobileColumns,
  ThreatenedSpeciesLevel,
} from "@/src/types";
import {
  getPrimaryCommonName,
  getPrimaryThumbnail,
  getScientificName,
} from "../speciesHelpers";
import ScientificName from "./ScientificName";
import ThreatenedLevelBar from "./ThreatenedLevelBar";

interface SpeciesCardProps {
  item: SpeciesListItem;
  mobileColumns?: SpeciesMobileColumns;
  threatenedLevels?: ThreatenedSpeciesLevel[];
}

const MOBILE_CARD_VARIANT: Record<
  SpeciesMobileColumns,
  {
    cardRadius: string;
    imageBox: string;
    body: string;
    title: string;
    imageOnlyMobile: boolean;
    compactBarMobile: boolean;
  }
> = {
  1: {
    cardRadius: "rounded-xl",
    imageBox: "aspect-[4/3] border-b",
    body: "flex gap-3 p-3.5",
    title: "text-base",
    imageOnlyMobile: false,
    compactBarMobile: false,
  },
  2: {
    cardRadius: "rounded-xl",
    imageBox: "aspect-[4/3] border-b",
    body: "flex gap-2 p-2.5 sm:gap-3 sm:p-3.5",
    title: "text-sm sm:text-base",
    imageOnlyMobile: false,
    compactBarMobile: true,
  },
  4: {
    cardRadius: "rounded-lg sm:rounded-xl",
    imageBox: "aspect-square border-b-0 sm:aspect-[4/3] sm:border-b",
    body: "hidden sm:flex sm:gap-3 sm:p-3.5",
    title: "text-base",
    imageOnlyMobile: true,
    compactBarMobile: false,
  },
  5: {
    cardRadius: "rounded-md sm:rounded-xl",
    imageBox: "aspect-square border-b-0 sm:aspect-[4/3] sm:border-b",
    body: "hidden sm:flex sm:gap-3 sm:p-3.5",
    title: "text-base",
    imageOnlyMobile: true,
    compactBarMobile: false,
  },
};

export default function SpeciesCard({
  item,
  mobileColumns = 1,
  threatenedLevels,
}: SpeciesCardProps) {
  const scientificName = getScientificName(item);
  const commonName = getPrimaryCommonName(item);
  const primaryThumb = getPrimaryThumbnail(item);
  const variant = MOBILE_CARD_VARIANT[mobileColumns];

  return (
    <article
      className={cn(
        "motion-card group flex h-full flex-col overflow-hidden border border-border bg-background hover:border-brand-sky/70",
        variant.cardRadius
      )}
    >
      <Link
        href={`/species/${item.id}`}
        title={variant.imageOnlyMobile ? scientificName : undefined}
        aria-label={`Xem chi tiết loài ${scientificName}`}
        className="flex flex-1 flex-col"
      >
        <div
          className={cn(
            "relative w-full overflow-hidden border-border bg-surface-muted",
            variant.imageBox
          )}
        >
          <MediaPlaceholder
            imageUrl={primaryThumb?.thumbnail}
            alt={primaryThumb?.description ?? scientificName}
            aspectHint={variant.imageOnlyMobile ? undefined : "Ảnh loài 4:3"}
            className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
          />
        </div>

        <div
          className={cn("flex-1 flex-col justify-between", variant.body)}
        >
          <div>
            <h2
              className={cn(
                "line-clamp-2 font-sans font-semibold leading-snug text-foreground transition-colors group-hover:text-brand-sky-dark",
                variant.title
              )}
            >
              <ScientificName item={item} />
            </h2>

            {commonName && (
              <p className="mt-1 line-clamp-1 text-xs font-medium text-foreground-secondary">
                {commonName}
              </p>
            )}

            {item.group && (
              <p className="mt-1 line-clamp-1 text-[11px] text-foreground-muted">
                {item.group}
                {item.family ? ` • ${item.family}` : ""}
              </p>
            )}
          </div>

          <div className="border-t border-border pt-2.5">
            <ThreatenedLevelBar
              symbol={item.threatened_symbol}
              levels={threatenedLevels}
              hideLabelOnMobile={variant.compactBarMobile}
            />
          </div>
        </div>
      </Link>
    </article>
  );
}
