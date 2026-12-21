import {
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  purgePublicCache,
} from "@/src/lib/apiClient";
import {
  cleanupReplacedOrDeletedCloudinaryAssets,
  saveWithCloudinaryMediaList,
} from "@/src/lib/cloudinary";
import { buildQueryString } from "@/src/screens/Admin/adminConfig";
import type { AdminPostListItem, Post, PostType } from "@/src/types";

export interface AdminPost extends Post {
  author_id?: string | null;
  author_name?: string | null;
}

export type AdminPostTypeFilter = "all" | PostType;
export type AdminPostPublishFilter =
  | "all"
  | "published"
  | "unpublished"
  | "scheduled";
export type AdminPostExternalFilter = "all" | "internal" | "external";

export interface AdminPostListParams {
  page?: number;
  limit?: number;
  search?: string;
  post_type?: AdminPostTypeFilter;
  is_external?: AdminPostExternalFilter;
  published_status?: AdminPostPublishFilter;
  sort?: "desc" | "asc";
}

export interface PaginatedAdminPostsResponse {
  items: AdminPostListItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface PostAssetDraftPayload {
  url: string;
  is_primary: boolean;
  description: string | null;
  cloudinary_public_id: string | null;
  pendingFile: File | null;
}

export interface AdminPostFormSubmitPayload {
  title: string;
  description: string | null;
  content: string | null;
  post_type: PostType;
  is_external: boolean;
  published_at: string | null;
  source_published_at: string | null;
  source_url: string | null;
  source_author: string | null;
  assets: PostAssetDraftPayload[];
}

interface PostAssetRequest {
  url: string;
  is_primary: boolean;
  description: string | null;
  cloudinary_public_id: string | null;
}

interface PostUpsertRequest {
  title: string;
  description: string | null;
  content: string | null;
  post_type: PostType;
  is_external: boolean;
  published_at: string | null;
  source_published_at: string | null;
  source_url: string | null;
  source_author: string | null;
  assets: PostAssetRequest[];
}

export const ADMIN_POSTS_QUERY_KEYS = {
  all: ["admin", "posts"] as const,
  list: (params: AdminPostListParams) =>
    ["admin", "posts", "list", params] as const,
  detail: (id: string) => ["admin", "posts", "detail", id] as const,
};

export function fetchAdminPosts(
  params: AdminPostListParams
): Promise<PaginatedAdminPostsResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
    post_type: params.post_type,
    is_external:
      params.is_external === "external"
        ? true
        : params.is_external === "internal"
          ? false
          : undefined,
    published_status: params.published_status,
    sort: params.sort,
  });
  return apiGet<PaginatedAdminPostsResponse>(`/admin/posts${qs}`);
}

export async function fetchAdminPostDetail(id: string): Promise<AdminPost> {
  const res = await apiGet<{ post: AdminPost }>(
    `/admin/posts/${encodeURIComponent(id)}`
  );
  return res.post;
}

export async function saveAdminPostWithMedia(
  editingId: string | null,
  draft: AdminPostFormSubmitPayload
): Promise<{
  message: string;
  post: AdminPost;
  removed_cloudinary_public_ids?: string[];
  cleanupFailedCount: number;
}> {
  const res = await saveWithCloudinaryMediaList({
    items: draft.assets,
    scope: "posts",
    saveFn: (resolvedAssets) => {
      const payload: PostUpsertRequest = {
        title: draft.title,
        description: draft.description,
        content: draft.content,
        post_type: draft.post_type,
        is_external: draft.is_external,
        published_at: draft.published_at,
        source_published_at: draft.source_published_at,
        source_url: draft.source_url,
        source_author: draft.source_author,
        assets: resolvedAssets.map((entry) => ({
          url: entry.url,
          is_primary: entry.item.is_primary,
          description: entry.item.description,
          cloudinary_public_id: entry.cloudinary_public_id,
        })),
      };

      if (editingId) {
        return apiPut<{
          message: string;
          post: AdminPost;
          removed_cloudinary_public_ids: string[];
        }>(`/admin/posts/${encodeURIComponent(editingId)}`, payload);
      }
      return apiPost<{
        message: string;
        post: AdminPost;
      }>("/admin/posts", payload);
    },
  });
  await purgePublicCache(editingId ? ["posts", `posts:${editingId}`] : ["posts"]);
  return res;
}

export async function deleteAdminPostWithCleanup(id: string): Promise<{
  message: string;
  id: string;
  deleted_cloudinary_public_ids: string[];
  cleanupFailedCount: number;
}> {
  const res = await apiDelete<{
    message: string;
    id: string;
    deleted_cloudinary_public_ids: string[];
  }>(`/admin/posts/${encodeURIComponent(id)}`);
  const cleanup = await cleanupReplacedOrDeletedCloudinaryAssets(
    res.deleted_cloudinary_public_ids
  );
  await purgePublicCache(["posts", `posts:${id}`]);
  return { ...res, cleanupFailedCount: cleanup.failedCount };
}
