"use client";

import React, { useState } from "react";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import type { DocumentItem } from "@/src/types";

interface DocumentFormDrawerProps {
  open: boolean;
  initialDoc: DocumentItem | null;
  onClose: () => void;
  onSave: (next: DocumentItem) => void;
}

function createBlankDoc(): DocumentItem {
  const now = new Date().toISOString();
  return {
    id: `doc-new-${Date.now()}`,
    name: "",
    path: "",
    release_year: String(new Date().getFullYear()),
    author: "",
    locality: "",
    abstract: "",
    created_at: now,
    updated_at: now,
  };
}

function DocumentFormDrawerContent({
  initialDoc,
  onClose,
  onSave,
}: Omit<DocumentFormDrawerProps, "open">) {
  const [form, setForm] = useState<DocumentItem>(() =>
    initialDoc ? { ...initialDoc } : createBlankDoc()
  );
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim() || !form.path.trim()) {
      setError("Tên tài liệu và đường dẫn tài liệu là bắt buộc.");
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
      title={initialDoc ? "Chỉnh sửa tài liệu" : "Thêm tài liệu mới"}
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
            form="document-editor-form"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Lưu tài liệu
          </button>
        </>
      }
    >
      <form
        id="document-editor-form"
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
            Tên tài liệu / Công trình <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => {
              setError(null);
              setForm((prev) => ({ ...prev, name: e.target.value }));
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Liên kết tải / Tham khảo <span className="text-brand-coral">*</span>
          </label>
          <input
            type="url"
            value={form.path}
            onChange={(e) => {
              setError(null);
              setForm((prev) => ({ ...prev, path: e.target.value }));
            }}
            placeholder="https://..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs focus:border-foreground focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Năm công bố
            </label>
            <input
              type="text"
              value={form.release_year ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, release_year: e.target.value }))
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Địa phương / Vùng biển
            </label>
            <input
              type="text"
              value={form.locality ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, locality: e.target.value }))
              }
              placeholder="Ví dụ: Vịnh Nha Trang, Phú Quốc..."
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tác giả
          </label>
          <input
            type="text"
            value={form.author ?? ""}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, author: e.target.value }))
            }
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tóm tắt nội dung
          </label>
          <textarea
            rows={5}
            value={form.abstract ?? ""}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, abstract: e.target.value }))
            }
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed"
          />
        </div>
      </form>
    </AdminDrawer>
  );
}

export default function DocumentFormDrawer({
  open,
  initialDoc,
  onClose,
  onSave,
}: DocumentFormDrawerProps) {
  if (!open) return null;
  return (
    <DocumentFormDrawerContent
      key={initialDoc?.id ?? "new"}
      initialDoc={initialDoc}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
