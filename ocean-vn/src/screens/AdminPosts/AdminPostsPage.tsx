"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { Edit3, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import { PUBLIC_POST_TYPE_OPTIONS } from "@/src/config";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import { formatDateTimeVi, normalizeVietnameseText } from "@/src/lib/format";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { MOCK_POSTS } from "@/src/screens/Activities/activitiesData";
import { getPostTypeMeta, getPrimaryAsset } from "@/src/screens/Activities/postHelpers";
import type { Post, PostType } from "@/src/types";
import PostFormDrawer from "./components/PostFormDrawer";

type TypeFilter = "all" | PostType;
type PublishFilter = "all" | "published" | "unpublished" | "scheduled";
const PAGE_SIZE = 10;

function getPublishBadge(post: Post, referenceNowMs: number) {
  if (post.post_type === "draft" || !post.published_at) {
    return {
      label: "Chưa xuất bản",
      dotClassName: "bg-foreground-subtle",
      textClassName: "text-foreground-muted",
    };
  }
  const ts = new Date(post.published_at).getTime();
  if (ts > referenceNowMs) {
    return {
      label: "Hẹn giờ",
      dotClassName: "bg-status-warning",
      textClassName: "text-status-warning",
    };
  }
  return {
    label: "Đã xuất bản",
    dotClassName: "bg-status-safe",
    textClassName: "text-foreground-secondary",
  };
}

export default function AdminPostsPage() {
  const [referenceNowMs] = useState(() => Date.now());
  const [posts, setPosts] = useState<Post[]>(MOCK_POSTS);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [publishFilter, setPublishFilter] = useState<PublishFilter>("all");
  const [externalFilter, setExternalFilter] = useState<
    "all" | "internal" | "external"
  >("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeVietnameseText(query);
    return posts.filter((post) => {
      if (typeFilter !== "all" && post.post_type !== typeFilter) return false;
      if (externalFilter === "internal" && post.is_external) return false;
      if (externalFilter === "external" && !post.is_external) return false;

      if (publishFilter !== "all") {
        const isUnpublished = post.post_type === "draft" || !post.published_at;
        const isScheduled =
          !isUnpublished &&
          post.published_at !== null &&
          new Date(post.published_at).getTime() > referenceNowMs;
        if (publishFilter === "unpublished" && !isUnpublished) return false;
        if (publishFilter === "scheduled" && !isScheduled) return false;
        if (publishFilter === "published" && (isUnpublished || isScheduled)) {
          return false;
        }
      }

      if (!q) return true;
      return [
        post.title,
        post.description ?? "",
        post.source_author ?? "",
      ].some((f) => normalizeVietnameseText(f).includes(q));
    });
  }, [posts, typeFilter, publishFilter, externalFilter, query, referenceNowMs]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedPosts = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  function handleSave(next: Post) {
    setPosts((prev) => {
      const exists = prev.some((p) => p.id === next.id);
      return exists
        ? prev.map((p) => (p.id === next.id ? next : p))
        : [next, ...prev];
    });
    setDrawerOpen(false);
    const msg = editingPost
      ? `Đã cập nhật bài viết "${next.title}".`
      : `Đã lưu bài viết "${next.title}".`;
    setNotice(msg);
    toast.success(msg);
  }

  function handleDelete(post: Post) {
    setPosts((prev) => prev.filter((p) => p.id !== post.id));
    const msg = `Đã xóa bài viết "${post.title}".`;
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Bài viết & Hoạt động"
        description="Quản lý bản nháp, bài viết nội bộ, lịch đăng và các bài dẫn nguồn."
        meta={`${filtered.length} bài viết`}
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingPost(null);
              setDrawerOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Viết bài mới</span>
          </button>
        }
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs text-foreground">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-medium text-foreground-muted hover:text-foreground"
          >
            Đóng
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "all", label: "Tất cả" },
            { value: "draft", label: "Bản nháp" },
            ...PUBLIC_POST_TYPE_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
            })),
          ].map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => {
                setTypeFilter(tab.value as TypeFilter);
                setPage(1);
              }}
              className={cn(
                "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                typeFilter === tab.value
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-background text-foreground-muted hover:bg-surface hover:text-foreground"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tiêu đề, mô tả, nguồn tác giả..."
              className="h-9 w-full rounded-md border border-border-strong bg-background pr-3 pl-9 text-sm focus:border-foreground focus:outline-none"
            />
          </div>

          <select
            value={publishFilter}
            onChange={(e) => {
              setPublishFilter(e.target.value as PublishFilter);
              setPage(1);
            }}
            aria-label="Trạng thái xuất bản"
            className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="published">Đã xuất bản</option>
            <option value="unpublished">Chưa xuất bản</option>
            <option value="scheduled">Hẹn giờ đăng</option>
          </select>

          <select
            value={externalFilter}
            onChange={(e) => {
              setExternalFilter(
                e.target.value as "all" | "internal" | "external"
              );
              setPage(1);
            }}
            aria-label="Hình thức bài viết"
            className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
          >
            <option value="all">Nội bộ & Nguồn ngoài</option>
            <option value="internal">Tự biên soạn</option>
            <option value="external">Dẫn nguồn ngoài</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                <th className="px-4 py-2.5">Bài viết</th>
                <th className="px-3 py-2.5">Phân loại</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-3 py-2.5">Xuất bản</th>
                <th className="px-3 py-2.5">Ảnh</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paginatedPosts.map((post) => {
                const typeMeta = getPostTypeMeta(post.post_type);
                const publishMeta = getPublishBadge(post, referenceNowMs);
                const cover = getPrimaryAsset(post);

                return (
                  <tr key={post.id} className="hover:bg-surface/70">
                    <td className="max-w-md px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-14 shrink-0 overflow-hidden rounded border border-border bg-surface-muted">
                          {cover ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={getOptimizedCloudinaryUrl(cover.url, "card")}
                              alt={post.title}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0">
                          <p className="line-clamp-1 font-medium text-foreground">
                            {post.title}
                          </p>
                          <p className="mt-0.5 text-xs text-foreground-muted">
                            {post.is_external ? (
                              <span className="inline-flex items-center gap-1">
                                <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                Nguồn ngoài ({post.source_author || "Chưa rõ"})
                              </span>
                            ) : (
                              "Tự biên soạn"
                            )}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs font-medium text-foreground-secondary">
                      {typeMeta.label}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-xs font-medium",
                          publishMeta.textClassName
                        )}
                      >
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            publishMeta.dotClassName
                          )}
                          aria-hidden="true"
                        />
                        <span>{publishMeta.label}</span>
                      </span>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-foreground-muted">
                      {post.published_at
                        ? formatDateTimeVi(post.published_at)
                        : "—"}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-foreground-muted">
                      {post.assets.length}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPost(post);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(post)}
                          aria-label={`Xóa ${post.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          itemLabel="bài viết"
          onPageChange={setPage}
        />
      </div>

      <PostFormDrawer
        open={drawerOpen}
        initialPost={editingPost}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
