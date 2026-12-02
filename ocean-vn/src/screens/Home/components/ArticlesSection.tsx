import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { EditorialItem } from "@/src/types";
import MediaPlaceholder from "./MediaPlaceholder";

interface ArticlesSectionProps {
  items: EditorialItem[];
}

export default function ArticlesSection({ items }: ArticlesSectionProps) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="home-articles-heading"
      className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8"
    >
      <div className="flex flex-col gap-2 border-t border-border pt-14 sm:flex-row sm:items-end sm:justify-between">
        <div className="border-l-4 border-brand-steel pl-3.5">
          <h2
            id="home-articles-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Ghi chép & Kiến thức biển
          </h2>
          <p className="mt-1 text-sm text-foreground-muted">
            Bài viết phổ biến kiến thức, hướng dẫn đọc danh pháp và phương pháp ghi nhận ngoài thực địa.
          </p>
        </div>

        <Link
          href="/document"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-sky-dark transition-colors hover:text-brand-steel-dark"
        >
          <span>Đọc thêm tài liệu</span>
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <article key={item.id} className="group flex flex-col">
            <Link href={item.href} className="flex flex-1 flex-col">
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted">
                <MediaPlaceholder
                  imageUrl={item.imageUrl}
                  alt={item.imageAlt ?? item.title}
                  aspectHint="Ảnh bài viết 16:10"
                  className="transition-transform duration-300 group-hover:scale-[1.02]"
                />
              </div>

              <div className="mt-4 flex flex-1 flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded bg-brand-steel-soft px-2 py-0.5 font-semibold text-brand-steel-dark">
                      {item.category}
                    </span>
                    <time className="font-mono text-foreground-muted">
                      {item.publishedAt}
                    </time>
                    {item.metaLabel && (
                      <span className="text-foreground-subtle">
                        • {item.metaLabel}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2.5 text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-brand-sky-dark">
                    {item.title}
                  </h3>

                  <p className="mt-2 line-clamp-3 text-justify text-sm leading-relaxed text-foreground-secondary">
                    {item.summary}
                  </p>
                </div>
              </div>
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
