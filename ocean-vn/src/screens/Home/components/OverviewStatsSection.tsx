"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import type { OverviewStatItem } from "@/src/types";

interface OverviewStatsSectionProps {
  stats: OverviewStatItem[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

function AnimatedStatNumber({
  rawNumeric,
  active,
  delayMs = 0,
}: {
  rawNumeric: string;
  active: boolean;
  delayMs?: number;
}) {
  const digits = rawNumeric.replace(/\D/g, "");
  const target = digits ? Number.parseInt(digits, 10) : Number.NaN;
  const isNumeric = Number.isFinite(target) && rawNumeric !== "...";
  const [displayNum, setDisplayNum] = useState<number | null>(null);

  useEffect(() => {
    if (!active || !isNumeric) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = window.requestAnimationFrame(() => setDisplayNum(target));
      return () => window.cancelAnimationFrame(id);
    }

    let rafId = 0;
    let startTime = 0;
    const duration = 1050;

    const timerId = window.setTimeout(() => {
      const step = (now: number) => {
        if (!startTime) startTime = now;
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayNum(Math.round(target * eased));
        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        }
      };
      rafId = window.requestAnimationFrame(step);
    }, delayMs);

    return () => {
      window.clearTimeout(timerId);
      window.cancelAnimationFrame(rafId);
    };
  }, [active, delayMs, isNumeric, target]);

  if (!isNumeric) {
    return <span>{rawNumeric}</span>;
  }

  const shown = displayNum !== null ? displayNum : active ? 0 : target;
  return <span>{shown.toLocaleString("vi-VN")}</span>;
}

export default function OverviewStatsSection({
  stats,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
}: OverviewStatsSectionProps) {
  const [sectionRevealed, setSectionRevealed] = useState(false);

  return (
    <section
      aria-label="Số liệu tổng quan"
      className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 sm:pt-12 lg:px-8"
    >
      <ScrollReveal
        distance="md"
        onReveal={() => setSectionRevealed(true)}
      >
        <div className="card-elevated grid grid-cols-1 divide-y divide-border overflow-hidden border-t-[3px] border-t-brand-sky sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {stats.map((stat, index) => {
            const hasPlus = stat.value.endsWith("+");
            const numericPart = hasPlus ? stat.value.slice(0, -1) : stat.value;

            return (
              <ScrollReveal
                key={stat.id}
                delayMs={index * 115}
                distance="md"
                className="flex flex-col"
              >
                <div className="group flex flex-1 flex-col justify-between p-6 transition-colors duration-150 hover:bg-brand-sky-soft/35 sm:p-7">
                  <div className="flex items-baseline justify-between gap-2">
                    {isLoading ? (
                      <div
                        aria-label="Đang tải số liệu"
                        className="h-9 w-24 animate-pulse rounded-md bg-surface-muted sm:h-10"
                      />
                    ) : (
                      <p className="font-mono text-3xl font-bold tracking-tight text-foreground transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:-translate-y-0.5 sm:text-4xl">
                        <AnimatedStatNumber
                          rawNumeric={numericPart}
                          active={sectionRevealed}
                          delayMs={index * 115}
                        />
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
                    )}
                    <span className="rounded bg-brand-sky-soft px-2 py-0.5 font-mono text-xs font-semibold text-brand-steel-dark transition-colors duration-150 group-hover:bg-brand-sky group-hover:text-white">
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
              </ScrollReveal>
            );
          })}
        </div>

        {isError && (
          <div
            role="alert"
            className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-status-danger/30 bg-status-danger-soft px-3.5 py-2 text-xs text-status-danger"
          >
            <span className="inline-flex items-center gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {errorMessage ??
                  "Không thể cập nhật số liệu thống kê mới nhất lúc này."}
              </span>
            </span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1 rounded border border-border-strong bg-background px-2.5 py-1 font-semibold text-foreground hover:bg-surface"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            )}
          </div>
        )}
      </ScrollReveal>
    </section>
  );
}
