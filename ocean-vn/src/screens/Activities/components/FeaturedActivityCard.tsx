import React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Globe, Images } from "lucide-react";
import { formatDateVi, getExternalDomain } from "@/src/lib/format";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import type { Post, PostListItem } from "@/src/types";
import { getPostAssetsCount, getPrimaryAsset } from "../postHelpers";
import PostTypeBadge from "./PostTypeBadge";

interface FeaturedActivityCardProps {
  post: Post | PostListItem;
}

export default function FeaturedActivityCard({
  post,
}: FeaturedActivityCardProps) {
  const primaryAsset = getPrimaryAsset(post);
  const assetsCount = getPostAssetsCount(post);
  const publishedDate = formatDateVi(post.published_at);
  const sourceDate = formatDateVi(post.source_published_at);
  const externalDomain = getExternalDomain(post.source_url);
  const isExternal = post.is_external && Boolean(post.source_url);

  const cardInner = (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
      <div
        className={
          isExternal
            ? "relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-brand-steel/45 bg-surface-muted transition-colors duration-200 group-hover:border-brand-steel lg:col-span-7"
            : "relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted transition-colors duration-200 group-hover:border-brand-sky/55 lg:col-span-7"
        }
      >
        <MediaPlaceholder
          imageUrl={primaryAsset?.url}
          alt={primaryAsset?.description ?? post.title}
          aspectHint="Ảnh nổi bật 16:10"
          priority
          cloudinaryVariant="full"
          className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />

        {isExternal && (
          <span className="glass-badge absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-brand-steel-dark">
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Nguồn ngoài • {externalDomain ?? "Liên kết"}</span>
            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="flex flex-col justify-between lg:col-span-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <PostTypeBadge postType={post.post_type} />
            {publishedDate && (
              <time
                dateTime={post.published_at ?? undefined}
                className="font-mono text-foreground-muted"
              >
                {publishedDate}
              </time>
            )}
            <span className="text-foreground-subtle" aria-hidden="true">
              •
            </span>
            <span
              className={
                isExternal
                  ? "font-medium text-brand-steel-dark"
                  : "font-medium text-foreground-muted"
              }
            >
              {isExternal ? "Bài dẫn nguồn" : "SVBVN biên soạn"}
            </span>
          </div>

          <h2 className="mt-3 text-2xl font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-brand-sky-dark sm:text-3xl">
            {post.title}
          </h2>

          {post.description && (
            <p className="mt-3 text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
              {post.description}
            </p>
          )}
        </div>

        {isExternal ? (
          <div className="mt-5 flex items-center justify-between gap-3 rounded-lg border border-brand-steel/25 bg-brand-steel-soft px-3.5 py-2.5 text-xs sm:text-sm">
            <div className="min-w-0">
              <p className="truncate font-semibold text-brand-steel-dark">
                {post.source_author ?? externalDomain ?? "Nguồn bên ngoài"}
              </p>
              {sourceDate && (
                <p className="font-mono text-xs text-foreground-muted">
                  Đăng gốc {sourceDate}
                </p>
              )}
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-background px-3 py-1.5 text-xs font-semibold text-brand-steel-dark transition-colors group-hover:bg-brand-steel group-hover:text-white">
              <span>Đọc tại nguồn</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-sky-dark transition-colors group-hover:text-brand-steel-dark">
              <span>Đọc chi tiết bài viết</span>
              <ArrowRight
                className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>

            {assetsCount > 1 && (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-foreground-muted">
                <Images className="h-3.5 w-3.5 text-brand-steel" aria-hidden="true" />
                <span>{assetsCount} ảnh tư liệu</span>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <article className="group border-b border-border pb-10 transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-0.5">
      {isExternal && post.source_url ? (
        <a
          href={post.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="block"
        >
          {cardInner}
        </a>
      ) : (
        <Link href={`/activities/${post.id}`} className="block">
          {cardInner}
        </Link>
      )}
    </article>
  );
}
