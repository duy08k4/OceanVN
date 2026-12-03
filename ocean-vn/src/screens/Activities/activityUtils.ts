import type {
  ActivityTimeRange,
  ActivityTypeFilter,
  Post,
  PostAsset,
  PublicPostType,
} from "@/src/types";

export interface PostTypeMeta {
  value: PublicPostType;
  label: string;
  badgeClassName: string;
}

export const PUBLIC_POST_TYPE_OPTIONS: PostTypeMeta[] = [
  {
    value: "news",
    label: "Tin tức",
    badgeClassName: "border-brand-sky/30 bg-brand-sky-soft text-brand-sky-dark",
  },
  {
    value: "activity",
    label: "Hoạt động",
    badgeClassName: "border-brand-steel/30 bg-brand-steel-soft text-brand-steel-dark",
  },
  {
    value: "event",
    label: "Sự kiện",
    badgeClassName: "border-status-safe/25 bg-status-safe-soft text-status-safe",
  },
  {
    value: "announcement",
    label: "Thông báo",
    badgeClassName: "border-brand-coral/25 bg-brand-coral-soft text-brand-coral-dark",
  },
  {
    value: "project",
    label: "Dự án",
    badgeClassName: "border-border-strong bg-surface-muted text-foreground-secondary",
  },
];

export const POST_TYPE_META_MAP: Record<PublicPostType, PostTypeMeta> =
  Object.fromEntries(
    PUBLIC_POST_TYPE_OPTIONS.map((item) => [item.value, item])
  ) as Record<PublicPostType, PostTypeMeta>;

export const ACTIVITY_TYPE_TABS: { value: ActivityTypeFilter; label: string }[] = [
  { value: "all", label: "Tất cả" },
  ...PUBLIC_POST_TYPE_OPTIONS.map((item) => ({
    value: item.value,
    label: item.label,
  })),
];

export const TIME_RANGE_OPTIONS: { value: ActivityTimeRange; label: string }[] = [
  { value: "all", label: "Mọi thời điểm" },
  { value: "7d", label: "7 ngày qua" },
  { value: "30d", label: "30 ngày qua" },
  { value: "90d", label: "3 tháng qua" },
  { value: "year", label: "Năm nay" },
];

export function isPublicPost(post: Post): boolean {
  return post.post_type !== "draft" && post.published_at !== null;
}

export function getPostTypeMeta(postType: Post["post_type"]): PostTypeMeta {
  if (postType === "draft") {
    return {
      value: "news",
      label: "Bản nháp",
      badgeClassName: "border-border bg-surface-muted text-foreground-muted",
    };
  }
  return POST_TYPE_META_MAP[postType];
}

export function getPrimaryAsset(post: Post): PostAsset | null {
  if (!post.assets || post.assets.length === 0) {
    return null;
  }
  return post.assets.find((asset) => asset.is_primary) ?? post.assets[0];
}

export function getSecondaryAssets(post: Post): PostAsset[] {
  const primary = getPrimaryAsset(post);
  if (!primary) {
    return [];
  }
  return post.assets.filter((asset) => asset.id !== primary.id);
}

/**
 * Định dạng ngày theo múi giờ Việt Nam (DD/MM/YYYY) ổn định giữa SSR và Client.
 */
export function formatDateVi(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

export function getExternalDomain(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}
