"use client";

import React, { useState } from "react";
import { Image as ImageIcon, Plus, Star, Trash2 } from "lucide-react";
import { PUBLIC_POST_TYPE_OPTIONS } from "@/src/config";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import type { Post, PostType } from "@/src/types";

interface PostFormDrawerProps {
  open: boolean;
  initialPost: Post | null;
  onClose: () => void;
  onSave: (next: Post) => void;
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

function createBlankPost(): Post {
  const now = new Date().toISOString();
  return {
    id: `post-new-${Date.now()}`,
    title: "",
    description: "",
    content: "",
    post_type: "draft",
    is_external: false,
    published_at: null,
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: now,
    updated_at: now,
    assets: [],
  };
}

function PostFormDrawerContent({
  initialPost,
  onClose,
  onSave,
}: Omit<PostFormDrawerProps, "open">) {
  const [form, setForm] = useState<Post>(() =>
    initialPost
      ? JSON.parse(JSON.stringify(initialPost))
      : createBlankPost()
  );
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) {
      setError("Vui lòng nhập tiêu đề bài viết.");
      return;
    }
    if (form.is_external && !form.source_url?.trim()) {
      setError("Bài dẫn nguồn ngoài bắt buộc nhập đường dẫn bài gốc.");
      return;
    }
    onSave({
      ...form,
      updated_at: new Date().toISOString(),
    });
  }

  return (
    <AdminDrawer
      open
      onClose={onClose}
      title={initialPost ? "Chỉnh sửa bài viết" : "Tạo bài viết mới"}
      maxWidthClassName="max-w-3xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="post-editor-form"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Lưu bài viết
          </button>
        </>
      }
    >
      <form id="post-editor-form" onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="block text-xs font-medium text-foreground">
              Tiêu đề bài viết <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => {
                setError(null);
                setForm((prev) => ({ ...prev, title: e.target.value }));
              }}
              placeholder="Ví dụ: Ghi nhận hơn 85 loài cá rạn tại vịnh Nha Trang"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Phân loại bài viết
            </label>
            <select
              value={form.post_type}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  post_type: e.target.value as PostType,
                }))
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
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
              {form.published_at && (
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({ ...prev, published_at: null }))
                  }
                  className="text-[11px] font-medium text-brand-steel hover:underline"
                >
                  Chưa xuất bản
                </button>
              )}
            </div>
            <input
              type="datetime-local"
              value={toDatetimeLocalValue(form.published_at)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  published_at: e.target.value
                    ? new Date(e.target.value).toISOString()
                    : null,
                }))
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
            />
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
              onClick={() =>
                setForm((prev) => ({ ...prev, is_external: false }))
              }
              className={cn(
                "rounded px-3 py-1 transition-colors",
                !form.is_external
                  ? "bg-foreground font-semibold text-background"
                  : "text-foreground-muted"
              )}
            >
              Tự biên soạn
            </button>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({ ...prev, is_external: true }))
              }
              className={cn(
                "rounded px-3 py-1 transition-colors",
                form.is_external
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
            value={form.description ?? ""}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, description: e.target.value }))
            }
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm focus:border-foreground focus:outline-none"
          />
        </div>

        {form.is_external ? (
          <div className="grid grid-cols-1 gap-4 rounded-md border border-border bg-surface p-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="block text-xs font-medium text-foreground">
                Đường dẫn bài gốc <span className="text-brand-coral">*</span>
              </label>
              <input
                type="url"
                value={form.source_url ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, source_url: e.target.value }))
                }
                placeholder="https://..."
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Tác giả / Cơ quan nguồn
              </label>
              <input
                type="text"
                value={form.source_author ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    source_author: e.target.value,
                  }))
                }
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Ngày nguồn đăng
              </label>
              <input
                type="datetime-local"
                value={toDatetimeLocalValue(form.source_published_at)}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    source_published_at: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : null,
                  }))
                }
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Nội dung chi tiết
            </label>
            <textarea
              rows={6}
              value={form.content ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, content: e.target.value }))
              }
              placeholder="Các đoạn nội dung cách nhau bằng dòng trống..."
              className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed focus:border-foreground focus:outline-none"
            />
          </div>
        )}

        <div className="space-y-3 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-foreground-muted" aria-hidden="true" />
              <span className="text-sm font-semibold text-foreground">
                Hình ảnh đính kèm
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  assets: [
                    ...prev.assets,
                    {
                      id: `asset-${Date.now()}`,
                      post_id: prev.id,
                      url: "",
                      is_primary: prev.assets.length === 0,
                      description: "",
                      cloudinary_public_id: "",
                      created_at: new Date().toISOString(),
                      updated_at: new Date().toISOString(),
                    },
                  ],
                }))
              }
              className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm ảnh</span>
            </button>
          </div>

          {form.assets.length === 0 ? (
            <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-foreground-muted">
              Chưa có hình ảnh đính kèm.
            </p>
          ) : (
            <div className="space-y-2.5">
              {form.assets.map((asset, idx) => (
                <div
                  key={asset.id}
                  className={cn(
                    "flex flex-col gap-3 rounded-md border p-3 sm:flex-row",
                    asset.is_primary
                      ? "border-foreground bg-surface"
                      : "border-border bg-background"
                  )}
                >
                  <div className="h-20 w-28 shrink-0 overflow-hidden rounded border border-border bg-surface-muted">
                    {asset.url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={getOptimizedCloudinaryUrl(asset.url, "card")}
                        alt={asset.description || "Ảnh bài viết"}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={asset.url}
                        placeholder="URL ảnh"
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            assets: prev.assets.map((a, i) =>
                              i === idx ? { ...a, url: e.target.value } : a
                            ),
                          }))
                        }
                        className="h-8 rounded border border-border-strong bg-background px-2.5 font-mono text-[11px]"
                      />
                      <input
                        type="text"
                        value={asset.cloudinary_public_id ?? ""}
                        placeholder="Mã ảnh Cloudinary (tùy chọn)"
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            assets: prev.assets.map((a, i) =>
                              i === idx
                                ? { ...a, cloudinary_public_id: e.target.value }
                                : a
                            ),
                          }))
                        }
                        className="h-8 rounded border border-border-strong bg-background px-2.5 font-mono text-[11px]"
                      />
                    </div>
                    <input
                      type="text"
                      value={asset.description ?? ""}
                      placeholder="Chú thích ảnh..."
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          assets: prev.assets.map((a, i) =>
                            i === idx
                              ? { ...a, description: e.target.value }
                              : a
                          ),
                        }))
                      }
                      className="h-8 w-full rounded border border-border-strong bg-background px-2.5 text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            assets: prev.assets.map((a, i) => ({
                              ...a,
                              is_primary: i === idx,
                            })),
                          }))
                        }
                        className={cn(
                          "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium",
                          asset.is_primary
                            ? "bg-foreground text-background"
                            : "border border-border bg-background text-foreground-muted"
                        )}
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        <span>{asset.is_primary ? "Ảnh bìa" : "Đặt làm bìa"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            assets: prev.assets.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label="Xóa ảnh"
                        className="text-xs font-medium text-status-danger hover:underline"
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

export default function PostFormDrawer({
  open,
  initialPost,
  onClose,
  onSave,
}: PostFormDrawerProps) {
  if (!open) return null;
  return (
    <PostFormDrawerContent
      key={initialPost?.id ?? "new"}
      initialPost={initialPost}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
