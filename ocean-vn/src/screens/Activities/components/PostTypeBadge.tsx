import React from "react";
import { cn } from "@/src/lib/cn";
import type { Post } from "@/src/types";
import { getPostTypeMeta } from "../activityUtils";

interface PostTypeBadgeProps {
  postType: Post["post_type"];
  className?: string;
}

export default function PostTypeBadge({
  postType,
  className,
}: PostTypeBadgeProps) {
  const meta = getPostTypeMeta(postType);

  return (
    <span
      className={cn(
        "inline-flex items-center rounded border px-2 py-0.5 text-xs font-semibold",
        meta.badgeClassName,
        className
      )}
    >
      {meta.label}
    </span>
  );
}
