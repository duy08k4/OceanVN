"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Image as ImageIcon, Loader2, Plus, RefreshCw, Star, Trash2 } from "lucide-react";
import { PUBLIC_POST_TYPE_OPTIONS } from "@/src/config";
import { cn } from "@/src/lib/cn";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminImageUploadField, {
  type AdminImageFieldValue,
} from "@/src/screens/Admin/components/AdminImageUploadField";
import type { AdminPostListItem, Post, PostType } from "@/src/types";
import {
  ADMIN_POSTS_QUERY_KEYS,
  type AdminPostFormSubmitPayload,
  fetchAdminPostDetail,
} from "../service";

interface PostFormDrawerProps {
  open: boolean;
  initialPost: AdminPostListItem | Post | null;
  isSaving?: boolean;
  serverError?: string | null;
  onClose: () => void;
  onSave: (payload: AdminPostFormSubmitPayload) => void;
}

interface DraftPostAsset {
  localKey: string;
  image: AdminImageFieldValue;
  is_primary: boolean;
  description: string;
}

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function isValidHttpUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function PostFormDrawerContent({
  initialPost,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: Omit<PostFormDrawerProps, "open" | "initialPost"> & {
  initialPost: Post | null;
}) {
  const [title, setTitle] = useState(initialPost?.title ?? "");
  const [description, setDescription] = useState(
    initialPost?.description ?? ""
  );
  const [content, setContent] = useState(initialPost?.content ?? "");
  const [postType, setPostType] = useState<PostType>(
    initialPost?.post_type ?? "draft"
  );
  const [isExternal, setIsExternal] = useState(
    initialPost?.is_external ?? false
  );
  const [publishedAt, setPublishedAt] = useState<string | null>(
    initialPost?.published_at ?? null
  );
  const [sourcePublishedAt, setSourcePublishedAt] = useState<string | null>(
    initialPost?.source_published_at ?? null
  );
  const [sourceUrl, setSourceUrl] = useState(initialPost?.source_url ?? "");
  const [sourceAuthor, setSourceAuthor] = useState(
    initialPost?.source_author ?? ""
  );
  const [assets, setAssets] = useState<DraftPostAsset[]>(() =>
    (initialPost?.assets ?? []).map((asset, idx) => ({
      localKey: asset.id || `asset-${idx}`,
      image: {
        url: asset.url,
        cloudinary_public_id: asset.cloudinary_public_id ?? null,
        pendingFile: null,
      },
      is_primary: asset.is_primary,
      description: asset.description ?? "",
    }))
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const errorMessage = validationError ?? serverError;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setValidationError("Vui lòng nhập tiêu đề bài viết.");
      return;
    }

    const trimmedSourceUrl = sourceUrl.trim();
    if (isExternal) {
      if (!trimmedSourceUrl) {
        setValidationError(
          "Bài dẫn nguồn ngoài bắt buộc nhập đường dẫn bài gốc."
        );
        return;
      }
      if (!isValidHttpUrl(trimmedSourceUrl)) {
        setValidationError(
          "Đường dẫn bài gốc phải bắt đầu bằng http:// hoặc https://."
        );
        return;
      }
    } else if (trimmedSourceUrl && !isValidHttpUrl(trimmedSourceUrl)) {
      setValidationError(
        "Đường dẫn bài gốc phải bắt đầu bằng http:// hoặc https://."
      );
      return;
    }

    const trimmedContent = content.trim();
    if (!isExternal && postType !== "draft" && !trimmedContent) {
      setValidationError(
        "Bài viết tự biên soạn công khai bắt buộc có nội dung chi tiết (hoặc chuyển sang Bản nháp)."
      );
      return;
    }

    const hasIncompleteAsset = assets.some(
      (asset) => !asset.image.pendingFile && !asset.image.url.trim()
    );
    if (hasIncompleteAsset) {
      setValidationError(
        "Vui lòng tải ảnh từ máy hoặc nhập URL cho từng mục ảnh (hoặc xóa mục trống)."
      );
      return;
    }

    setValidationError(null);
    onSave({
      title: trimmedTitle,
      description: description.trim() || null,
      content: trimmedContent || null,
      post_type: postType,
      is_external: isExternal,
      published_at: postType === "draft" ? null : publishedAt,
      source_published_at: isExternal ? sourcePublishedAt : null,
      source_url: isExternal ? trimmedSourceUrl || null : null,
      source_author: isExternal ? sourceAuthor.trim() || null : null,
      assets: assets.map((asset) => ({
        url: asset.image.url.trim(),
        is_primary: asset.is_primary,
        description: asset.description.trim() || null,
        cloudinary_public_id: asset.image.cloudinary_public_id,
        pendingFile: asset.image.pendingFile,
      })),
    });
  }

  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title={initialPost ? "Chỉnh sửa bài viết" : "Tạo bài viết mới"}
      maxWidthClassName="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="post-editor-form"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu bài viết"}</span>
          </button>
        </>
      }
    >
      <form id="post-editor-form" onSubmit={handleSubmit} className="space-y-5">
        {errorMessage && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-medium text-foreground">
              Tiêu đề bài viết <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              value={title}
              disabled={isSaving}
              onChange={(e) => {
                setValidationError(null);
                setTitle(e.target.value);
              }}
              placeholder="Ví dụ: Ghi nhận hơn 85 loài cá rạn tại vịnh Nha Trang"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Phân loại bài viết
            </label>
            <select
              value={postType}
              disabled={isSaving}
              onChange={(e) => {
                const nextType = e.target.value as PostType;
                setValidationError(null);
                setPostType(nextType);
                if (nextType === "draft") {
                  setPublishedAt(null);
                }
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            >
              <option value="draft">Bản nháp</option>
              {PUBLIC_POST_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-foreground">
                Thời điểm xuất bản
              </label>
              {publishedAt && postType !== "draft" && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setPublishedAt(null)}
                  className="text-[11px] font-medium text-brand-steel hover:underline disabled:opacity-60"
                >
                  Chưa xuất bản
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              disabled={isSaving || postType === "draft"}
              value={postType === "draft" ? "" : toDatetimeLocalValue(publishedAt)}
              onChange={(e) =>
                setPublishedAt(
                  e.target.value ? new Date(e.target.value).toISOString() : null
                )
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs disabled:opacity-60"
            />
            {postType === "draft" && (
              <p className="text-[11px] text-foreground-muted">
                Bản nháp chưa xuất bản công khai.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5">
          <div>
            <p className="text-xs font-medium text-foreground">
              Hình thức nội dung
            </p>
            <p className="mt-0.5 text-[11px] text-foreground-muted">
              Bài nguồn ngoài chỉ hiển thị công khai sau khi đủ điều kiện pháp lý ICP.
            </p>
          </div>
          <div className="inline-flex rounded-md border border-border bg-background p-0.5 text-xs font-medium">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setValidationError(null);
                setIsExternal(false);
              }}
              className={cn(
                "rounded px-3 py-1 transition-colors disabled:opacity-60",
                !isExternal
                  ? "bg-foreground font-semibold text-background"
                  : "text-foreground-muted"
              )}
            >
              Tự biên soạn
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setValidationError(null);
                setIsExternal(true);
              }}
              className={cn(
                "rounded px-3 py-1 transition-colors disabled:opacity-60",
                isExternal
                  ? "bg-foreground font-semibold text-background"
                  : "text-foreground-muted"
              )}
            >
              Nguồn ngoài
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Mô tả ngắn
          </label>
          <textarea
            rows={2}
            value={description}
            disabled={isSaving}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
          />
        </div>

        {isExternal ? (
          <div className="grid grid-cols-1 gap-4 rounded-md border border-border bg-surface p-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-foreground">
                Đường dẫn bài gốc <span className="text-brand-coral">*</span>
              </label>
              <input
                type="url"
                value={sourceUrl}
                disabled={isSaving}
                onChange={(e) => {
                  setValidationError(null);
                  setSourceUrl(e.target.value);
                }}
                placeholder="https://..."
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs disabled:opacity-60"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Tác giả / Cơ quan nguồn
              </label>
              <input
                type="text"
                value={sourceAuthor}
                disabled={isSaving}
                onChange={(e) => setSourceAuthor(e.target.value)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-xs disabled:opacity-60"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Ngày nguồn đăng
              </label>
              <input
                type="datetime-local"
                disabled={isSaving}
                value={toDatetimeLocalValue(sourcePublishedAt)}
                onChange={(e) =>
                  setSourcePublishedAt(
                    e.target.value
                      ? new Date(e.target.value).toISOString()
                      : null
                  )
                }
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs disabled:opacity-60"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Nội dung chi tiết{" "}
              {postType !== "draft" && (
                <span className="text-brand-coral">*</span>
              )}
            </label>
            <textarea
              rows={6}
              value={content}
              disabled={isSaving}
              onChange={(e) => {
                setValidationError(null);
                setContent(e.target.value);
              }}
              placeholder="Các đoạn nội dung cách nhau bằng dòng trống..."
              className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>
        )}

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ImageIcon
                className="h-4 w-4 text-foreground-muted"
                aria-hidden="true"
              />
              <span className="text-sm font-semibold text-foreground">
                Hình ảnh đính kèm ({assets.length})
              </span>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setValidationError(null);
                setAssets((prev) => [
                  ...prev,
                  {
                    localKey: `asset-${Date.now()}-${prev.length}`,
                    image: {
                      url: "",
                      cloudinary_public_id: null,
                      pendingFile: null,
                    },
                    is_primary: prev.length === 0,
                    description: "",
                  },
                ]);
              }}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm ảnh</span>
            </button>
          </div>

          {assets.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-foreground-muted">
              Chưa có hình ảnh đính kèm. Nhấn &ldquo;Thêm ảnh&rdquo; để tải ảnh lên Cloudinary (svbvn_web/posts) hoặc dán URL.
            </p>
          ) : (
            <div className="space-y-3">
              {assets.map((asset, idx) => (
                <div
                  key={asset.localKey}
                  className={cn(
                    "space-y-3 rounded-lg border p-3",
                    asset.is_primary
                      ? "border-foreground bg-surface/80"
                      : "border-border bg-background"
                  )}
                >
                  <AdminImageUploadField
                    id={`post-asset-${asset.localKey}`}
                    label={`Ảnh #${idx + 1}${asset.is_primary ? " (Ảnh bìa)" : ""}`}
                    previewShape="logo"
                    folderHint="svbvn_web/posts"
                    value={asset.image}
                    disabled={isSaving}
                    onChange={(nextImage) => {
                      setValidationError(null);
                      setAssets((prev) =>
                        prev.map((a, i) =>
                          i === idx ? { ...a, image: nextImage } : a
                        )
                      );
                    }}
                  />

                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={asset.description}
                      disabled={isSaving}
                      placeholder="Chú thích ảnh..."
                      onChange={(e) =>
                        setAssets((prev) =>
                          prev.map((a, i) =>
                            i === idx
                              ? { ...a, description: e.target.value }
                              : a
                          )
                        )
                      }
                      className="h-8 flex-1 rounded border border-border-strong bg-background px-2.5 text-xs disabled:opacity-60"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          setAssets((prev) =>
                            prev.map((a, i) => ({
                              ...a,
                              is_primary: i === idx,
                            }))
                          )
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium disabled:opacity-60",
                          asset.is_primary
                            ? "bg-foreground text-background"
                            : "border border-border bg-background text-foreground-muted hover:text-foreground"
                        )}
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        <span>
                          {asset.is_primary ? "Ảnh bìa" : "Đặt làm bìa"}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          setAssets((prev) => {
                            const remaining = prev.filter((_, i) => i !== idx);
                            if (
                              asset.is_primary &&
                              remaining.length > 0 &&
                              !remaining.some((a) => a.is_primary)
                            ) {
                              remaining[0] = {
                                ...remaining[0],
                                is_primary: true,
                              };
                            }
                            return remaining;
                          })
                        }
                        aria-label="Xóa ảnh"
                        className="inline-flex h-8 w-8 items-center justify-center rounded border border-border text-status-danger hover:bg-status-danger-soft disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </AdminDrawer>
  );
}

function PostFormDrawerDetailLoader({
  postSummary,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: Omit<PostFormDrawerProps, "open" | "initialPost"> & {
  postSummary: AdminPostListItem | Post;
}) {
  const detailQuery = useQuery({
    queryKey: ADMIN_POSTS_QUERY_KEYS.detail(postSummary.id),
    queryFn: () => fetchAdminPostDetail(postSummary.id),
    retry: 1,
  });

  if (detailQuery.isPending) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title="Đang tải nội dung bài viết"
        subtitle={postSummary.title}
        maxWidthClassName="max-w-3xl"
      >
        <div className="flex items-center gap-2 py-8 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải đầy đủ nội dung và thư viện ảnh...</span>
        </div>
      </AdminDrawer>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title="Không tải được chi tiết bài viết"
        subtitle={postSummary.title}
        maxWidthClassName="max-w-3xl"
      >
        <div className="space-y-3 rounded-md border border-status-danger/30 bg-status-danger-soft p-4 text-xs text-status-danger">
          <p>{formatAdminErrorMessage(detailQuery.error)}</p>
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      </AdminDrawer>
    );
  }

  return (
    <PostFormDrawerContent
      key={`${detailQuery.data.id}:${detailQuery.data.updated_at}`}
      initialPost={detailQuery.data}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

export default function PostFormDrawer({
  open,
  initialPost,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: PostFormDrawerProps) {
  if (!open) return null;
  if (!initialPost) {
    return (
      <PostFormDrawerContent
        key="new"
        initialPost={null}
        isSaving={isSaving}
        serverError={serverError}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }

  return (
    <PostFormDrawerDetailLoader
      key={initialPost.id}
      postSummary={initialPost}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
