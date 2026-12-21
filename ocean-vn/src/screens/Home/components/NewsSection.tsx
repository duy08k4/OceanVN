import React from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { PublicErrorNotice } from "@/src/components/PublicSectionState";
import ScrollReveal from "@/src/components/ScrollReveal";
import type { EditorialItem } from "@/src/types";
import MediaPlaceholder from "./MediaPlaceholder";

interface NewsSectionProps {
  items: EditorialItem[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export default function NewsSection({
  items,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
}: NewsSectionProps) {
  if (!isLoading && !isError && items.length === 0) return null;

  const [featured, ...rest] = items;

  return (
    <section
      aria-labelledby="home-news-heading"
      className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8"
    >
      <ScrollReveal distance="sm" className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="border-l-4 border-brand-sky pl-3.5">
          <h2
            id="home-news-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Hoạt động & Tin mới
          </h2>
          <p className="mt-1 text-sm text-foreground-muted">
            Nhật ký khảo sát thực địa, cập nhật danh pháp và các chiến dịch cộng đồng.
          </p>
        </div>

        <Link
          href="/activities"
          className="group/link inline-flex items-center gap-1.5 text-sm font-semibold text-brand-sky-dark transition-colors hover:text-brand-steel-dark"
        >
          <span>Xem tất cả hoạt động</span>
          <ArrowRight
            className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover/link:translate-x-0.5"
            aria-hidden="true"
          />
        </Link>
      </ScrollReveal>

      {isLoading ? (
        <div className="mt-8 space-y-5">
          <div className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-sky-dark" aria-hidden="true" />
            <span>Đang tải tin tức &amp; hoạt động mới nhất...</span>
          </div>
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="space-y-3 lg:col-span-7">
              <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-surface-muted" />
              <div className="h-4 w-32 animate-pulse rounded bg-surface-muted" />
              <div className="h-6 w-4/5 animate-pulse rounded bg-surface-muted" />
              <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
            </div>
            <div className="flex flex-col gap-5 lg:col-span-5">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex gap-4 border-b border-border pb-4 last:border-b-0"
                >
                  <div className="h-20 w-28 shrink-0 animate-pulse rounded-lg bg-surface-muted" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-24 animate-pulse rounded bg-surface-muted" />
                    <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
                    <div className="h-3 w-3/4 animate-pulse rounded bg-surface-muted" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : isError ? (
        <PublicErrorNotice
          className="mt-8"
          title="Không thể tải tin tức và bài viết lúc này"
          message={
            errorMessage ??
            "Không thể kết nối tới kho bài viết. Vui lòng thử lại sau ít phút."
          }
          onRetry={onRetry}
        />
      ) : (
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Tin nổi bật bên trái */}
        <ScrollReveal delayMs={90} distance="lg" className="lg:col-span-7">
          <article className="group">
            <Link href={featured.href} className="block">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted transition-colors duration-200 group-hover:border-brand-sky/55">
                <MediaPlaceholder
                  imageUrl={featured.imageUrl}
                  alt={featured.imageAlt ?? featured.title}
                  aspectHint="Ảnh hoạt động 16:10"
                  className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                />
              </div>

              <div className="mt-4">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-brand-sky-soft px-2 py-0.5 font-semibold text-brand-steel-dark">
                    {featured.category}
                  </span>
                  <time className="font-mono text-foreground-muted">
                    {featured.publishedAt}
                  </time>
                  {featured.metaLabel && (
                    <>
                      <span className="text-foreground-subtle" aria-hidden="true">
                        •
                      </span>
                      <span className="text-foreground-muted">{featured.metaLabel}</span>
                    </>
                  )}
                </div>

                <h3 className="mt-2 text-xl font-bold leading-snug text-foreground transition-colors group-hover:text-brand-sky-dark sm:text-2xl">
                  {featured.title}
                </h3>

                <p className="mt-2.5 text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
                  {featured.summary}
                </p>
              </div>
            </Link>
          </article>
        </ScrollReveal>

        {/* Các tin còn lại xếp dọc bên phải */}
        <div className="flex flex-col divide-y divide-border border-t border-border lg:col-span-5 lg:border-t-0">
          {rest.map((item, idx) => (
            <ScrollReveal
              key={item.id}
              delayMs={120 + idx * 105}
              distance="md"
              className="py-5 first:pt-5 lg:first:pt-0"
            >
              <article className="group">
                <Link
                  href={item.href}
                  className="flex flex-col gap-4 sm:flex-row sm:items-start"
                >
                  <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg border border-border bg-surface-muted transition-colors duration-200 group-hover:border-brand-sky/55 sm:w-36">
                    <MediaPlaceholder
                      imageUrl={item.imageUrl}
                      alt={item.imageAlt ?? item.title}
                      aspectHint="4:3"
                      className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                    />
                  </div>

                  <div className="min-w-0 flex-1 transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:translate-x-0.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-brand-steel">
                        {item.category}
                      </span>
                      <span className="text-foreground-subtle" aria-hidden="true">
                        •
                      </span>
                      <time className="font-mono text-foreground-muted">
                        {item.publishedAt}
                      </time>
                    </div>

                    <h3 className="mt-1.5 text-base font-semibold leading-snug text-foreground transition-colors group-hover:text-brand-sky-dark">
                      {item.title}
                    </h3>

                    <p className="mt-1.5 line-clamp-2 text-justify text-xs leading-relaxed text-foreground-secondary sm:text-sm">
                      {item.summary}
                    </p>
                  </div>
                </Link>
              </article>
            </ScrollReveal>
          ))}
        </div>
      </div>
      )}
    </section>
  );
}
