"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit3,
  FileSpreadsheet,
  Layers,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import {
  useIsMobileDevice,
  useResponsiveAdminPagination,
} from "@/src/lib/device";
import { hasAnyPermission } from "@/src/lib/permissions";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import {
  fetchPublicThreatenedLevels,
  PUBLIC_SPECIES_QUERY_KEYS,
} from "@/src/screens/Species/service";
import {
  getPrimaryCommonName,
  getPrimaryThumbnail,
  getThreatenedLevel,
} from "@/src/screens/Species/speciesHelpers";
import type {
  SpeciesListItem,
  SpeciesThreatenedFilter,
  ThreatenedSymbol,
} from "@/src/types";
import SpeciesFormDrawer from "./components/SpeciesFormDrawer";
import {
  ADMIN_SPECIES_QUERY_KEYS,
  bulkDeleteSpeciesWithCleanup,
  bulkPatchSpecies,
  type SpeciesBulkPatchItemPayload,
  type SpeciesFormSubmitPayload,
  deleteSpeciesWithCleanup,
  fetchSpeciesGroups,
  fetchSpeciesList,
  saveSpeciesWithMedia,
} from "./service";

interface BulkDraftRow {
  original: SpeciesListItem;
  species: string;
  group: string;
  threatened_symbol: ThreatenedSymbol;
}

