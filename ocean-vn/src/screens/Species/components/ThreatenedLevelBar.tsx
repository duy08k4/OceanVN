import React from "react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { cn } from "@/src/lib/cn";
import type { ThreatenedSpeciesLevel, ThreatenedSymbol } from "@/src/types";
import { getThreatenedLevel, isLightHexColor } from "../speciesHelpers";

interface ThreatenedLevelBarProps {
  symbol: ThreatenedSymbol | null | undefined;
  levels?: ThreatenedSpeciesLevel[];
  compact?: boolean;
  hideLabelOnMobile?: boolean;
}

export default function ThreatenedLevelBar({
  symbol,
  levels = THREATENED_SPECIES_LEVELS,
  compact = false,
  hideLabelOnMobile = false,
}: ThreatenedLevelBarProps) {
  const resolvedLevels = levels.length > 0 ? levels : THREATENED_SPECIES_LEVELS;
  const current = getThreatenedLevel(symbol, resolvedLevels);
  const currentIndex = resolvedLevels.findIndex(
    (step) => step.code.toUpperCase() === current.code.toUpperCase()
  );
  const useDarkText = isLightHexColor(current.hex);

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span
          style={{
            backgroundColor: current.hex,
            color: useDarkText ? "#0f172a" : "#ffffff",
          }}
          className={cn(
            "inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[11px] font-bold leading-none",
            useDarkText ? "border-border-strong" : "border-black/15"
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

      {/* Thanh mức độ IUCN tự thích ứng theo danh sách cấu hình */}
      <div
        role="img"
        aria-label={`Mức độ đe dọa IUCN: ${current.code} — ${current.label}`}
        title={`${current.code}: ${current.label}`}
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, resolvedLevels.length)}, minmax(0, 1fr))`,
        }}
        className="grid w-full gap-0.5"
      >
        {resolvedLevels.map((step, index) => {
          const isFilled = currentIndex >= 0 && index <= currentIndex;
          const isCurrent = index === currentIndex;
          const stepLight = isLightHexColor(step.hex);

          return (
            <span
              key={step.code}
              title={`${step.code} — ${step.label}`}
              style={isFilled ? { backgroundColor: step.hex } : undefined}
              className={cn(
                "h-2 w-full rounded-[2px] transition-opacity",
                !isFilled && "bg-surface-muted border border-border/70",
                isFilled &&
                  (stepLight
                    ? "border border-border-strong"
                    : "border border-black/10"),
                isCurrent && "ring-1 ring-foreground ring-offset-1"
              )}
            />
          );
        })}
      </div>
    </div>
  );
}
