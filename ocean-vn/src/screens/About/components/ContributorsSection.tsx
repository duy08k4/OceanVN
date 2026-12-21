import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Heart, Quote, User } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import type { TeamMember } from "@/src/types";

interface ContributorsSectionProps {
  sectionId?: string;
  title: string;
  countLabel?: string;
  contributors: TeamMember[];
}

export default function ContributorsSection({
  sectionId = "about-contributors-heading",
  title,
  countLabel = "cá nhân đóng góp",
  contributors,
}: ContributorsSectionProps) {
  if (contributors.length === 0) return null;

  return (
    <section
      aria-labelledby={sectionId}
      className="border-t border-border bg-surface/60 py-11 sm:py-14"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal distance="sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Heart
                className="h-4 w-4 shrink-0 text-brand-coral"
                aria-hidden="true"
              />
              <h2
                id={sectionId}
                className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
              >
                {title}
              </h2>
            </div>
            <span className="font-mono text-xs text-foreground-muted">
              {contributors.length} {countLabel}
            </span>
          </div>

          <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <p className="max-w-2xl text-justify text-sm leading-relaxed text-foreground-secondary">
              Mỗi bức ảnh thực địa, bản ghi loài hay tư liệu chuyên môn đều đáng
              quý. SVBVN trân trọng ghi nhận sự đóng góp dù là nhỏ nhất từ các cá
              nhân dưới đây.
            </p>
            <Link
              href="/contribution"
              className="group/link inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-brand-steel-dark transition-colors hover:text-brand-sky-dark"
            >
              <span>Chung tay đóng góp</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover/link:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </ScrollReveal>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {contributors.map((contributor, index) => {
            const orderLabel = String(index + 1).padStart(2, "0");

            return (
              <ScrollReveal
                key={contributor.id}
                delayMs={(index % 3) * 105}
                distance="lg"
                className="flex flex-col"
              >
                <article className="motion-card group flex flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-card hover:border-brand-sky/55">
                {/* Thanh nhận diện mảnh đồng bộ bảng màu SVBVN */}
                <div
                  aria-hidden="true"
                  className="h-[3px] w-full bg-[linear-gradient(90deg,var(--brand-sky)_0%,var(--brand-steel)_82%,var(--brand-coral)_100%)] opacity-45 transition-opacity duration-200 group-hover:opacity-100"
                />

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start gap-3.5">
                    {/* Khung chân dung lồng viền sáng */}
                    <div className="shrink-0 rounded-lg border border-border bg-white p-0.5 shadow-2xs transition-colors duration-200 group-hover:border-brand-steel/45">
                      <div className="relative h-[68px] w-[56px] overflow-hidden rounded-[6px] bg-surface-muted">
                        {contributor.avatarUrl ? (
                          <Image
                            src={getOptimizedCloudinaryUrl(
                              contributor.avatarUrl,
                              "card"
                            )}
                            alt={contributor.name}
                            fill
                            sizes="56px"
                            className="object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
                          />
                        ) : (
                          <div
                            role="img"
                            aria-label={`Ảnh chân dung ${contributor.name}`}
                            className="flex h-full w-full items-center justify-center text-foreground-subtle"
                          >
                            <User
                              className="h-5 w-5 stroke-[1.5]"
                              aria-hidden="true"
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-[15px] font-semibold leading-snug text-foreground">
                          {contributor.name}
                        </h3>
                        <span className="shrink-0 font-mono text-[11px] font-medium text-foreground-subtle transition-colors duration-200 group-hover:text-brand-steel-dark">
                          #{orderLabel}
                        </span>
                      </div>

                      {contributor.affiliation && (
                        <p className="mt-1.5 inline-flex items-start gap-1.5 text-xs font-medium leading-snug text-brand-steel-dark">
                          <span
                            aria-hidden="true"
                            className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-sky"
                          />
                          <span>{contributor.affiliation}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {contributor.description && (
                    <div className="mt-3.5 flex flex-1 items-start gap-2 rounded-lg border-l-2 border-brand-sky/75 bg-brand-steel-soft/45 px-3 py-2.5">
                      <Quote
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-steel/70"
                        aria-hidden="true"
                      />
                      <p className="text-justify text-xs leading-relaxed text-foreground-secondary">
                        {contributor.description}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
