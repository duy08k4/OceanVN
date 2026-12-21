import React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Globe, Images } from "lucide-react";
import { formatDateVi, getExternalDomain } from "@/src/lib/format";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import type { Post, PostListItem } from "@/src/types";
import { getPostAssetsCount, getPrimaryAsset } from "../postHelpers";
import PostTypeBadge from "./PostTypeBadge";

interface ActivityCardProps {
  post: Post | PostListItem;
}

export default function ActivityCard({ post }: ActivityCardProps) {
  const primaryAsset = getPrimaryAsset(post);
  const assetsCount = getPostAssetsCount(post);
  const publishedDate = formatDateVi(post.published_at);
  const sourceDate = formatDateVi(post.source_published_at);
  const externalDomain = getExternalDomain(post.source_url);
  const isExternal = post.is_external && Boolean(post.source_url);

  const cardBody = (
    <>
      <div
        className={
          isExternal
            ? "relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-brand-steel/45 bg-surface-muted transition-colors duration-200 group-hover:border-brand-steel"
            : "relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted transition-colors duration-200 group-hover:border-brand-sky/55"
        }
      >
        <MediaPlaceholder
          imageUrl={primaryAsset?.url}
          alt={primaryAsset?.description ?? post.title}
          aspectHint="Ảnh hoạt động 16:10"
          className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />

        {isExternal && (
          <span className="glass-badge absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-brand-steel-dark">
            <Globe className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span>{externalDomain ?? "Nguồn ngoài"}</span>
            <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
          </span>
        )}
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-between">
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

          <h3 className="mt-2.5 line-clamp-2 text-lg font-semibold leading-snug text-foreground transition-colors group-hover:text-brand-sky-dark">
            {post.title}
          </h3>

          {post.description && (
            <p className="mt-2 line-clamp-3 text-justify text-sm leading-relaxed text-foreground-secondary">
              {post.description}
            </p>
          )}
        </div>

        {isExternal ? (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-lg border border-brand-steel/25 bg-brand-steel-soft px-3 py-2 text-xs">
            <div className="min-w-0">
              <p className="truncate font-medium text-brand-steel-dark">
                {post.source_author ?? externalDomain ?? "Nguồn bên ngoài"}
              </p>
              {sourceDate && (
                <p className="font-mono text-[11px] text-foreground-muted">
                  Đăng gốc {sourceDate}
                </p>
              )}
            </div>

            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-background px-2 py-1 font-semibold text-brand-steel-dark transition-colors group-hover:bg-brand-steel group-hover:text-white">
              <span>Mở nguồn</span>
              <ArrowUpRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden="true"
              />
            </span>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-brand-sky-dark">
              <span>Đọc bài viết</span>
              <ArrowRight
                className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
            {assetsCount > 1 && (
              <span className="inline-flex items-center gap-1 font-mono text-foreground-muted">
                <Images
                  className="h-3.5 w-3.5 text-brand-steel"
                  aria-hidden="true"
                />
                <span>{assetsCount} ảnh</span>
              </span>
            )}
          </div>
        )}
      </div>
    </>
  );

  return (
    <article className="group flex flex-1 flex-col transition-transform duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-0.5">
      {isExternal && post.source_url ? (
        <a
          href={post.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex flex-1 flex-col"
        >
          {cardBody}
        </a>
      ) : (
        <Link href={`/activities/${post.id}`} className="flex flex-1 flex-col">
          {cardBody}
        </Link>
      )}
    </article>
  );
}
