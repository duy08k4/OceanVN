"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import { cn } from "@/src/lib/cn";
import type { ForewordData } from "@/src/types";

interface ForewordSectionProps {
  foreword: ForewordData;
}

export default function ForewordSection({ foreword }: ForewordSectionProps) {
  const [expanded, setExpanded] = useState(false);

  const totalChars =
    foreword.paragraphs.reduce((sum, p) => sum + p.length, 0) +
    (foreword.highlights?.reduce((sum, h) => sum + h.length, 0) ?? 0);
  const canCollapse = totalChars > 950;
  const isCollapsed = canCollapse && !expanded;

  return (
    <section
      aria-labelledby="home-foreword-heading"
      className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
    >
      <div className="grid grid-cols-1 gap-8 border-y border-border py-10 sm:py-12 lg:grid-cols-12 lg:gap-12">
        {/* Cột trái (1/3): Sticky trên desktop khi nội dung lời ngỏ dài */}
        <ScrollReveal
          distance="sm"
          className="flex flex-col justify-between gap-6 lg:sticky lg:top-24 lg:col-span-4 lg:self-start"
        >
          <div className="border-l-4 border-brand-sky pl-4">
            <h2
              id="home-foreword-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              {foreword.title}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-brand-steel">
              {foreword.eyebrow}
            </p>
          </div>

          <div>
            <Link
              href={foreword.ctaHref}
              className="motion-btn group inline-flex items-center gap-2 rounded-md bg-brand-steel-soft px-3.5 py-2 text-sm font-semibold text-brand-steel-dark hover:bg-brand-sky-soft hover:text-brand-sky-dark"
            >
              <span>{foreword.ctaLabel}</span>
              <ArrowRight
                className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </ScrollReveal>

        {/* Cột phải (2/3): Nội dung lời ngỏ súc tích + các giá trị cốt lõi */}
        <ScrollReveal delayMs={120} distance="lg" className="lg:col-span-8">
          <div className="relative">
            <div
              id="home-foreword-content"
              className={cn(
                "max-w-[68ch] space-y-4 transition-all",
                isCollapsed && "max-h-72 overflow-hidden"
              )}
            >
              {foreword.paragraphs.map((paragraph, index) => (
                <ScrollReveal key={index} delayMs={index * 90} distance="sm">
                  <p className="text-justify text-base leading-relaxed text-foreground-secondary">
                    {paragraph}
                  </p>
                </ScrollReveal>
              ))}

              {foreword.highlights && foreword.highlights.length > 0 && (
                <ScrollReveal delayMs={140} distance="md">
                  <div className="rounded-xl border border-border bg-surface p-5">
                    <p className="text-xs font-semibold tracking-wider text-brand-steel-dark uppercase">
                      Tại SVBVN, bạn có thể
                    </p>
                    <ul className="mt-3 space-y-2.5">
                      {foreword.highlights.map((item, index) => (
                        <li key={index}>
                          <ScrollReveal
                            delayMs={180 + index * 85}
                            distance="sm"
                            className="flex items-start gap-2.5 text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base"
                          >
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-brand-sky-dark"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </ScrollReveal>
                        </li>
                      ))}
                    </ul>
                  </div>
                </ScrollReveal>
              )}

              {foreword.closingNote && (
                <p className="text-justify text-base font-medium leading-relaxed text-foreground">
                  {foreword.closingNote}
                </p>
              )}

              <p className="pt-1 text-sm font-medium text-foreground-muted">
                — {foreword.signature}
              </p>
            </div>

            {isCollapsed && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background via-background/85 to-transparent"
              />
            )}
          </div>

          {canCollapse && (
            <div className="mt-5">
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls="home-foreword-content"
                onClick={() => setExpanded((prev) => !prev)}
                className="motion-btn inline-flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
              >
                {expanded ? (
                  <>
                    <span>Thu gọn</span>
                    <ChevronUp className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span>Đọc tiếp lời ngỏ</span>
                    <ChevronDown className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </>
                )}
              </button>
            </div>
          )}
        </ScrollReveal>
      </div>
    </section>
  );
}
