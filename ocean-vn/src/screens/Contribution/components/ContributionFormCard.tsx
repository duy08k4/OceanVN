import React from "react";
import { ArrowUpRight, BookOpen, Camera } from "lucide-react";
import type { ContributionForm, ContributionFormPresentation } from "@/src/types";

interface ContributionFormCardProps {
  orderNumber?: number;
  form: ContributionForm;
  presentation: ContributionFormPresentation;
}

export default function ContributionFormCard({
  orderNumber,
  form,
  presentation,
}: ContributionFormCardProps) {
  const isMedia = form.kind === "media";

  return (
    <article className="motion-card group flex h-full flex-col justify-between gap-5 rounded-xl border border-border bg-background p-6 hover:border-brand-sky/70">
      <div className="space-y-3.5">
        <div className="flex items-center gap-3">
          <span
            className={
              isMedia
                ? "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-sky/35 bg-brand-sky-soft text-brand-sky-dark"
                : "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-steel/30 bg-brand-steel-soft text-brand-steel-dark"
            }
          >
            {isMedia ? (
              <Camera className="h-5 w-5" aria-hidden="true" />
            ) : (
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <h3 className="text-lg font-bold text-foreground">
            {orderNumber !== undefined ? `${orderNumber}. ` : ""}
            {form.title}
          </h3>
        </div>

        <p className="text-pretty text-justify text-sm leading-relaxed text-foreground-secondary">
          {presentation.description}
        </p>

        <p className="rounded-lg border border-border bg-surface px-3.5 py-2.5 text-pretty text-justify text-xs leading-relaxed text-foreground-muted">
          {presentation.note}
        </p>
      </div>

      <div className="border-t border-border pt-4">
        <a
          href={form.form_url}
          target="_blank"
          rel="noopener noreferrer"
          className={
            isMedia
              ? "motion-btn group/cta inline-flex items-center gap-1.5 rounded-md bg-brand-sky px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-sky-dark"
              : "motion-btn group/cta inline-flex items-center gap-1.5 rounded-md bg-brand-steel px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-steel-dark"
          }
        >
          <span>{presentation.ctaLabel}</span>
          <ArrowUpRight
            className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover/cta:translate-x-0.5 group-hover/cta:-translate-y-0.5"
            aria-hidden="true"
          />
        </a>
      </div>
    </article>
  );
}
