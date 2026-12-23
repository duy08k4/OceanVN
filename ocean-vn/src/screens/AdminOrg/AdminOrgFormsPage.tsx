"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { hasAnyPermission } from "@/src/lib/permissions";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { ContributionForm, ContributionFormKind } from "@/src/types";
import {
  deleteContributionForm,
  fetchAdminContributions,
  formatOrgErrorMessage,
  ORG_QUERY_KEYS,
  upsertContributionForm,
} from "./service";

function ContributionFormDrawer({
  open,
  initialForm,
  isSaving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialForm: ContributionForm | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: {
    kind: ContributionFormKind;
    title: string;
    form_url: string;
    is_active: boolean;
  }) => void;
}) {
  const [kind, setKind] = useState<ContributionFormKind>(
    initialForm?.kind ?? "media"
  );
  const [title, setTitle] = useState(initialForm?.title ?? "");
  const [formUrl, setFormUrl] = useState(initialForm?.form_url ?? "");
  const [isActive, setIsActive] = useState(initialForm?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !formUrl.trim()) {
      setError("Tiêu đề và đường dẫn biểu mẫu là bắt buộc.");
      return;
    }

    onSubmit({
      kind,
      title: title.trim(),
      form_url: formUrl.trim(),
      is_active: isActive,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title={initialForm ? "Chỉnh sửa biểu mẫu" : "Thêm / cập nhật biểu mẫu"}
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
            form="org-contrib-form-editor"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu biểu mẫu"}</span>
          </button>
        </>
      }
    >
      <form
        id="org-contrib-form-editor"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {error && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Loại biểu mẫu
          </label>
          <select
            disabled={Boolean(initialForm) || isSaving}
            value={kind}
            onChange={(e) => setKind(e.target.value as ContributionFormKind)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          >
            <option value="media">Hình ảnh & Video (media)</option>
            <option value="document">Tài liệu khoa học (document)</option>
          </select>
          {!initialForm && (
            <p className="text-[11px] text-foreground-muted">
              Nếu loại biểu mẫu đã tồn tại trên hệ thống, bản ghi mới sẽ tự cập
              nhật theo loại đó.
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tiêu đề hiển thị <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            disabled={isSaving}
            value={title}
            onChange={(e) => {
              setError(null);
              setTitle(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Đường dẫn Google Form <span className="text-brand-coral">*</span>
          </label>
          <input
            type="url"
            disabled={isSaving}
            value={formUrl}
            onChange={(e) => {
              setError(null);
              setFormUrl(e.target.value);
            }}
            placeholder="https://docs.google.com/forms/..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs disabled:opacity-60"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            disabled={isSaving}
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-foreground"
          />
          <span>Hiển thị trên trang Đóng góp công khai</span>
        </label>
      </form>
    </AdminDrawer>
  );
}

export default function AdminOrgFormsPage() {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ContributionForm | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const contributionsQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.adminContributions,
    queryFn: fetchAdminContributions,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canUpsert = hasAnyPermission(role, permissions, ["org::form::upsert"]);
  const canDelete = hasAnyPermission(role, permissions, ["org::form::delete"]);

  const forms = contributionsQuery.data?.forms ?? [];

  async function invalidateContributionQueries() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ORG_QUERY_KEYS.adminContributions,
      }),
      queryClient.invalidateQueries({
        queryKey: ORG_QUERY_KEYS.publicContributions,
      }),
    ]);
  }

  const upsertMutation = useMutation({
    mutationFn: upsertContributionForm,
    onSuccess: async (res) => {
      await invalidateContributionQueries();
      setDrawerOpen(false);
      setEditing(null);
      toast.success(`Đã lưu biểu mẫu "${res.form.title}".`);
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (form: ContributionForm) =>
      upsertContributionForm({
        kind: form.kind,
        title: form.title,
        form_url: form.form_url,
        is_active: !form.is_active,
      }),
    onMutate: (form) => setTogglingId(form.id),
    onSettled: () => setTogglingId(null),
    onSuccess: async (res) => {
      await invalidateContributionQueries();
      toast.success(
        res.form.is_active
          ? `Đã bật hiển thị "${res.form.title}".`
          : `Đã ẩn "${res.form.title}".`
      );
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteContributionForm,
    onMutate: (id) => setDeletingId(id),
    onSettled: () => setDeletingId(null),
    onSuccess: async () => {
      await invalidateContributionQueries();
      toast.success("Đã xóa biểu mẫu.");
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Biểu mẫu đóng góp"
        description="Cấu hình liên kết biểu mẫu tiếp nhận tư liệu ảnh, video và tài liệu khoa học."
        meta={`${forms.length} biểu mẫu`}
        actions={
          canUpsert ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setDrawerOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm biểu mẫu</span>
            </button>
          ) : undefined
        }
      />

      {contributionsQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách biểu mẫu...</span>
        </div>
      ) : contributionsQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatOrgErrorMessage(contributionsQuery.error)}</span>
          <button
            type="button"
            onClick={() => void contributionsQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="divide-y divide-border md:hidden">
            {forms.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Chưa có biểu mẫu đóng góp nào.
              </p>
            ) : (
              forms.map((form) => (
                <div key={form.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] text-foreground-muted">
                        {form.kind}
                      </span>
                      <p className="text-sm font-medium text-foreground">
                        {form.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canUpsert || togglingId === form.id}
                      onClick={() => toggleMutation.mutate(form)}
                      className={cn(
                        "shrink-0 rounded px-2 py-0.5 text-[11px] font-medium disabled:cursor-default disabled:opacity-70",
                        form.is_active
                          ? "bg-status-safe-soft text-status-safe"
                          : "bg-surface-muted text-foreground-muted"
                      )}
                    >
                      {togglingId === form.id
                        ? "Đang lưu..."
                        : form.is_active
                          ? "Đang bật"
                          : "Đang ẩn"}
                    </button>
                  </div>

                  <a
                    href={form.form_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 font-mono text-xs text-brand-steel hover:text-foreground hover:underline"
                  >
                    <span className="truncate">{form.form_url}</span>
                    <ExternalLink
                      className="h-3 w-3 shrink-0"
                      aria-hidden="true"
                    />
                  </a>

                  {(canUpsert || canDelete) && (
                    <div className="flex items-center justify-end gap-1.5 pt-0.5">
                      {canUpsert && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(form);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === form.id}
                          onClick={() => deleteMutation.mutate(form.id)}
                          aria-label={`Xóa ${form.title}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                        >
                          {deletingId === form.id ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="px-4 py-2.5">Loại</th>
                  <th className="px-3 py-2.5">Tiêu đề</th>
                  <th className="px-3 py-2.5">Đường dẫn</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {forms.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Chưa có biểu mẫu đóng góp nào.
                    </td>
                  </tr>
                ) : (
                  forms.map((form) => (
                    <tr key={form.id} className="hover:bg-surface/70">
                      <td className="px-4 py-3 font-mono text-xs text-foreground-muted">
                        {form.kind}
                      </td>
                      <td className="px-3 py-3 font-medium text-foreground">
                        {form.title}
                      </td>
                      <td className="px-3 py-3">
                        <a
                          href={form.form_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-xs text-brand-steel hover:text-foreground hover:underline"
                        >
                          <span className="max-w-[260px] truncate">
                            {form.form_url}
                          </span>
                          <ExternalLink
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          disabled={!canUpsert || togglingId === form.id}
                          onClick={() => toggleMutation.mutate(form)}
                          className={cn(
                            "rounded px-2 py-0.5 text-[11px] font-medium disabled:cursor-default disabled:opacity-70",
                            form.is_active
                              ? "bg-status-safe-soft text-status-safe"
                              : "bg-surface-muted text-foreground-muted"
                          )}
                        >
                          {togglingId === form.id
                            ? "Đang lưu..."
                            : form.is_active
                              ? "Đang bật"
                              : "Đang ẩn"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpsert && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(form);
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
                              disabled={deletingId === form.id}
                              onClick={() => deleteMutation.mutate(form.id)}
                              aria-label={`Xóa ${form.title}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                            >
                              {deletingId === form.id ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ContributionFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialForm={editing}
        isSaving={upsertMutation.isPending}
        onClose={() => {
          setDrawerOpen(false);
          setEditing(null);
        }}
        onSubmit={(values) => upsertMutation.mutate(values)}
      />
    </div>
  );
}
