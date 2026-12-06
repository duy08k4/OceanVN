import React from "react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { cn } from "@/src/lib/cn";
import type { ThreatenedSymbol } from "@/src/types";
import { getThreatenedLevel } from "../speciesHelpers";

interface ThreatenedLevelBarProps {
  symbol: ThreatenedSymbol;
  compact?: boolean;
  hideLabelOnMobile?: boolean;
}

const DARK_TEXT_CODES = new Set<ThreatenedSymbol>([
  "NE",
  "DD",
  "LC",
  "NT",
  "VU",
  "EN",
]);

export default function ThreatenedLevelBar({
  symbol,
  compact = false,
  hideLabelOnMobile = false,
}: ThreatenedLevelBarProps) {
  const current = getThreatenedLevel(symbol);
  const currentIndex = Number(current.level);
  const useDarkText = DARK_TEXT_CODES.has(current.code);

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none",
            current.color,
            current.code === "NE" ? "border-border-strong" : "border-black/15",
            useDarkText ? "text-foreground" : "text-white"
          )}
        >
          {current.code}
        </span>

        {!compact && (
          <span
            className={cn(
              "truncate text-[11px] font-medium text-foreground-muted",
              hideLabelOnMobile && "hidden sm:inline"
            )}
          >
            {current.label}
          </span>
        )}
      </div>

      {/* Thanh mức độ IUCN 9 nấc cố định, luôn giữ nguyên 100% chiều dài */}
      <div
        role="img"
        aria-label={`Mức độ đe dọa IUCN: ${current.code} — ${current.label}`}
        title={`${current.code}: ${current.label}`}
        className="grid w-full grid-cols-9 gap-0.5"
      >
        {THREATENED_SPECIES_LEVELS.map((step, index) => {
          const isFilled = index <= currentIndex;
          const isCurrent = index === currentIndex;

          return (
            <span
              key={step.code}
              title={`${step.code} — ${step.label}`}
              className={cn(
                "h-2 w-full rounded-[2px] transition-opacity",
                isFilled ? step.color : "bg-surface-muted",
                isFilled && step.code === "NE"
                  ? "border border-border-strong"
                  : isFilled
                    ? "border border-black/10"
                    : "border border-border/70",
                isCurrent && "ring-1 ring-foreground ring-offset-1"
              )}
            />
          );
        })}
      </div>
    </div>
  );
}
