import React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ExternalLink, Images } from "lucide-react";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import type { Post } from "@/src/types";
import {
  formatDateVi,
  getExternalDomain,
  getPrimaryAsset,
} from "../activityUtils";
import PostTypeBadge from "./PostTypeBadge";

interface FeaturedActivityCardProps {
  post: Post;
}

export default function FeaturedActivityCard({
  post,
}: FeaturedActivityCardProps) {
  const primaryAsset = getPrimaryAsset(post);
  const publishedDate = formatDateVi(post.published_at);
  const sourceDate = formatDateVi(post.source_published_at);
  const externalDomain = getExternalDomain(post.source_url);
  const isExternal = post.is_external && Boolean(post.source_url);

  const cardInner = (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted lg:col-span-7">
        <MediaPlaceholder
          imageUrl={primaryAsset?.url}
          alt={primaryAsset?.description ?? post.title}
          aspectHint="Ảnh nổi bật 16:10"
          priority
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />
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
            {isExternal && (
              <span className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 font-medium text-brand-steel-dark">
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>{externalDomain ?? "Nguồn ngoài"}</span>
              </span>
            )}
          </div>

          <h2 className="mt-3 text-2xl font-bold leading-snug tracking-tight text-foreground transition-colors group-hover:text-brand-sky-dark sm:text-3xl">
            {post.title}
          </h2>

          {post.description && (
            <p className="mt-3 text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
              {post.description}
            </p>
          )}

          {isExternal && (post.source_author || sourceDate) && (
            <p className="mt-3 text-xs text-foreground-muted">
              Nguồn: {post.source_author ?? externalDomain ?? "Tác giả ngoài hệ thống"}
              {sourceDate ? (
                <span className="font-mono"> • Đăng gốc {sourceDate}</span>
              ) : null}
            </p>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-sky-dark transition-colors group-hover:text-brand-steel-dark">
            <span>{isExternal ? "Đọc bài viết gốc" : "Xem chi tiết bài viết"}</span>
            {isExternal ? (
              <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </span>

          {!isExternal && post.assets.length > 1 && (
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-foreground-muted">
              <Images className="h-3.5 w-3.5 text-brand-steel" aria-hidden="true" />
              <span>{post.assets.length} ảnh tư liệu</span>
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <article className="group border-b border-border pb-10">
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
