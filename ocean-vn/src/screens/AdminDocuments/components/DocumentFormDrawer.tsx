"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw } from "lucide-react";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import type { DocumentAdminListItem, DocumentItem } from "@/src/types";
import {
  ADMIN_DOCUMENTS_QUERY_KEYS,
  type DocumentUpsertPayload,
  fetchAdminDocumentDetail,
} from "../service";

interface DocumentFormDrawerProps {
  open: boolean;
  initialDoc: DocumentAdminListItem | DocumentItem | null;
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
}: Omit<DocumentFormDrawerProps, "open" | "initialDoc"> & {
  initialDoc: DocumentItem | null;
}) {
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

function DocumentFormDrawerDetailLoader({
  docSummary,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: Omit<DocumentFormDrawerProps, "open" | "initialDoc"> & {
  docSummary: DocumentAdminListItem | DocumentItem;
}) {
  const detailQuery = useQuery({
    queryKey: ADMIN_DOCUMENTS_QUERY_KEYS.detail(docSummary.id),
    queryFn: () => fetchAdminDocumentDetail(docSummary.id),
    retry: 1,
  });

  if (detailQuery.isPending) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title="Đang tải tài liệu"
        subtitle={docSummary.name}
      >
        <div className="flex items-center gap-2 py-8 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải phần tóm tắt và chi tiết tài liệu...</span>
        </div>
      </AdminDrawer>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title="Không tải được chi tiết tài liệu"
        subtitle={docSummary.name}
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
    <DocumentFormDrawerContent
      key={`${detailQuery.data.id}:${detailQuery.data.updated_at}`}
      initialDoc={detailQuery.data}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSave={onSave}
    />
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
  if (!initialDoc) {
    return (
      <DocumentFormDrawerContent
        key="new"
        initialDoc={null}
        isSaving={isSaving}
        serverError={serverError}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }

  return (
    <DocumentFormDrawerDetailLoader
      key={initialDoc.id}
      docSummary={initialDoc}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
