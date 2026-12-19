"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { Edit3, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { BASE_MOCK_DOCUMENTS } from "@/src/screens/Document/documentData";
import {
  filterAndSortDocuments,
  getUniqueLocalities,
} from "@/src/screens/Document/documentHelpers";
import type {
  DocumentItem,
  DocumentSortOption,
  DocumentYearPeriod,
} from "@/src/types";
import DocumentFormDrawer from "./components/DocumentFormDrawer";

const PAGE_SIZE = 10;

export default function AdminDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>(BASE_MOCK_DOCUMENTS);
  const [query, setQuery] = useState("");
  const [locality, setLocality] = useState("all");
  const [yearPeriod, setYearPeriod] = useState<DocumentYearPeriod>("all");
  const [sort, setSort] = useState<DocumentSortOption>("year-desc");
  const [page, setPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const localities = useMemo(() => getUniqueLocalities(documents), [documents]);

  const filtered = useMemo(
    () =>
      filterAndSortDocuments(documents, {
        query,
        locality,
        yearPeriod,
        sort,
      }),
    [documents, query, locality, yearPeriod, sort]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedDocs = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  function handleSave(next: DocumentItem) {
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === next.id);
      return exists
        ? prev.map((d) => (d.id === next.id ? next : d))
        : [next, ...prev];
    });
    setDrawerOpen(false);
    const msg = editingDoc
      ? `Đã cập nhật tài liệu "${next.name}".`
      : `Đã thêm tài liệu "${next.name}".`;
    setNotice(msg);
    toast.success(msg);
  }

  function handleDelete(doc: DocumentItem) {
    setDocuments((prev) => prev.filter((d) => d.id !== doc.id));
    const msg = `Đã xóa tài liệu "${doc.name}".`;
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Tài liệu khoa học"
        description="Quản trị sách chuyên khảo, báo cáo điều tra và tài liệu tham khảo."
        meta={`${filtered.length} tài liệu`}
        actions={
          <button
            type="button"
            onClick={() => {
              setEditingDoc(null);
              setDrawerOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thêm tài liệu</span>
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
            placeholder="Tìm tên tài liệu, tác giả, địa phương..."
            className="h-9 w-full rounded-md border border-border-strong bg-background pr-3 pl-9 text-sm focus:border-foreground focus:outline-none"
          />
        </div>

        <select
          value={locality}
          onChange={(e) => {
            setLocality(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo địa phương"
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
        >
          <option value="all">Tất cả địa phương</option>
          {localities.map((loc) => (
            <option key={loc} value={loc}>
              {loc}
            </option>
          ))}
        </select>

        <select
          value={yearPeriod}
          onChange={(e) => {
            setYearPeriod(e.target.value as DocumentYearPeriod);
            setPage(1);
          }}
          aria-label="Lọc theo giai đoạn"
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
        >
          <option value="all">Mọi giai đoạn</option>
          <option value="2020-now">2020 – nay</option>
          <option value="2010-2019">2010 – 2019</option>
          <option value="before-2010">Trước 2010</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as DocumentSortOption)}
          aria-label="Sắp xếp"
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
        >
          <option value="year-desc">Mới nhất</option>
          <option value="year-asc">Cũ nhất</option>
          <option value="name-asc">Tên A–Z</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                <th className="px-4 py-2.5">Tài liệu</th>
                <th className="px-3 py-2.5">Tác giả</th>
                <th className="px-3 py-2.5">Địa phương</th>
                <th className="px-3 py-2.5">Năm</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paginatedDocs.map((doc) => (
                <tr key={doc.id} className="hover:bg-surface/70">
                  <td className="max-w-md px-4 py-3">
                    <p className="line-clamp-2 font-medium text-foreground">
                      {doc.name}
                    </p>
                    <a
                      href={doc.path}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-brand-steel hover:text-foreground hover:underline"
                    >
                      <span className="max-w-[260px] truncate">{doc.path}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                  </td>
                  <td className="px-3 py-3 text-xs text-foreground-secondary">
                    {doc.author || "—"}
                  </td>
                  <td className="px-3 py-3 text-xs font-medium text-foreground">
                    {doc.locality || "—"}
                  </td>
                  <td className="px-3 py-3 font-mono text-xs text-foreground-muted">
                    {doc.release_year || "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingDoc(doc);
                          setDrawerOpen(true);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sửa</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(doc)}
                        aria-label={`Xóa ${doc.name}`}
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

        <AdminPagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          itemLabel="tài liệu"
          onPageChange={setPage}
        />
      </div>

      <DocumentFormDrawer
        open={drawerOpen}
        initialDoc={editingDoc}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
