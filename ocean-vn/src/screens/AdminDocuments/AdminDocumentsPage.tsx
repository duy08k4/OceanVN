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
import { hasAnyPermission } from "@/src/lib/permissions";
import { cn } from "@/src/lib/cn";
import { useResponsiveAdminPagination } from "@/src/lib/device";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type {
  DocumentAdminListItem,
  DocumentSortOption,
  DocumentYearPeriod,
} from "@/src/types";
import DocumentFormDrawer from "./components/DocumentFormDrawer";
import {
  ADMIN_DOCUMENTS_QUERY_KEYS,
  createDocument,
  deleteDocument,
  type DocumentUpsertPayload,
  fetchAdminDocuments,
  fetchDocumentLocalities,
  updateDocument,
} from "./service";

export default function AdminDocumentsPage() {
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canCreate = hasAnyPermission(role, permissions, [
    "documents::record::create",
  ]);
  const canUpdate = hasAnyPermission(role, permissions, [
    "documents::record::update",
  ]);
  const canDelete = hasAnyPermission(role, permissions, [
    "documents::record::delete",
  ]);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [locality, setLocality] = useState("all");
  const [yearPeriod, setYearPeriod] = useState<DocumentYearPeriod>("all");
  const [sort, setSort] = useState<DocumentSortOption>("year-desc");
  const { page, pageSize, setPage } = useResponsiveAdminPagination();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<DocumentAdminListItem | null>(null);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<DocumentAdminListItem | null>(null);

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
    locality,
    year_period: yearPeriod,
    sort,
  };

  const documentsQuery = useQuery({
    queryKey: ADMIN_DOCUMENTS_QUERY_KEYS.list(listParams),
    queryFn: () => fetchAdminDocuments(listParams),
    placeholderData: (prev) => prev,
  });

  const localitiesQuery = useQuery({
    queryKey: ADMIN_DOCUMENTS_QUERY_KEYS.localities,
    queryFn: fetchDocumentLocalities,
  });

  const saveMutation = useMutation({
    mutationFn: async (vars: {
      editingId: string | null;
      payload: DocumentUpsertPayload;
    }) => {
      if (vars.editingId) {
        return updateDocument(vars.editingId, vars.payload);
      }
      return createDocument(vars.payload);
    },
    onSuccess: async (res, vars) => {
      setDrawerError(null);
      setDrawerOpen(false);
      setEditingDoc(null);
      if (!vars.editingId) setPage(1);
      await queryClient.invalidateQueries({
        queryKey: ADMIN_DOCUMENTS_QUERY_KEYS.all,
      });
      toast.success(
        vars.editingId
          ? `Đã cập nhật tài liệu "${res.document.name}".`
          : `Đã thêm tài liệu "${res.document.name}".`
      );
    },
    onError: (err) => {
      const msg = formatAdminErrorMessage(err);
      setDrawerError(msg);
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (doc: DocumentAdminListItem) => deleteDocument(doc.id),
    onSuccess: async (_res, doc) => {
      setDeletingDoc(null);
      if (documents.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      await queryClient.invalidateQueries({
        queryKey: ADMIN_DOCUMENTS_QUERY_KEYS.all,
      });
      toast.success(`Đã xóa tài liệu "${doc.name}".`);
    },
    onError: (err) => {
      toast.error(formatAdminErrorMessage(err));
    },
  });

  const documents = documentsQuery.data?.items ?? [];
  const total = documentsQuery.data?.total ?? 0;
  const currentPage = documentsQuery.data?.page ?? page;
  const localities = localitiesQuery.data ?? [];

  useEffect(() => {
    if (documentsQuery.isError && !documentsQuery.isFetching) {
      toast.error(formatAdminErrorMessage(documentsQuery.error), {
        id: "admin-documents-load-error",
      });
    }
  }, [
    documentsQuery.isError,
    documentsQuery.isFetching,
    documentsQuery.error,
  ]);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Tài liệu khoa học"
        description="Quản trị sách chuyên khảo, báo cáo điều tra và tài liệu tham khảo."
        meta={`${total} tài liệu`}
        isUpdating={documentsQuery.isFetching && !documentsQuery.isPending}
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => {
                setDrawerError(null);
                setEditingDoc(null);
                setDrawerOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm tài liệu</span>
            </button>
          ) : undefined
        }
      />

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
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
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
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
        >
          <option value="all">Mọi giai đoạn</option>
          <option value="2020-now">2020 – nay</option>
          <option value="2010-2019">2010 – 2019</option>
          <option value="before-2010">Trước 2010</option>
        </select>

        <select
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as DocumentSortOption);
            setPage(1);
          }}
          aria-label="Sắp xếp"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
        >
          <option value="year-desc">Mới nhất</option>
          <option value="year-asc">Cũ nhất</option>
          <option value="name-asc">Tên A–Z</option>
        </select>
      </div>

      {documentsQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách tài liệu...</span>
        </div>
      ) : documentsQuery.isError && documents.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatAdminErrorMessage(documentsQuery.error)}</span>
          <button
            type="button"
            onClick={() => void documentsQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {documentsQuery.isError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-2.5 text-xs text-status-danger">
              <span>{formatAdminErrorMessage(documentsQuery.error)}</span>
              <button
                type="button"
                onClick={() => void documentsQuery.refetch()}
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
              documentsQuery.isFetching &&
                !documentsQuery.isPending &&
                "pointer-events-none opacity-60"
            )}
          >
            {documents.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Không tìm thấy tài liệu nào phù hợp.
              </p>
            ) : (
              documents.map((doc) => (
                <div key={doc.id} className="space-y-2 p-4">
                  <div>
                    <p className="line-clamp-2 text-sm font-medium text-foreground">
                      {doc.name}
                    </p>
                    <a
                      href={doc.path}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-brand-steel hover:text-foreground hover:underline"
                    >
                      <span className="truncate">{doc.path}</span>
                      <ExternalLink
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground-muted">
                    <span>{doc.author || "Chưa rõ tác giả"}</span>
                    <span>• {doc.locality || "Chưa rõ địa phương"}</span>
                    <span className="font-mono">
                      • {doc.release_year || "—"}
                    </span>
                  </div>

                  {(canUpdate || canDelete) && (
                    <div className="flex items-center justify-end gap-1.5 pt-0.5">
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => {
                            setDrawerError(null);
                            setEditingDoc(doc);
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
                          onClick={() => setDeletingDoc(doc)}
                          aria-label={`Xóa ${doc.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="px-4 py-2.5">Tài liệu</th>
                  <th className="px-3 py-2.5">Tác giả</th>
                  <th className="px-3 py-2.5">Địa phương</th>
                  <th className="px-3 py-2.5">Năm</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  )}
                </tr>
              </thead>
              <tbody
                className={cn(
                  "divide-y divide-border transition-opacity duration-150",
                  documentsQuery.isFetching &&
                    !documentsQuery.isPending &&
                    "pointer-events-none opacity-60"
                )}
              >
                {documents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canUpdate || canDelete ? 5 : 4}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Không tìm thấy tài liệu nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  documents.map((doc) => (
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
                      {(canUpdate || canDelete) && (
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {canUpdate && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDrawerError(null);
                                  setEditingDoc(doc);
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
                                onClick={() => setDeletingDoc(doc)}
                                aria-label={`Xóa ${doc.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <AdminPagination
            page={currentPage}
            pageSize={pageSize}
            total={total}
            itemLabel="tài liệu"
            onPageChange={setPage}
          />
          </div>
        </div>
      )}

      <DocumentFormDrawer
        open={drawerOpen}
        initialDoc={editingDoc}
        isSaving={saveMutation.isPending}
        serverError={drawerError}
        onClose={() => {
          if (saveMutation.isPending) return;
          setDrawerOpen(false);
          setEditingDoc(null);
          setDrawerError(null);
        }}
        onSave={(payload) =>
          saveMutation.mutate({
            editingId: editingDoc?.id ?? null,
            payload,
          })
        }
      />

      <AdminModal
        open={Boolean(deletingDoc)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeletingDoc(null);
        }}
        title="Xác nhận xóa tài liệu"
        description={
          deletingDoc
            ? `Tài liệu "${deletingDoc.name}" sẽ bị xóa khỏi thư viện dữ liệu.`
            : undefined
        }
        maxWidthClassName="max-w-md"
        footer={
          <>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => setDeletingDoc(null)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={deleteMutation.isPending || !deletingDoc}
              onClick={() => {
                if (deletingDoc) deleteMutation.mutate(deletingDoc);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-status-danger px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {deleteMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>{deleteMutation.isPending ? "Đang xóa..." : "Xóa tài liệu"}</span>
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-foreground-muted">
          Thao tác này không thể hoàn tác. Nếu chỉ cần chỉnh sửa liên kết hoặc năm công bố, bạn có thể chọn nút Sửa thay vì xóa.
        </p>
      </AdminModal>
    </div>
  );
}
