import React from "react";
import type { OverviewStatItem } from "@/src/types";

interface OverviewStatsSectionProps {
  stats: OverviewStatItem[];
}

export default function OverviewStatsSection({ stats }: OverviewStatsSectionProps) {
  return (
    <section
      aria-label="Số liệu tổng quan"
      className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12 lg:px-8"
    >
      <div className="card-elevated grid grid-cols-1 divide-y divide-border overflow-hidden border-t-[3px] border-t-brand-sky sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {stats.map((stat, index) => {
          const hasPlus = stat.value.endsWith("+");
          const numericPart = hasPlus ? stat.value.slice(0, -1) : stat.value;

          return (
            <div
              key={stat.id}
              className="flex flex-col justify-between p-6 transition-colors hover:bg-brand-sky-soft/35 sm:p-7"
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-mono text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                  <span>{numericPart}</span>
                  {hasPlus && (
                    <span
                      className={
                        index === 0 ? "text-brand-coral" : "text-brand-sky-dark"
                      }
                    >
                      +
                    </span>
                  )}
                </p>
                <span className="rounded bg-brand-sky-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand-steel-dark">
                  0{index + 1}
                </span>
              </div>

              <div className="mt-3">
                <h2 className="text-sm font-semibold text-brand-steel-dark">
                  {stat.label}
                </h2>
                <p className="mt-1 text-justify text-xs leading-relaxed text-foreground-muted">
                  {stat.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
