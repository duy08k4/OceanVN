import React from "react";
import Link from "next/link";
import { ArrowLeft, Calendar, ChevronRight } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import { formatDateVi } from "@/src/lib/format";
import type { Post } from "@/src/types";
import { getPrimaryAsset, getSecondaryAssets } from "./postHelpers";
import ActivityCard from "./components/ActivityCard";
import ActivityMediaGallery from "./components/ActivityMediaGallery";
import PostTypeBadge from "./components/PostTypeBadge";

interface ActivityDetailPageProps {
  post: Post;
  relatedPosts: Post[];
}

export default function ActivityDetailPage({
  post,
  relatedPosts,
}: ActivityDetailPageProps) {
  const primaryAsset = getPrimaryAsset(post);
  const secondaryAssets = getSecondaryAssets(post);
  const publishedDate = formatDateVi(post.published_at);
  const updatedDate = formatDateVi(post.updated_at);
  const paragraphs = (post.content ?? "")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <div className="bg-background text-foreground">
      <article className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Breadcrumb */}
        <nav
          aria-label="Đường dẫn trang"
          className="motion-enter-up flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted sm:text-sm"
        >
          <Link
            href="/"
            className="transition-colors hover:text-brand-sky-dark"
          >
            Trang chủ
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-foreground-subtle" aria-hidden="true" />
          <Link
            href="/activities"
            className="transition-colors hover:text-brand-sky-dark"
          >
            Hoạt động
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-foreground-subtle" aria-hidden="true" />
          <span className="line-clamp-1 font-medium text-foreground">
            {post.title}
          </span>
        </nav>

        {/* Nội dung bài viết tập trung ở bề rộng đọc chuẩn */}
        <div className="mx-auto mt-8 max-w-4xl">
          <div
            style={{ "--m-delay": "90ms" } as React.CSSProperties}
            className="motion-enter-up flex flex-wrap items-center gap-3 text-xs sm:text-sm"
          >
            <PostTypeBadge postType={post.post_type} />
            {publishedDate && (
              <span className="inline-flex items-center gap-1.5 font-mono text-foreground-muted">
                <Calendar className="h-3.5 w-3.5 text-brand-steel" aria-hidden="true" />
                <time dateTime={post.published_at ?? undefined}>
                  Đăng ngày {publishedDate}
                </time>
              </span>
            )}
            {updatedDate && updatedDate !== publishedDate && (
              <span className="font-mono text-xs text-foreground-subtle">
                (Cập nhật {updatedDate})
              </span>
            )}
          </div>

          <h1
            style={{ "--m-delay": "180ms" } as React.CSSProperties}
            className="motion-enter-up mt-4 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl"
          >
            {post.title}
          </h1>

          {post.description && (
            <p
              style={{ "--m-delay": "270ms" } as React.CSSProperties}
              className="motion-enter-up mt-4 border-l-4 border-brand-sky pl-4 text-justify text-base font-medium leading-relaxed text-foreground-secondary sm:text-lg"
            >
              {post.description}
            </p>
          )}

          {/* Ảnh bìa chính (is_primary), nội dung bài viết và thư viện ảnh phụ */}
          <ActivityMediaGallery
            title={post.title}
            primaryAsset={primaryAsset}
            secondaryAssets={secondaryAssets}
          >
            {paragraphs.length > 0 && (
              <div className="mt-8 space-y-5">
                {paragraphs.map((paragraph, index) => (
                  <ScrollReveal
                    key={index}
                    delayMs={Math.min(index, 3) * 55}
                    distance="sm"
                  >
                    <p className="text-justify text-base leading-relaxed text-foreground-secondary">
                      {paragraph}
                    </p>
                  </ScrollReveal>
                ))}
              </div>
            )}
          </ActivityMediaGallery>

          <div className="mt-10 border-t border-border pt-6">
            <Link
              href="/activities"
              className="motion-btn group inline-flex items-center gap-2 rounded-md border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
            >
              <ArrowLeft
                className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
                aria-hidden="true"
              />
              <span>Quay lại danh sách Hoạt động</span>
            </Link>
          </div>
        </div>
      </article>

      {/* Hoạt động liên quan */}
      {relatedPosts.length > 0 && (
        <section
          aria-labelledby="related-activities-heading"
          className="border-t border-border bg-surface py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal
              distance="sm"
              className="flex items-baseline justify-between gap-4"
            >
              <h2
                id="related-activities-heading"
                className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
              >
                Hoạt động &amp; Tin tức liên quan
              </h2>
              <Link
                href="/activities"
                className="text-sm font-semibold text-brand-sky-dark transition-colors hover:text-brand-steel-dark"
              >
                Xem tất cả
              </Link>
            </ScrollReveal>

            <div className="mt-8 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {relatedPosts.map((related, idx) => (
                <ScrollReveal
                  key={related.id}
                  delayMs={(idx % 3) * 110}
                  distance="lg"
                  className="flex flex-col"
                >
                  <ActivityCard post={related} />
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
