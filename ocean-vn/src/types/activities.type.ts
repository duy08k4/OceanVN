/**
 * Enum loại bài viết theo schema `post_type`.
 * Giá trị `draft` chỉ dùng cho giao diện quản trị (admin), không hiển thị công khai.
 */
export type PublicPostType =
  | "news"
  | "activity"
  | "event"
  | "announcement"
  | "project";

export type PostType = PublicPostType | "draft";

/**
 * Thông tin hiển thị (nhãn tiếng Việt, màu sắc badge) cho từng loại bài viết.
 */
export interface PostTypeMeta {
  value: PostType;
  label: string;
  badgeClassName: string;
}

/**
 * Bản ghi ảnh bìa thu gọn trong danh sách bài viết (`GET /posts`, `GET /admin/posts`).
 */
export interface PostCoverAsset {
  id: string;
  post_id: string;
  url: string;
  is_primary: boolean;
  description: string | null;
}

/**
 * Bản ghi tài nguyên đầy đủ đính kèm bài viết (`post_assets`).
 */
export interface PostAsset extends PostCoverAsset {
  cloudinary_public_id?: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Bản ghi bài viết công khai dạng danh sách rút gọn từ `GET /posts`.
 */
export interface PostListItem {
  id: string;
  title: string;
  description: string | null;
  content_excerpt?: string | null;
  post_type: PostType;
  is_external: boolean;
  published_at: string | null;
  source_published_at: string | null;
  source_url: string | null;
  source_author: string | null;
  created_at: string;
  updated_at: string;
  assets: PostCoverAsset[];
  assets_count: number;
}

/**
 * Bản ghi bài viết quản trị dạng danh sách rút gọn từ `GET /admin/posts`.
 */
export interface AdminPostListItem {
  id: string;
  author_id?: string | null;
  author_name?: string | null;
  title: string;
  post_type: PostType;
  is_external: boolean;
  published_at: string | null;
  source_published_at: string | null;
  source_url: string | null;
  source_author: string | null;
  created_at: string;
  updated_at: string;
  assets: PostCoverAsset[];
  assets_count: number;
}

/**
 * Bản ghi bài viết (`posts`) kèm danh sách tài nguyên (`post_assets`).
 */
export interface Post {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  post_type: PostType;
  is_external: boolean;
  published_at: string | null;
  source_published_at: string | null;
  source_url: string | null;
  source_author: string | null;
  created_at: string;
  updated_at: string;
  assets: PostAsset[];
}

export type ActivityTypeFilter = "all" | PublicPostType;

export type ActivityTimeRange = "all" | "7d" | "30d" | "90d" | "year";

export type ActivitySortOrder = "desc" | "asc";
