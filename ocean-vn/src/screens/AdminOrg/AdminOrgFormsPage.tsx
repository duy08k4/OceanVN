"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Edit3, ExternalLink, Plus, Trash2 } from "lucide-react";
import { cn } from "@/src/lib/cn";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { MOCK_CONTRIBUTION_FORMS } from "@/src/screens/Contribution/contributionData";
import type { ContributionForm, ContributionFormKind } from "@/src/types";

function ContributionFormDrawer({
  open,
  initialForm,
  onClose,
  onSave,
}: {
  open: boolean;
  initialForm: ContributionForm | null;
  onClose: () => void;
  onSave: (form: ContributionForm) => void;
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

    const now = new Date().toISOString();
    onSave({
      id: initialForm?.id ?? `form-${Date.now()}`,
      kind,
      title: title.trim(),
      form_url: formUrl.trim(),
      is_active: isActive,
      created_at: initialForm?.created_at ?? now,
      updated_at: now,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={onClose}
      title={initialForm ? "Chỉnh sửa biểu mẫu" : "Thêm / cập nhật biểu mẫu"}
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
            form="org-contrib-form-editor"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Lưu biểu mẫu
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
            value={kind}
            onChange={(e) => setKind(e.target.value as ContributionFormKind)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          >
            <option value="media">Hình ảnh & Video (media)</option>
            <option value="document">Tài liệu khoa học (document)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tiêu đề hiển thị <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => {
              setError(null);
              setTitle(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Đường dẫn Google Form <span className="text-brand-coral">*</span>
          </label>
          <input
            type="url"
            value={formUrl}
            onChange={(e) => {
              setError(null);
              setFormUrl(e.target.value);
            }}
            placeholder="https://docs.google.com/forms/..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-foreground">
          <input
            type="checkbox"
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
  const [forms, setForms] = useState<ContributionForm[]>(
    MOCK_CONTRIBUTION_FORMS
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ContributionForm | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSave(next: ContributionForm) {
    setForms((prev) => {
      const existingByIdOrKind = prev.find(
        (f) => f.id === next.id || f.kind === next.kind
      );
      if (existingByIdOrKind) {
        return prev.map((f) => (f.id === existingByIdOrKind.id ? next : f));
      }
      return [next, ...prev];
    });
    setDrawerOpen(false);
    const msg = `Đã lưu biểu mẫu "${next.title}".`;
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Biểu mẫu đóng góp"
        description="Cấu hình liên kết biểu mẫu tiếp nhận tư liệu ảnh, video và tài liệu khoa học."
        meta={`${forms.length} biểu mẫu`}
        actions={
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

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <table className="w-full border-collapse text-left text-sm">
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
            {forms.map((form) => (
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
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </td>
                <td className="px-3 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      setForms((prev) =>
                        prev.map((f) =>
                          f.id === form.id ? { ...f, is_active: !f.is_active } : f
                        )
                      )
                    }
                    className={cn(
                      "rounded px-2 py-0.5 text-[11px] font-medium",
                      form.is_active
                        ? "bg-status-safe-soft text-status-safe"
                        : "bg-surface-muted text-foreground-muted"
                    )}
                  >
                    {form.is_active ? "Đang bật" : "Đang ẩn"}
                  </button>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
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
                    <button
                      type="button"
                      onClick={() => {
                        setForms((prev) => prev.filter((f) => f.id !== form.id));
                        const msg = `Đã xóa biểu mẫu "${form.title}".`;
                        setNotice(msg);
                        toast.success(msg);
                      }}
                      aria-label={`Xóa ${form.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ContributionFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialForm={editing}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
