import {
  DRAFT_POST_TYPE_META,
  POST_TYPE_META_MAP,
} from "@/src/config";
import type {
  Post,
  PostAsset,
  PostCoverAsset,
  PostListItem,
  PostTypeMeta,
} from "@/src/types";

export function isPublicPost(
  post: Pick<Post | PostListItem, "post_type" | "published_at">
): boolean {
  return post.post_type !== "draft" && post.published_at !== null;
}

export function getPostTypeMeta(postType: Post["post_type"]): PostTypeMeta {
  if (postType === "draft") {
    return DRAFT_POST_TYPE_META;
  }
  return POST_TYPE_META_MAP[postType];
}

export function getPrimaryAsset<T extends PostCoverAsset>(post: {
  assets?: T[] | null;
}): T | null {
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

export function getPostAssetsCount(post: {
  assets?: unknown[];
  assets_count?: number;
}): number {
  return post.assets_count ?? post.assets?.length ?? 0;
}
