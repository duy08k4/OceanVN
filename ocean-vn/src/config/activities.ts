import type {
  ActivityTimeRange,
  ActivityTypeFilter,
  PostTypeMeta,
  PublicPostType,
} from "@/src/types";

export const ACTIVITIES_PAGE_SIZE = 9;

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

export const DRAFT_POST_TYPE_META: PostTypeMeta = {
  value: "draft",
  label: "Bản nháp",
  badgeClassName: "border-border bg-surface-muted text-foreground-muted",
};

export const POST_TYPE_META_MAP: Record<PublicPostType, PostTypeMeta> =
  Object.fromEntries(
    PUBLIC_POST_TYPE_OPTIONS.map((item) => [item.value, item])
  ) as Record<PublicPostType, PostTypeMeta>;

export const ACTIVITY_TYPE_TABS: { value: ActivityTypeFilter; label: string }[] =
  [
    { value: "all", label: "Tất cả" },
    ...PUBLIC_POST_TYPE_OPTIONS.map((item) => ({
      value: item.value as PublicPostType,
      label: item.label,
    })),
  ];

export const TIME_RANGE_OPTIONS: { value: ActivityTimeRange; label: string }[] =
  [
    { value: "all", label: "Mọi thời điểm" },
    { value: "7d", label: "7 ngày qua" },
    { value: "30d", label: "30 ngày qua" },
    { value: "90d", label: "3 tháng qua" },
    { value: "year", label: "Năm nay" },
  ];
