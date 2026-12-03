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

interface ActivityCardProps {
  post: Post;
}

export default function ActivityCard({ post }: ActivityCardProps) {
  const primaryAsset = getPrimaryAsset(post);
  const publishedDate = formatDateVi(post.published_at);
  const sourceDate = formatDateVi(post.source_published_at);
  const externalDomain = getExternalDomain(post.source_url);
  const isExternal = post.is_external && Boolean(post.source_url);

  const cardBody = (
    <>
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted">
        <MediaPlaceholder
          imageUrl={primaryAsset?.url}
          alt={primaryAsset?.description ?? post.title}
          aspectHint="Ảnh hoạt động 16:10"
          className="transition-transform duration-300 group-hover:scale-[1.02]"
        />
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
            {isExternal && (
              <span className="inline-flex items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 text-[11px] font-medium text-brand-steel-dark">
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                <span>{externalDomain ?? "Nguồn ngoài"}</span>
              </span>
            )}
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

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
          {isExternal ? (
            <>
              <span className="truncate text-foreground-muted">
                {post.source_author ?? externalDomain ?? "Nguồn bên ngoài"}
                {sourceDate ? (
                  <span className="font-mono"> • {sourceDate}</span>
                ) : null}
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-brand-sky-dark">
                <span>Mở nguồn</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1 font-semibold text-brand-sky-dark">
                <span>Xem chi tiết</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              {post.assets.length > 1 && (
                <span className="inline-flex items-center gap-1 font-mono text-foreground-muted">
                  <Images className="h-3.5 w-3.5 text-brand-steel" aria-hidden="true" />
                  <span>{post.assets.length} ảnh</span>
                </span>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );

  return (
    <article className="group flex flex-col">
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
