import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { EditorialItem } from "@/src/types";
import MediaPlaceholder from "./MediaPlaceholder";

interface NewsSectionProps {
  items: EditorialItem[];
}

export default function NewsSection({ items }: NewsSectionProps) {
  if (items.length === 0) return null;

  const [featured, ...rest] = items;

  return (
    <section
      aria-labelledby="home-news-heading"
      className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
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
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-sky-dark transition-colors hover:text-brand-steel-dark"
        >
          <span>Xem tất cả hoạt động</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Tin nổi bật bên trái */}
        <article className="group lg:col-span-7">
          <Link href={featured.href} className="block">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted">
              <MediaPlaceholder
                imageUrl={featured.imageUrl}
                alt={featured.imageAlt ?? featured.title}
                aspectHint="Ảnh hoạt động 16:10"
                className="transition-transform duration-300 group-hover:scale-[1.02]"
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

        {/* Các tin còn lại xếp dọc bên phải */}
        <div className="flex flex-col divide-y divide-border border-t border-border lg:col-span-5 lg:border-t-0">
          {rest.map((item) => (
            <article key={item.id} className="group py-5 first:pt-5 lg:first:pt-0">
              <Link
                href={item.href}
                className="flex flex-col gap-4 sm:flex-row sm:items-start"
              >
                <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg border border-border bg-surface-muted sm:w-36">
                  <MediaPlaceholder
                    imageUrl={item.imageUrl}
                    alt={item.imageAlt ?? item.title}
                    aspectHint="4:3"
                    className="transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>

                <div className="min-w-0 flex-1">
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
          ))}
        </div>
      </div>
    </section>
  );
}
