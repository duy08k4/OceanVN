"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { hasAnyPermission } from "@/src/lib/permissions";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import { PUBLIC_SPECIES_QUERY_KEYS } from "@/src/screens/Species/service";
import { isLightHexColor } from "@/src/screens/Species/speciesHelpers";
import type { ThreatenedLevelRecord } from "@/src/types";
import ThreatenedLevelFormModal from "./components/ThreatenedLevelFormModal";
import {
  ADMIN_SPECIES_QUERY_KEYS,
  ADMIN_THREATENED_LEVELS_QUERY_KEYS,
  createThreatenedLevel,
  deleteThreatenedLevel,
  fetchAdminThreatenedLevels,
  type ThreatenedLevelUpsertPayload,
  updateThreatenedLevel,
} from "./service";

export default function AdminThreatenedLevelsPage() {
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canCreate = hasAnyPermission(role, permissions, [
    "species::threatened_level::create",
  ]);
  const canUpdate = hasAnyPermission(role, permissions, [
    "species::threatened_level::update",
  ]);
  const canDelete = hasAnyPermission(role, permissions, [
    "species::threatened_level::delete",
  ]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ThreatenedLevelRecord | null>(
    null
  );
  const [modalError, setModalError] = useState<string | null>(null);
  const [deletingItem, setDeletingItem] =
    useState<ThreatenedLevelRecord | null>(null);

  const levelsQuery = useQuery({
    queryKey: ADMIN_THREATENED_LEVELS_QUERY_KEYS.all,
    queryFn: fetchAdminThreatenedLevels,
  });

  const levels = useMemo(() => levelsQuery.data ?? [], [levelsQuery.data]);
  const nextSuggestedLevel = useMemo(() => {
    const maxLevel = levels.reduce(
      (max, item) =>
        item.level !== null && item.level > max ? item.level : max,
      -1
    );
    return Math.min(100, maxLevel + 1);
  }, [levels]);

  async function invalidateAllSpeciesAndLevels() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ADMIN_THREATENED_LEVELS_QUERY_KEYS.all,
      }),
      queryClient.invalidateQueries({
        queryKey: PUBLIC_SPECIES_QUERY_KEYS.threatenedLevels,
      }),
      queryClient.invalidateQueries({
        queryKey: ADMIN_SPECIES_QUERY_KEYS.all,
      }),
      queryClient.invalidateQueries({
        queryKey: PUBLIC_SPECIES_QUERY_KEYS.all,
      }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async (vars: {
      editingId: string | null;
      payload: ThreatenedLevelUpsertPayload;
    }) => {
      if (vars.editingId) {
        return updateThreatenedLevel(vars.editingId, vars.payload);
      }
      return createThreatenedLevel(vars.payload);
    },
    onSuccess: async (res, vars) => {
      setModalError(null);
      setModalOpen(false);
      setEditingItem(null);
      await invalidateAllSpeciesAndLevels();
      toast.success(
        vars.editingId
          ? `Đã cập nhật mức IUCN "${res.threatened_level.threatened_code}".`
          : `Đã thêm mức IUCN "${res.threatened_level.threatened_code}".`
      );
    },
    onError: (err) => {
      const msg = formatAdminErrorMessage(err);
      setModalError(msg);
      toast.error(msg);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (item: ThreatenedLevelRecord) => deleteThreatenedLevel(item.id),
    onSuccess: async (_res, item) => {
      setDeletingItem(null);
      await invalidateAllSpeciesAndLevels();
      toast.success(`Đã xóa mức IUCN "${item.threatened_code}".`);
    },
    onError: (err) => {
      toast.error(formatAdminErrorMessage(err));
    },
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Mức đe dọa IUCN"
        description="Quản lý danh mục bậc phân loại đe dọa, mã ký hiệu, nhãn tiếng Việt và màu sắc hiển thị trên toàn hệ thống."
        meta={`${levels.length} bậc phân loại`}
        actions={
          <>
            <Link
              href="/admin/species"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
              <span>Danh sách loài</span>
            </Link>
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setEditingItem(null);
                  setModalOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm mức IUCN</span>
              </button>
            )}
          </>
        }
      />

      {levelsQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh mục mức đe dọa IUCN...</span>
        </div>
      ) : levelsQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatAdminErrorMessage(levelsQuery.error)}</span>
          <button
            type="button"
            onClick={() => void levelsQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="divide-y divide-border md:hidden">
            {levels.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Chưa có mức phân loại IUCN nào trong cơ sở dữ liệu.
              </p>
            ) : (
              levels.map((item) => {
                const hex = item.hex_color?.trim() || "#FFFFFF";
                const isLight = isLightHexColor(hex);
                return (
                  <div key={item.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          style={{
                            backgroundColor: hex,
                            color: isLight ? "#0f172a" : "#ffffff",
                          }}
                          className={cn(
                            "inline-flex shrink-0 items-center rounded border px-2 py-0.5 font-mono text-xs font-bold leading-none",
                            isLight ? "border-border-strong" : "border-black/15"
                          )}
                        >
                          {item.threatened_code}
                        </span>
                        <span className="truncate text-sm font-medium text-foreground">
                          {item.label || "—"}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs text-foreground-muted">
                        Bậc {item.level ?? "—"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2 font-mono text-xs text-foreground-muted">
                        <span
                          style={{ backgroundColor: hex }}
                          className="h-4 w-4 rounded border border-border-strong"
                          aria-hidden="true"
                        />
                        <span>{hex}</span>
                      </div>

                      {(canUpdate || canDelete) && (
                        <div className="flex items-center gap-1.5">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => {
                                setModalError(null);
                                setEditingItem(item);
                                setModalOpen(true);
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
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
                              onClick={() => setDeletingItem(item)}
                              aria-label={`Xóa ${item.threatened_code}`}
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
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="w-24 px-4 py-2.5">Thứ tự</th>
                  <th className="px-3 py-2.5">Huy hiệu &amp; Mã</th>
                  <th className="px-3 py-2.5">Nhãn phân loại</th>
                  <th className="px-3 py-2.5">Màu sắc (Hex)</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {levels.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canUpdate || canDelete ? 5 : 4}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Chưa có mức phân loại IUCN nào trong cơ sở dữ liệu.
                    </td>
                  </tr>
                ) : (
                  levels.map((item) => {
                    const hex = item.hex_color?.trim() || "#FFFFFF";
                    const isLight = isLightHexColor(hex);
                    return (
                      <tr key={item.id} className="hover:bg-surface/70">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-foreground-muted">
                          {item.level ?? "—"}
                        </td>
                        <td className="px-3 py-3">
                          <span
                            style={{
                              backgroundColor: hex,
                              color: isLight ? "#0f172a" : "#ffffff",
                            }}
                            className={cn(
                              "inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs font-bold leading-none",
                              isLight
                                ? "border-border-strong"
                                : "border-black/15"
                            )}
                          >
                            {item.threatened_code}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-sm font-medium text-foreground">
                          {item.label || "—"}
                        </td>
                        <td className="px-3 py-3">
                          <div className="inline-flex items-center gap-2 font-mono text-xs text-foreground-muted">
                            <span
                              style={{ backgroundColor: hex }}
                              className="h-4 w-4 rounded border border-border-strong"
                              aria-hidden="true"
                            />
                            <span>{hex}</span>
                          </div>
                        </td>
                        {(canUpdate || canDelete) && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canUpdate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setModalError(null);
                                    setEditingItem(item);
                                    setModalOpen(true);
                                  }}
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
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
                                  onClick={() => setDeletingItem(item)}
                                  aria-label={`Xóa ${item.threatened_code}`}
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
        </div>
      )}

      <ThreatenedLevelFormModal
        open={modalOpen}
        initialItem={editingItem}
        suggestedLevel={nextSuggestedLevel}
        isSaving={saveMutation.isPending}
        serverError={modalError}
        onClose={() => {
          if (saveMutation.isPending) return;
          setModalOpen(false);
          setEditingItem(null);
          setModalError(null);
        }}
        onSubmit={(payload) =>
          saveMutation.mutate({
            editingId: editingItem?.id ?? null,
            payload,
          })
        }
      />

      <AdminModal
        open={Boolean(deletingItem)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeletingItem(null);
        }}
        title="Xác nhận xóa mức IUCN"
        description={
          deletingItem
            ? `Mức "${deletingItem.threatened_code} — ${deletingItem.label ?? ""}" sẽ bị xóa khỏi danh mục.`
            : undefined
        }
        maxWidthClassName="max-w-md"
        footer={
          <>
            <button
              type="button"
              disabled={deleteMutation.isPending}
              onClick={() => setDeletingItem(null)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={deleteMutation.isPending || !deletingItem}
              onClick={() => {
                if (deletingItem) deleteMutation.mutate(deletingItem);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-status-danger px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {deleteMutation.isPending && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{deleteMutation.isPending ? "Đang xóa..." : "Xóa mức IUCN"}</span>
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-foreground-muted">
          Hệ thống chỉ cho phép xóa khi không còn hồ sơ loài nào đang sử dụng mã ký hiệu này.
        </p>
      </AdminModal>
    </div>
  );
}
