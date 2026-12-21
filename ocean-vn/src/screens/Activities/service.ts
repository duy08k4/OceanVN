import {
  apiGet,
  buildQueryString,
  type NextFetchCacheConfig,
} from "@/src/lib/apiClient";
import type {
  ActivitySortOrder,
  ActivityTimeRange,
  ActivityTypeFilter,
  Post,
  PostListItem,
} from "@/src/types";

export interface PublicPostListParams {
  page?: number;
  limit?: number;
  search?: string;
  post_type?: ActivityTypeFilter;
  time_range?: ActivityTimeRange;
  sort?: ActivitySortOrder;
}

export interface PaginatedPublicPostsResponse {
  items: PostListItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
  counts_by_type: Record<ActivityTypeFilter, number>;
}

export interface PublicPostDetailResponse {
  post: Post;
  related_posts: Post[];
}

export const PUBLIC_POSTS_QUERY_KEYS = {
  all: ["public", "posts"] as const,
  list: (params: PublicPostListParams) =>
    ["public", "posts", "list", params] as const,
  detail: (id: string) => ["public", "posts", "detail", id] as const,
};

export function fetchPublicPosts(
  params: PublicPostListParams,
  options?: { cache?: RequestCache; next?: NextFetchCacheConfig }
): Promise<PaginatedPublicPostsResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
    post_type: params.post_type,
    time_range: params.time_range,
    sort: params.sort,
  });
  return apiGet<PaginatedPublicPostsResponse>(`/posts${qs}`, {
    auth: false,
    cache: options?.cache,
    next: options?.next,
  });
}

export function fetchPublicPostDetail(
  id: string,
  options?: { cache?: RequestCache; next?: NextFetchCacheConfig }
): Promise<PublicPostDetailResponse> {
  return apiGet<PublicPostDetailResponse>(
    `/posts/${encodeURIComponent(id)}`,
    { auth: false, cache: options?.cache, next: options?.next }
  );
}
