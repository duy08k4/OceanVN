"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import type { DocumentItem } from "@/src/types";
import type { DocumentUpsertPayload } from "../service";

interface DocumentFormDrawerProps {
  open: boolean;
  initialDoc: DocumentItem | null;
  isSaving?: boolean;
  serverError?: string | null;
  onClose: () => void;
  onSave: (payload: DocumentUpsertPayload) => void;
}

function DocumentFormDrawerContent({
  initialDoc,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: Omit<DocumentFormDrawerProps, "open">) {
  const [name, setName] = useState(initialDoc?.name ?? "");
  const [path, setPath] = useState(initialDoc?.path ?? "");
  const [releaseYear, setReleaseYear] = useState(
    initialDoc?.release_year ??
      (initialDoc ? "" : String(new Date().getFullYear()))
  );
  const [locality, setLocality] = useState(initialDoc?.locality ?? "");
  const [author, setAuthor] = useState(initialDoc?.author ?? "");
  const [abstractText, setAbstractText] = useState(initialDoc?.abstract ?? "");
  const [validationError, setValidationError] = useState<string | null>(null);

  const errorMessage = validationError ?? serverError;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPath = path.trim();
    if (!trimmedName || !trimmedPath) {
      setValidationError("Tên tài liệu và đường dẫn tài liệu là bắt buộc.");
      return;
    }

    const trimmedYear = releaseYear.trim();
    if (trimmedYear.length > 10) {
      setValidationError("Năm công bố tối đa 10 ký tự.");
      return;
    }

    setValidationError(null);
    onSave({
      name: trimmedName,
      path: trimmedPath,
      release_year: trimmedYear || null,
      author: author.trim() || null,
      locality: locality.trim() || null,
      abstract: abstractText.trim() || null,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title={initialDoc ? "Chỉnh sửa tài liệu" : "Thêm tài liệu mới"}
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
            form="document-editor-form"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu tài liệu"}</span>
          </button>
        </>
      }
    >
      <form
        id="document-editor-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {errorMessage && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {errorMessage}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tên tài liệu / Công trình <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            value={name}
            disabled={isSaving}
            onChange={(e) => {
              setValidationError(null);
              setName(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Liên kết tải / Tham khảo <span className="text-brand-coral">*</span>
          </label>
          <input
            type="url"
            value={path}
            disabled={isSaving}
            onChange={(e) => {
              setValidationError(null);
              setPath(e.target.value);
            }}
            placeholder="https://..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs focus:border-foreground focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Năm công bố
            </label>
            <input
              type="text"
              value={releaseYear}
              disabled={isSaving}
              onChange={(e) => {
                setValidationError(null);
                setReleaseYear(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Địa phương / Vùng biển
            </label>
            <input
              type="text"
              value={locality}
              disabled={isSaving}
              onChange={(e) => setLocality(e.target.value)}
              placeholder="Ví dụ: Vịnh Nha Trang, Phú Quốc..."
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tác giả
          </label>
          <input
            type="text"
            value={author}
            disabled={isSaving}
            onChange={(e) => setAuthor(e.target.value)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tóm tắt nội dung
          </label>
          <textarea
            rows={5}
            value={abstractText}
            disabled={isSaving}
            onChange={(e) => setAbstractText(e.target.value)}
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed disabled:opacity-60"
          />
        </div>
      </form>
    </AdminDrawer>
  );
}

export default function DocumentFormDrawer({
  open,
  initialDoc,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: DocumentFormDrawerProps) {
  if (!open) return null;
  return (
    <DocumentFormDrawerContent
      key={initialDoc?.id ?? "new"}
      initialDoc={initialDoc}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