export default function AdminSpeciesPage() {
  const queryClient = useQueryClient();
  const isMobileDevice = useIsMobileDevice();
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canCreate = hasAnyPermission(role, permissions, [
    "species::record::create",
  ]);
  const canImport = hasAnyPermission(role, permissions, [
    "species::record::bulk_create",
  ]);
  const canUpdate = hasAnyPermission(role, permissions, [
    "species::record::update",
  ]);
  const canDelete = hasAnyPermission(role, permissions, [
    "species::record::delete",
  ]);
  const canBulkUpdate = hasAnyPermission(role, permissions, [
    "species::record::bulk_update",
  ]);
  const canBulkDelete = hasAnyPermission(role, permissions, [
    "species::record::bulk_delete",
  ]);
  const canManageIucn = hasAnyPermission(role, permissions, [
    "species::threatened_level::create",
    "species::threatened_level::update",
    "species::threatened_level::delete",
  ]);
  const canSelectRows = canBulkUpdate || canBulkDelete;

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [threatenedFilter, setThreatenedFilter] =
    useState<SpeciesThreatenedFilter>("all");
  const { page, pageSize, setPage } = useResponsiveAdminPagination();

  const [selectedById, setSelectedById] = useState<
    Record<string, SpeciesListItem>
  >({});
  const [editingSpecies, setEditingSpecies] = useState<SpeciesListItem | null>(
    null
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);
  const [deletingSpecies, setDeletingSpecies] =
    useState<SpeciesListItem | null>(null);
  const [bulkDeleteConfirmOpen, setBulkDeleteConfirmOpen] = useState(false);

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkRows, setBulkRows] = useState<BulkDraftRow[]>([]);
  const [bulkQuickThreatened, setBulkQuickThreatened] = useState<
    ThreatenedSymbol | ""
  >("");
  const [bulkQuickGroup, setBulkQuickGroup] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);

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
    group: groupFilter,
    threatened_symbol: threatenedFilter,
  };

  const speciesQuery = useQuery({
    queryKey: ADMIN_SPECIES_QUERY_KEYS.list(listParams),
    queryFn: () => fetchSpeciesList(listParams),
    placeholderData: (prev) => prev,
  });

  const groupsQuery = useQuery({
    queryKey: ADMIN_SPECIES_QUERY_KEYS.groups,
    queryFn: fetchSpeciesGroups,
  });

  const threatenedLevelsQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.threatenedLevels,
    queryFn: () => fetchPublicThreatenedLevels({ auth: true }),
    staleTime: 0,
  });

  const saveMutation = useMutation({
    mutationFn: (vars: {
      editingId: string | null;
      payload: SpeciesFormSubmitPayload;
    }) => saveSpeciesWithMedia(vars.editingId, vars.payload),
    onSuccess: async (res, vars) => {
      setDrawerError(null);
      setDrawerOpen(false);
      setEditingSpecies(null);
      if (!vars.editingId) setPage(1);
      await queryClient.invalidateQueries({
        queryKey: ADMIN_SPECIES_QUERY_KEYS.all,
      });
      toast.success(
        vars.editingId
          ? `Đã cập nhật hồ sơ loài "${res.species.species}".`
          : `Đã thêm loài "${res.species.species}".`
      );
      if (res.cleanupFailedCount > 0) {
        toast.warning(
          `Đã lưu hồ sơ loài, nhưng ${res.cleanupFailedCount} ảnh cũ trên Cloudinary chưa xóa được.`
        );
      }
    },
    onError: (err) => {
      const msg = formatAdminErrorMessage(err);
      setDrawerError(msg);
      toast.error(msg);
    },
  });

  const deleteOneMutation = useMutation({
    mutationFn: (item: SpeciesListItem) => deleteSpeciesWithCleanup(item.id),
    onSuccess: async (res, item) => {
      setDeletingSpecies(null);
      setSelectedById((prev) => {
        if (!(item.id in prev)) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      if (speciesList.length === 1 && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      await queryClient.invalidateQueries({
        queryKey: ADMIN_SPECIES_QUERY_KEYS.all,
      });
      toast.success(`Đã xóa hồ sơ loài "${item.species}".`);
      if (res.cleanupFailedCount > 0) {
        toast.warning(
          `Đã xóa loài khỏi CSDL, nhưng ${res.cleanupFailedCount} ảnh trên Cloudinary chưa dọn dẹp được.`
        );
      }
    },
    onError: (err) => {
      toast.error(formatAdminErrorMessage(err));
    },
  });

  const bulkUpdateMutation = useMutation({
    mutationFn: (items: SpeciesBulkPatchItemPayload[]) => bulkPatchSpecies(items),
    onSuccess: async (res) => {
      setBulkModalOpen(false);
      setBulkError(null);
      setSelectedById({});
      await queryClient.invalidateQueries({
        queryKey: ADMIN_SPECIES_QUERY_KEYS.all,
      });
      toast.success(`Đã cập nhật ${res.count} hồ sơ loài.`);
    },
    onError: (err) => {
      const msg = formatAdminErrorMessage(err);
      setBulkError(msg);
      toast.error(msg);
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (ids: string[]) => bulkDeleteSpeciesWithCleanup(ids),
    onSuccess: async (res) => {
      setBulkDeleteConfirmOpen(false);
      setSelectedById({});
      if (res.deleted_ids.length >= speciesList.length && page > 1) {
        setPage((prev) => Math.max(1, prev - 1));
      }
      await queryClient.invalidateQueries({
        queryKey: ADMIN_SPECIES_QUERY_KEYS.all,
      });
      toast.success(`Đã xóa ${res.count} hồ sơ loài đã chọn.`);
      if (res.cleanupFailedCount > 0) {
        toast.warning(
          `Đã xóa các loài khỏi CSDL, nhưng ${res.cleanupFailedCount} ảnh trên Cloudinary chưa dọn dẹp được.`
        );
      }
    },
    onError: (err) => {
      toast.error(formatAdminErrorMessage(err));
    },
  });

  const speciesList = speciesQuery.data?.items ?? [];
  const total = speciesQuery.data?.total ?? 0;
  const currentPage = speciesQuery.data?.page ?? page;
  const availableGroups = groupsQuery.data ?? [];
  const threatenedLevels =
    threatenedLevelsQuery.data ?? THREATENED_SPECIES_LEVELS;

  const selectedIds = Object.keys(selectedById);
  const allVisibleSelected =
    speciesList.length > 0 &&
    speciesList.every((item) => Boolean(selectedById[item.id]));

  useEffect(() => {
    if (speciesQuery.isError && !speciesQuery.isFetching) {
      toast.error(formatAdminErrorMessage(speciesQuery.error), {
        id: "admin-species-load-error",
      });
    }
  }, [speciesQuery.isError, speciesQuery.isFetching, speciesQuery.error]);

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedById((prev) => {
        const next = { ...prev };
        for (const item of speciesList) {
          delete next[item.id];
        }
        return next;
      });
    } else {
      setSelectedById((prev) => {
        const next = { ...prev };
        for (const item of speciesList) {
          next[item.id] = item;
        }
        return next;
      });
    }
  }

  function toggleSelectOne(item: SpeciesListItem) {
    setSelectedById((prev) => {
      const next = { ...prev };
      if (next[item.id]) {
        delete next[item.id];
      } else {
        next[item.id] = item;
      }
      return next;
    });
  }

  function openBulkModal() {
    const rows = Object.values(selectedById).map((s) => ({
      original: s,
      species: s.species ?? "",
      group: s.group ?? "",
      threatened_symbol:
        s.threatened_symbol ?? (threatenedLevels[0]?.code || "NE"),
    }));
    setBulkRows(rows);
    setBulkQuickThreatened("");
    setBulkQuickGroup("");
    setBulkError(null);
    setBulkModalOpen(true);
  }

  function applyQuickFillToBulkRows() {
    setBulkRows((prev) =>
      prev.map((row) => ({
        ...row,
        threatened_symbol: bulkQuickThreatened || row.threatened_symbol,
        group: bulkQuickGroup.trim() ? bulkQuickGroup.trim() : row.group,
      }))
    );
  }

  function handleBulkUpdate(e: React.FormEvent) {
    e.preventDefault();
    const hasEmptyName = bulkRows.some((r) => !r.species.trim());
    if (hasEmptyName) {
      setBulkError("Tên khoa học là trường bắt buộc ở mọi dòng.");
      return;
    }

    setBulkError(null);
    bulkUpdateMutation.mutate(
      bulkRows.map((row) => ({
        id: row.original.id,
        species: row.species.trim(),
        group: row.group.trim() || null,
        threatened_symbol: row.threatened_symbol,
      }))
    );
  }

  const colSpanCount =
    5 + (canSelectRows ? 1 : 0) + (canUpdate || canDelete ? 1 : 0);

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Sinh vật biển"
        description="Quản lý hồ sơ phân loại học, tọa độ phân bố và hình ảnh loài."
        meta={`${total} loài`}
        isUpdating={speciesQuery.isFetching && !speciesQuery.isPending}
        actions={
          <>
            {canManageIucn && (
              <Link
                href="/admin/species/threatened-levels"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                <ShieldAlert
                  className="h-3.5 w-3.5 text-foreground-muted"
                  aria-hidden="true"
                />
                <span>Mức IUCN</span>
              </Link>
            )}
            {canImport && !isMobileDevice && (
              <Link
                href="/admin/species/import"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5 text-foreground-muted"
                  aria-hidden="true"
                />
                <span>Thêm nhiều loài</span>
              </Link>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={() => {
                  setDrawerError(null);
                  setEditingSpecies(null);
                  setDrawerOpen(true);
                }}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm loài</span>
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
        <div className="relative sm:col-span-2 lg:flex-1">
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
            placeholder="Tìm theo tên khoa học, tên thường gọi, họ, chi..."
            className="h-9 w-full rounded-md border border-border-strong bg-background pr-3 pl-9 text-sm focus:border-foreground focus:outline-none"
          />
        </div>

        <select
          value={groupFilter}
          onChange={(e) => {
            setGroupFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Lọc theo nhóm loài"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium text-foreground focus:border-foreground focus:outline-none lg:w-auto"
        >
          <option value="all">Tất cả nhóm loài</option>
          {availableGroups.map((grp) => (
            <option key={grp} value={grp}>
              {grp}
            </option>
          ))}
        </select>

        <select
          value={threatenedFilter}
          onChange={(e) => {
            setThreatenedFilter(e.target.value as SpeciesThreatenedFilter);
            setPage(1);
          }}
          aria-label="Lọc theo mức IUCN"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium text-foreground focus:border-foreground focus:outline-none lg:w-auto"
        >
          <option value="all">Tất cả mức IUCN</option>
          {threatenedLevels.map((lvl) => (
            <option key={lvl.code} value={lvl.code}>
              {lvl.code} — {lvl.label}
            </option>
          ))}
        </select>
      </div>

      {canSelectRows && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-2.5">
          <p className="text-xs font-medium text-foreground">
            Đã chọn{" "}
            <span className="font-mono font-semibold">{selectedIds.length}</span>{" "}
            loài
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {canBulkUpdate && (
              <button
                type="button"
                onClick={openBulkModal}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
              >
                <Layers
                  className="h-3.5 w-3.5 text-foreground-muted"
                  aria-hidden="true"
                />
                <span>Cập nhật hàng loạt</span>
              </button>
            )}
            {canBulkDelete && (
              <button
                type="button"
                onClick={() => setBulkDeleteConfirmOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-coral px-3 text-xs font-medium text-white hover:bg-brand-coral-dark"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa đã chọn</span>
              </button>
            )}
          </div>
        </div>
      )}

      {speciesQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách sinh vật biển...</span>
        </div>
      ) : speciesQuery.isError && speciesList.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatAdminErrorMessage(speciesQuery.error)}</span>
          <button
            type="button"
            onClick={() => void speciesQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {speciesQuery.isError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-2.5 text-xs text-status-danger">
              <span>{formatAdminErrorMessage(speciesQuery.error)}</span>
              <button
                type="button"
                onClick={() => void speciesQuery.refetch()}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-status-danger/30 bg-background px-2.5 font-medium text-foreground hover:bg-surface"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          )}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="md:hidden">
            {canSelectRows && speciesList.length > 0 && (
              <label className="flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2.5 text-xs font-medium text-foreground-muted">
                <span className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Chọn tất cả loài đang hiển thị"
                    className="h-4 w-4 accent-foreground"
                  />
                  <span>Chọn tất cả trang này</span>
                </span>
                <span className="font-mono text-[11px] text-foreground-subtle">
                  {speciesList.length} loài
                </span>
              </label>
            )}

            <div
              className={cn(
                "divide-y divide-border transition-opacity duration-150",
                speciesQuery.isFetching &&
                  !speciesQuery.isPending &&
                  "pointer-events-none opacity-60"
              )}
            >
              {speciesList.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                  Không tìm thấy loài nào phù hợp bộ lọc hiện tại.
                </p>
              ) : (
                speciesList.map((item) => {
                  const thumb = getPrimaryThumbnail(item);
                  const commonName = getPrimaryCommonName(item);
                  const level = getThreatenedLevel(
                    item.threatened_symbol,
                    threatenedLevels
                  );
                  const checked = Boolean(selectedById[item.id]);

                  return (
                    <div
                      key={item.id}
                      className={cn(
                        "space-y-2.5 p-4 transition-colors",
                        checked && "bg-surface"
                      )}
                    >
                      <div className="flex items-start gap-3">
                        {canSelectRows && (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectOne(item)}
                            aria-label={`Chọn ${item.species}`}
                            className="mt-1 h-4 w-4 shrink-0 accent-foreground"
                          />
                        )}
                        <div className="h-12 w-14 shrink-0 overflow-hidden rounded border border-border bg-surface-muted">
                          {thumb ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={getOptimizedCloudinaryUrl(
                                thumb.thumbnail,
                                "card"
                              )}
                              alt={commonName || item.species || "Ảnh loài"}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-sm font-medium text-foreground">
                              <ScientificName item={item} />
                            </p>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: level.hex }}
                              />
                              {level.code}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-foreground-muted">
                            {commonName ?? "Chưa có tên thường gọi"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground-muted">
                        <span>
                          {item.group || "—"}
                          {item.family ? ` • ${item.family}` : ""}
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <MapPin
                            className="h-3.5 w-3.5 text-foreground-subtle"
                            aria-hidden="true"
                          />
                          {item.counts?.coordinates ?? 0} tọa độ
                        </span>
                        <span className="font-mono">
                          {item.counts?.thumbnails ?? item.thumbnails.length} ảnh
                        </span>
                        <span className="font-mono text-foreground-subtle">
                          {item.counts?.common_names ?? item.common_names.length}{" "}
                          tên • {item.counts?.references ?? 0} nguồn
                        </span>
                      </div>

                      {(canUpdate || canDelete) && (
                        <div className="flex items-center justify-end gap-1.5 pt-0.5">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => {
                                setDrawerError(null);
                                setEditingSpecies(item);
                                setDrawerOpen(true);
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
                              onClick={() => setDeletingSpecies(item)}
                              aria-label={`Xóa ${item.species}`}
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
                  );
                })
              )}
            </div>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  {canSelectRows && (
                    <th className="w-10 px-4 py-2.5">
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={toggleSelectAll}
                        aria-label="Chọn tất cả loài đang hiển thị"
                        className="h-4 w-4 accent-foreground"
                      />
                    </th>
                  )}
                  <th className="px-3 py-2.5">Sinh vật biển</th>
                  <th className="px-3 py-2.5">Nhóm / Họ</th>
                  <th className="px-3 py-2.5">IUCN</th>
                  <th className="px-3 py-2.5">Tọa độ & Ảnh</th>
                  <th className="px-3 py-2.5">Tên gọi & Nguồn</th>
                  {(canUpdate || canDelete) && (
                    <th className="px-4 py-2.5 text-right">Thao tác</th>
                  )}
                </tr>
              </thead>
              <tbody
                className={cn(
                  "divide-y divide-border transition-opacity duration-150",
                  speciesQuery.isFetching &&
                    !speciesQuery.isPending &&
                    "pointer-events-none opacity-60"
                )}
              >
                {speciesList.length === 0 ? (
                  <tr>
                    <td
                      colSpan={colSpanCount}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Không tìm thấy loài nào phù hợp bộ lọc hiện tại.
                    </td>
                  </tr>
                ) : (
                  speciesList.map((item) => {
                    const thumb = getPrimaryThumbnail(item);
                    const commonName = getPrimaryCommonName(item);
                    const level = getThreatenedLevel(
                      item.threatened_symbol,
                      threatenedLevels
                    );
                    const checked = Boolean(selectedById[item.id]);

                    return (
                      <tr
                        key={item.id}
                        className={cn(
                          "transition-colors hover:bg-surface/70",
                          checked && "bg-surface"
                        )}
                      >
                        {canSelectRows && (
                          <td className="px-4 py-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleSelectOne(item)}
                              aria-label={`Chọn ${item.species}`}
                              className="h-4 w-4 accent-foreground"
                            />
                          </td>
                        )}
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-13 shrink-0 overflow-hidden rounded border border-border bg-surface-muted">
                              {thumb ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={getOptimizedCloudinaryUrl(
                                    thumb.thumbnail,
                                    "card"
                                  )}
                                  alt={
                                    commonName || item.species || "Ảnh loài"
                                  }
                                  className="h-full w-full object-cover"
                                />
                              ) : null}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                <ScientificName item={item} />
                              </p>
                              <p className="truncate text-xs text-foreground-muted">
                                {commonName ?? "Chưa có tên thường gọi"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs">
                          <p className="font-medium text-foreground">
                            {item.group || "—"}
                          </p>
                          <p className="text-foreground-muted">
                            {item.family || "—"}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-medium text-foreground">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: level.hex }}
                            />
                            {level.code}
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-foreground-muted">
                          <span className="inline-flex items-center gap-1">
                            <MapPin
                              className="h-3.5 w-3.5 text-foreground-subtle"
                              aria-hidden="true"
                            />
                            {item.counts?.coordinates ?? 0}
                          </span>
                          <span className="mx-2 text-border-strong">•</span>
                          <span>
                            {item.counts?.thumbnails ?? item.thumbnails.length}{" "}
                            ảnh
                          </span>
                        </td>
                        <td className="px-3 py-3 font-mono text-xs text-foreground-subtle">
                          {item.counts?.common_names ??
                            item.common_names.length}{" "}
                          tên • {item.counts?.references ?? 0} nguồn
                        </td>
                        {(canUpdate || canDelete) && (
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canUpdate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDrawerError(null);
                                    setEditingSpecies(item);
                                    setDrawerOpen(true);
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
                                  onClick={() => setDeletingSpecies(item)}
                                  aria-label={`Xóa ${item.species}`}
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

          <AdminPagination
            page={currentPage}
            pageSize={pageSize}
            total={total}
            itemLabel="loài"
            onPageChange={setPage}
          />
          </div>
        </div>
      )}

      <SpeciesFormDrawer
        open={drawerOpen}
        initialSpecies={editingSpecies}
        threatenedLevels={threatenedLevels}
        isSaving={saveMutation.isPending}
        serverError={drawerError}
        onClose={() => {
          if (saveMutation.isPending) return;
          setDrawerOpen(false);
          setEditingSpecies(null);
          setDrawerError(null);
        }}
        onSave={(payload) =>
          saveMutation.mutate({
            editingId: editingSpecies?.id ?? null,
            payload,
          })
        }
        onQueueSaved={({ succeededCount }) => {
          if (succeededCount > 0) {
            setPage(1);
            void queryClient.invalidateQueries({
              queryKey: ADMIN_SPECIES_QUERY_KEYS.all,
            });
          }
        }}
      />

      <AdminModal
        open={bulkModalOpen}
        onClose={() => {
          if (!bulkUpdateMutation.isPending) setBulkModalOpen(false);
        }}
        title={`Cập nhật ${bulkRows.length} loài đã chọn`}
        description="Áp dụng giá trị chung hoặc chỉnh trực tiếp từng dòng trước khi lưu."
        maxWidthClassName="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              disabled={bulkUpdateMutation.isPending}
              onClick={() => setBulkModalOpen(false)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="bulk-species-form"
              disabled={bulkUpdateMutation.isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
            >
              {bulkUpdateMutation.isPending && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>
                {bulkUpdateMutation.isPending ? "Đang lưu..." : "Lưu thay đổi"}
              </span>
            </button>
          </>
        }
      >
        <form
          id="bulk-species-form"
          onSubmit={handleBulkUpdate}
          className="space-y-4"
        >
          {bulkError && (
            <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2 text-xs font-medium text-status-danger">
              {bulkError}
            </div>
          )}

          <div className="flex flex-col gap-2 rounded-md border border-border bg-surface p-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1">
              <label className="block text-[11px] font-medium text-foreground-muted">
                Áp dụng nhanh mức IUCN
              </label>
              <select
                value={bulkQuickThreatened}
                disabled={bulkUpdateMutation.isPending}
                onChange={(e) =>
                  setBulkQuickThreatened(
                    e.target.value as ThreatenedSymbol | ""
                  )
                }
                className="h-8 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs disabled:opacity-60"
              >
                <option value="">Giữ nguyên từng dòng</option>
                {threatenedLevels.map((lvl) => (
                  <option key={lvl.code} value={lvl.code}>
                    {lvl.code} — {lvl.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex-1 space-y-1">
              <label className="block text-[11px] font-medium text-foreground-muted">
                Áp dụng nhanh nhóm loài
              </label>
              <input
                type="text"
                value={bulkQuickGroup}
                disabled={bulkUpdateMutation.isPending}
                onChange={(e) => setBulkQuickGroup(e.target.value)}
                placeholder="Để trống nếu giữ nguyên"
                className="h-8 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs disabled:opacity-60"
              />
            </div>
            <button
              type="button"
              disabled={bulkUpdateMutation.isPending}
              onClick={applyQuickFillToBulkRows}
              className="h-8 shrink-0 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-60"
            >
              Điền xuống bảng
            </button>
          </div>

          <div className="max-h-72 overflow-auto rounded-md border border-border">
            <div className="divide-y divide-border sm:hidden">
              {bulkRows.map((row, idx) => (
                <div key={row.original.id} className="space-y-2 p-3 text-xs">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-foreground-muted">
                      Tên khoa học *
                    </label>
                    <input
                      type="text"
                      value={row.species}
                      disabled={bulkUpdateMutation.isPending}
                      onChange={(e) => {
                        setBulkError(null);
                        setBulkRows((prev) =>
                          prev.map((item, i) =>
                            i === idx
                              ? { ...item, species: e.target.value }
                              : item
                          )
                        );
                      }}
                      className="h-8 w-full rounded border border-border-strong bg-background px-2.5 disabled:opacity-60"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-foreground-muted">
                        Nhóm loài
                      </label>
                      <input
                        type="text"
                        value={row.group}
                        disabled={bulkUpdateMutation.isPending}
                        onChange={(e) =>
                          setBulkRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, group: e.target.value }
                                : item
                            )
                          )
                        }
                        className="h-8 w-full rounded border border-border-strong bg-background px-2.5 disabled:opacity-60"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-foreground-muted">
                        Mức IUCN
                      </label>
                      <select
                        value={row.threatened_symbol}
                        disabled={bulkUpdateMutation.isPending}
                        onChange={(e) =>
                          setBulkRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    threatened_symbol: e.target
                                      .value as ThreatenedSymbol,
                                  }
                                : item
                            )
                          )
                        }
                        className="h-8 w-full rounded border border-border-strong bg-background px-2 font-mono disabled:opacity-60"
                      >
                        {threatenedLevels.map((lvl) => (
                          <option key={lvl.code} value={lvl.code}>
                            {lvl.code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <table className="hidden w-full border-collapse text-left text-xs sm:table">
              <thead>
                <tr className="border-b border-border bg-surface text-foreground-muted">
                  <th className="px-3 py-2 font-medium">Tên khoa học *</th>
                  <th className="px-3 py-2 font-medium">Nhóm loài</th>
                  <th className="px-3 py-2 font-medium">Mức IUCN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bulkRows.map((row, idx) => (
                  <tr key={row.original.id}>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={row.species}
                        disabled={bulkUpdateMutation.isPending}
                        onChange={(e) => {
                          setBulkError(null);
                          setBulkRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, species: e.target.value }
                                : item
                            )
                          );
                        }}
                        className="h-8 w-full rounded border border-border-strong bg-background px-2.5 disabled:opacity-60"
                      />
                      {row.species.trim() && (
                        <p className="mt-1 truncate text-[11px] text-foreground-muted">
                          <ScientificName
                            item={{
                              genus: row.original.genus,
                              species: row.species,
                            }}
                          />
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={row.group}
                        disabled={bulkUpdateMutation.isPending}
                        onChange={(e) =>
                          setBulkRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, group: e.target.value }
                                : item
                            )
                          )
                        }
                        className="h-8 w-full rounded border border-border-strong bg-background px-2.5 disabled:opacity-60"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={row.threatened_symbol}
                        disabled={bulkUpdateMutation.isPending}
                        onChange={(e) =>
                          setBulkRows((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    threatened_symbol: e.target
                                      .value as ThreatenedSymbol,
                                  }
                                : item
                            )
                          )
                        }
                        className="h-8 w-full rounded border border-border-strong bg-background px-2 font-mono disabled:opacity-60"
                      >
                        {threatenedLevels.map((lvl) => (
                          <option key={lvl.code} value={lvl.code}>
                            {lvl.code}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(deletingSpecies)}
        onClose={() => {
          if (!deleteOneMutation.isPending) setDeletingSpecies(null);
        }}
        title="Xác nhận xóa hồ sơ loài"
        description={
          deletingSpecies ? (
            <>
              Hồ sơ loài {"\""}
              <ScientificName
                item={deletingSpecies}
                className="font-medium text-foreground"
              />
              {"\""} cùng các tọa độ, tham khảo và ảnh Cloudinary gắn kèm sẽ bị
              xóa.
            </>
          ) : undefined
        }
        maxWidthClassName="max-w-md"
        footer={
          <>
            <button
              type="button"
              disabled={deleteOneMutation.isPending}
              onClick={() => setDeletingSpecies(null)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={deleteOneMutation.isPending || !deletingSpecies}
              onClick={() => {
                if (deletingSpecies) deleteOneMutation.mutate(deletingSpecies);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-status-danger px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {deleteOneMutation.isPending && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>
                {deleteOneMutation.isPending ? "Đang xóa..." : "Xóa hồ sơ loài"}
              </span>
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-foreground-muted">
          Thao tác này không thể hoàn tác.
        </p>
      </AdminModal>

      <AdminModal
        open={bulkDeleteConfirmOpen}
        onClose={() => {
          if (!bulkDeleteMutation.isPending) setBulkDeleteConfirmOpen(false);
        }}
        title={`Xác nhận xóa ${selectedIds.length} loài đã chọn`}
        description="Tất cả các hồ sơ loài đã chọn và ảnh Cloudinary gắn kèm sẽ bị xóa khỏi hệ thống."
        maxWidthClassName="max-w-md"
        footer={
          <>
            <button
              type="button"
              disabled={bulkDeleteMutation.isPending}
              onClick={() => setBulkDeleteConfirmOpen(false)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={bulkDeleteMutation.isPending || selectedIds.length === 0}
              onClick={() => bulkDeleteMutation.mutate(selectedIds)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-status-danger px-4 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
            >
              {bulkDeleteMutation.isPending && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>
                {bulkDeleteMutation.isPending ? "Đang xóa..." : "Xóa hàng loạt"}
              </span>
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-foreground-muted">
          Thao tác này không thể hoàn tác. Hãy kiểm tra kỹ danh sách đã chọn trước khi xác nhận.
        </p>
      </AdminModal>
    </div>
  );
}
