"use client";

import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { PUBLIC_POST_TYPE_OPTIONS } from "@/src/config";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import { useResponsiveAdminPagination } from "@/src/lib/device";
import { formatDateTimeVi } from "@/src/lib/format";
import { hasAnyPermission } from "@/src/lib/permissions";
import {
  getPostAssetsCount,
  getPostTypeMeta,
  getPrimaryAsset,
} from "@/src/screens/Activities/postHelpers";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { AdminPostListItem, Post } from "@/src/types";
import PostFormDrawer from "./components/PostFormDrawer";
import {
  ADMIN_POSTS_QUERY_KEYS,
  type AdminPostExternalFilter,
  type AdminPostFormSubmitPayload,
  type AdminPostPublishFilter,
  type AdminPostTypeFilter,
  deleteAdminPostWithCleanup,
  fetchAdminPosts,
  saveAdminPostWithMedia,
} from "./service";

function getPublishBadge(
  post: Pick<Post | AdminPostListItem, "post_type" | "published_at">,
  referenceNowMs: number
) {
  if (post.post_type === "draft" || !post.published_at) {
    return {
      label: "Chưa xuất bản",
      dotClassName: "bg-foreground-subtle",
      textClassName: "text-foreground-muted",
    };
  }
  const ts = new Date(post.published_at).getTime();
  if (referenceNowMs > 0 && ts > referenceNowMs) {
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
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canCreate = hasAnyPermission(role, permissions, [
    "posts::record::create",
  ]);
  const canUpdate = hasAnyPermission(role, permissions, [
    "posts::record::update",
  ]);
  const canDelete = hasAnyPermission(role, permissions, [
    "posts::record::delete",
  ]);

  const [typeFilter, setTypeFilter] = useState<AdminPostTypeFilter>("all");
  const [publishFilter, setPublishFilter] =
    useState<AdminPostPublishFilter>("all");
  const [externalFilter, setExternalFilter] =
    useState<AdminPostExternalFilter>("all");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const { page, pageSize, setPage } = useResponsiveAdminPagination();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<AdminPostListItem | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [deletingPost, setDeletingPost] = useState<AdminPostListItem | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listParams = {
    page,
    limit: pageSize,
    search: debouncedSearch || undefined,
    post_type: typeFilter,
    is_external: externalFilter,
    published_status: publishFilter,
    sort: sortOrder,
  };

  const postsQuery = useQuery({
    queryKey: ADMIN_POSTS_QUERY_KEYS.list(listParams),
    queryFn: () => fetchAdminPosts(listParams),
    placeholderData: (prev) => prev,
  });

  const saveMutation = useMutation({
    mutationFn: (vars: {
      editingId: string | null;
      payload: AdminPostFormSubmitPayload;
    }) => saveAdminPostWithMedia(vars.editingId, vars.payload),
    onSuccess: async (res, vars) => {
      setDrawerError(null);
      setDrawerOpen(false);
      setEditingPost(null);
      if (!vars.editingId) setPage(1);
      await queryClient.invalidateQueries({
        queryKey: ADMIN_POSTS_QUERY_KEYS.all,
      });
      toast.success(
        vars.editingId
          ? `Đã cập nhật bài viết "${res.post.title}".`
          : `Đã lưu bài viết "${res.post.title}".`
      );
      if (res.cleanupFailedCount > 0) {
        toast.warning(
          `Bài viết đã lưu, nhưng ${res.cleanupFailedCount} ảnh cũ trên Cloudinary chưa xóa được.`
        );
      }
    },
    onError: (err) => {
      const msg = formatAdminErrorMessage(err);
      setDrawerError(msg);
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (post: AdminPostListItem) => deleteAdminPostWithCleanup(post.id),
    onSuccess: async (res, post) => {
      setDeletingPost(null);
      if (posts.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      await queryClient.invalidateQueries({
        queryKey: ADMIN_POSTS_QUERY_KEYS.all,
      });
      toast.success(`Đã xóa bài viết "${post.title}".`);
      if (res.cleanupFailedCount > 0) {
        toast.warning(
          `Đã xóa bài viết khỏi CSDL, nhưng ${res.cleanupFailedCount} ảnh trên Cloudinary chưa dọn dẹp được.`
        );
      }
    },
    onError: (err) => {
      toast.error(formatAdminErrorMessage(err));
    },
  });

  const posts = postsQuery.data?.items ?? [];
  const total = postsQuery.data?.total ?? 0;
  const currentPage = postsQuery.data?.page ?? page;
  const referenceNowMs = postsQuery.dataUpdatedAt;

  useEffect(() => {
    if (postsQuery.isError && !postsQuery.isFetching) {
      toast.error(formatAdminErrorMessage(postsQuery.error), {
        id: "admin-posts-load-error",
      });
    }
  }, [postsQuery.isError, postsQuery.isFetching, postsQuery.error]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Bài viết & Hoạt động"
        description="Quản lý bản nháp, bài viết nội bộ, lịch đăng và các bài dẫn nguồn."
        meta={`${total} bài viết`}
        isUpdating={postsQuery.isFetching && !postsQuery.isPending}
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => {
                setDrawerError(null);
                setEditingPost(null);
                setDrawerOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Viết bài mới</span>
            </button>
          ) : undefined
        }
      />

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
                setTypeFilter(tab.value as AdminPostTypeFilter);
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

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
          <div className="relative sm:col-span-3 lg:flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tiêu đề, mô tả, nguồn tác giả..."
              className="h-9 w-full rounded-md border border-border-strong bg-background pr-3 pl-9 text-sm focus:border-foreground focus:outline-none"
            />
          </div>

          <select
            value={publishFilter}
            onChange={(e) => {
              setPublishFilter(e.target.value as AdminPostPublishFilter);
              setPage(1);
            }}
            aria-label="Trạng thái xuất bản"
            className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="published">Đã xuất bản</option>
            <option value="unpublished">Chưa xuất bản</option>
            <option value="scheduled">Hẹn giờ đăng</option>
          </select>

          <select
            value={externalFilter}
            onChange={(e) => {
              setExternalFilter(e.target.value as AdminPostExternalFilter);
              setPage(1);
            }}
            aria-label="Hình thức bài viết"
            className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
          >
            <option value="all">Nội bộ & Nguồn ngoài</option>
            <option value="internal">Tự biên soạn</option>
            <option value="external">Dẫn nguồn ngoài</option>
          </select>

          <select
            value={sortOrder}
            onChange={(e) => {
              setSortOrder(e.target.value as "desc" | "asc");
              setPage(1);
            }}
            aria-label="Sắp xếp"
            className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
          >
            <option value="desc">Mới nhất</option>
            <option value="asc">Cũ nhất</option>
          </select>
        </div>
      </div>

      {postsQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách bài viết...</span>
        </div>
      ) : postsQuery.isError && posts.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatAdminErrorMessage(postsQuery.error)}</span>
          <button
            type="button"
            onClick={() => void postsQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {postsQuery.isError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-2.5 text-xs text-status-danger">
              <span>{formatAdminErrorMessage(postsQuery.error)}</span>
              <button
                type="button"
                onClick={() => void postsQuery.refetch()}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-status-danger/30 bg-background px-2.5 font-medium text-foreground hover:bg-surface"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          )}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div
            className={cn(
              "divide-y divide-border transition-opacity duration-150 md:hidden",
              postsQuery.isFetching &&
                !postsQuery.isPending &&
                "pointer-events-none opacity-60"
            )}
          >
            {posts.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Không tìm thấy bài viết nào phù hợp.
              </p>
            ) : (
              posts.map((post) => {
                const typeMeta = getPostTypeMeta(post.post_type);
                const publishMeta = getPublishBadge(post, referenceNowMs);
                const cover = getPrimaryAsset(post);

                return (
                  <div key={post.id} className="space-y-2.5 p-4">
                    <div className="flex items-start gap-3">
                      <div className="h-12 w-16 shrink-0 overflow-hidden rounded border border-border bg-surface-muted">
                        {cover ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={getOptimizedCloudinaryUrl(cover.url, "card")}
                            alt={post.title}
                            className="h-full w-full object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-medium text-foreground">
                          {post.title}
                        </p>
                        <p className="mt-0.5 text-xs text-foreground-muted">
                          {post.is_external ? (
                            <span className="inline-flex items-center gap-1">
                              <ExternalLink
                                className="h-3 w-3 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                Nguồn ngoài ({post.source_author || "Chưa rõ"})
                              </span>
                            </span>
                          ) : post.author_name ? (
                            `Biên soạn: ${post.author_name}`
                          ) : (
                            "Tự biên soạn"
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="rounded border border-border bg-surface px-2 py-0.5 font-medium text-foreground-secondary">
                        {typeMeta.label}
                      </span>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 font-medium",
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
                      <span className="font-mono text-foreground-muted">
                        {getPostAssetsCount(post)} ảnh
                      </span>
                      {post.published_at && (
                        <span className="font-mono text-[11px] text-foreground-subtle">
                          {formatDateTimeVi(post.published_at)}
                        </span>
                      )}
                    </div>

                    {(canUpdate || canDelete) && (
                      <div className="flex items-center justify-end gap-1.5 pt-0.5">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerError(null);
                              setEditingPost(post);
                              setDrawerOpen(true);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                          >
                            <Edit3
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>Sửa</span>
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeletingPost(post)}
                            aria-label={`Xóa ${post.title}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                          >
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="px-4 py-2.5">Bài viết</th>
                  <th className="px-3 py-2.5">Phân loại</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-3 py-2.5">Xuất bản</th>
                  <th className="px-3 py-2.5">Ảnh</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  )}
                </tr>
              </thead>
              <tbody
                className={cn(
                  "divide-y divide-border transition-opacity duration-150",
                  postsQuery.isFetching &&
                    !postsQuery.isPending &&
                    "pointer-events-none opacity-60"
                )}
              >
                {posts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canUpdate || canDelete ? 6 : 5}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Không tìm thấy bài viết nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  posts.map((post) => {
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
                                  src={getOptimizedCloudinaryUrl(
                                    cover.url,
                                    "card"
                                  )}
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
                                    <ExternalLink
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    Nguồn ngoài ({post.source_author || "Chưa rõ"})
                                  </span>
                                ) : post.author_name ? (
                                  `Biên soạn: ${post.author_name}`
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
                          {getPostAssetsCount(post)}
                        </td>
                        {(canUpdate || canDelete) && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canUpdate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDrawerError(null);
                                    setEditingPost(post);
                                    setDrawerOpen(true);
                                  }}
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                                >
                                  <Edit3
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                  <span>Sửa</span>
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => setDeletingPost(post)}
                                  aria-label={`Xóa ${post.title}`}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <AdminPagination
            page={currentPage}
            pageSize={pageSize}
            total={total}
            itemLabel="bài viết"
            onPageChange={setPage}
          />
          </div>
        </div>
      )}

      <PostFormDrawer
        open={drawerOpen}
        initialPost={editingPost}
        isSaving={saveMutation.isPending}
        serverError={drawerError}
        onClose={() => {
          if (saveMutation.isPending) return;
          setDrawerOpen(false);
          setEditingPost(null);
          setDrawerError(null);
        }}
        onSave={(payload) =>
          saveMutation.mutate({
            editingId: editingPost?.id ?? null,
            payload,
          })
        }
      />

      <AdminModal
        open={Boolean(deletingPost)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeletingPost(null);
        }}
        title="Xác nhận xóa bài viết"
        description={
          deletingPost
            ? `Bài viết "${deletingPost.title}" và các ảnh Cloudinary gắn với bài viết sẽ bị xóa.`
            : undefined
        }
        maxWidthClassName="max-w-md"
        footer={
          <>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => setDeletingPost(null)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={deleteMutation.isPending || !deletingPost}
              onClick={() => {
                if (deletingPost) deleteMutation.mutate(deletingPost);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-status-danger px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {deleteMutation.isPending && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{deleteMutation.isPending ? "Đang xóa..." : "Xóa bài viết"}</span>
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-foreground-muted">
          Thao tác này không thể hoàn tác. Bạn có thể chuyển bài viết sang Bản nháp nếu chỉ muốn ẩn tạm thời.
        </p>
      </AdminModal>
    </div>
  );
}
