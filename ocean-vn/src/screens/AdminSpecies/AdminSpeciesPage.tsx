"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Edit3,
  FileSpreadsheet,
  Layers,
  MapPin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import { formatDateVi } from "@/src/lib/format";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import { BASE_MOCK_SPECIES } from "@/src/screens/Species/speciesData";
import {
  filterSpeciesList,
  getPrimaryCommonName,
  getPrimaryThumbnail,
  getThreatenedLevel,
} from "@/src/screens/Species/speciesHelpers";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import type {
  Species,
  SpeciesThreatenedFilter,
  ThreatenedSymbol,
} from "@/src/types";
import SpeciesFormDrawer from "./components/SpeciesFormDrawer";

const PAGE_SIZE = 10;

interface BulkDraftRow {
  id: string;
  species: string;
  group: string;
  threatened_symbol: ThreatenedSymbol;
}

export default function AdminSpeciesPage() {
  const [speciesList, setSpeciesList] = useState<Species[]>(BASE_MOCK_SPECIES);
  const [query, setQuery] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [threatenedFilter, setThreatenedFilter] =
    useState<SpeciesThreatenedFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [editingSpecies, setEditingSpecies] = useState<Species | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkRows, setBulkRows] = useState<BulkDraftRow[]>([]);
  const [bulkQuickThreatened, setBulkQuickThreatened] = useState<
    ThreatenedSymbol | ""
  >("");
  const [bulkQuickGroup, setBulkQuickGroup] = useState("");
  const [bulkError, setBulkError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const availableGroups = useMemo(() => {
    const set = new Set<string>();
    for (const s of speciesList) {
      if (s.group?.trim()) set.add(s.group.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
  }, [speciesList]);

  const filtered = useMemo(
    () =>
      filterSpeciesList(speciesList, {
        query,
        groupFilter,
        threatenedFilter,
      }),
    [speciesList, query, groupFilter, threatenedFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedSpecies = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const allVisibleSelected =
    paginatedSpecies.length > 0 &&
    paginatedSpecies.every((s) => selectedIds.includes(s.id));

  function toggleSelectAll() {
    if (allVisibleSelected) {
      setSelectedIds((prev) =>
        prev.filter((id) => !paginatedSpecies.some((s) => s.id === id))
      );
    } else {
      const next = new Set(selectedIds);
      for (const s of paginatedSpecies) next.add(s.id);
      setSelectedIds(Array.from(next));
    }
  }

  function toggleSelectOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function openBulkModal() {
    const rows = speciesList
      .filter((s) => selectedIds.includes(s.id))
      .map((s) => ({
        id: s.id,
        species: s.species ?? "",
        group: s.group ?? "",
        threatened_symbol: s.threatened_symbol,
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

  function handleSaveSpecies(next: Species) {
    setSpeciesList((prev) => {
      const exists = prev.some((s) => s.id === next.id);
      return exists
        ? prev.map((s) => (s.id === next.id ? next : s))
        : [next, ...prev];
    });
    setDrawerOpen(false);
    const msg = editingSpecies
      ? `Đã cập nhật hồ sơ loài "${next.species}".`
      : `Đã thêm loài "${next.species}".`;
    setNotice(msg);
    toast.success(msg);
  }

  function handleDeleteOne(item: Species) {
    setSpeciesList((prev) => prev.filter((s) => s.id !== item.id));
    setSelectedIds((prev) => prev.filter((id) => id !== item.id));
    const msg = `Đã xóa hồ sơ loài "${item.species}".`;
    setNotice(msg);
    toast.success(msg);
  }

  function handleBulkDelete() {
    const count = selectedIds.length;
    setSpeciesList((prev) => prev.filter((s) => !selectedIds.includes(s.id)));
    setSelectedIds([]);
    const msg = `Đã xóa ${count} hồ sơ loài đã chọn.`;
    setNotice(msg);
    toast.success(msg);
  }

  function handleBulkUpdate(e: React.FormEvent) {
    e.preventDefault();
    const hasEmptyName = bulkRows.some((r) => !r.species.trim());
    if (hasEmptyName) {
      const msg = "Tên khoa học là trường bắt buộc ở mọi dòng.";
      setBulkError(msg);
      toast.error(msg);
      return;
    }

    const rowById = new Map(bulkRows.map((r) => [r.id, r]));
    const now = new Date().toISOString();

    setSpeciesList((prev) =>
      prev.map((s) => {
        const draft = rowById.get(s.id);
        if (!draft) return s;
        return {
          ...s,
          species: draft.species.trim(),
          group: draft.group.trim() || null,
          threatened_symbol: draft.threatened_symbol,
          updated_at: now,
        };
      })
    );
    setBulkModalOpen(false);
    setSelectedIds([]);
    const msg = `Đã cập nhật ${bulkRows.length} hồ sơ loài.`;
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Sinh vật biển"
        description="Quản lý hồ sơ phân loại học, tọa độ phân bố và hình ảnh loài."
        meta={`${filtered.length} loài`}
        actions={
          <>
            <Link
              href="/admin/species/import"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
              <span>Import Excel</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                setEditingSpecies(null);
                setDrawerOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm loài</span>
            </button>
          </>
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

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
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
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium text-foreground focus:border-foreground focus:outline-none"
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
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium text-foreground focus:border-foreground focus:outline-none"
        >
          <option value="all">Tất cả mức IUCN</option>
          {THREATENED_SPECIES_LEVELS.map((lvl) => (
            <option key={lvl.code} value={lvl.code}>
              {lvl.code} — {lvl.label}
            </option>
          ))}
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-2.5">
          <p className="text-xs font-medium text-foreground">
            Đã chọn <span className="font-mono font-semibold">{selectedIds.length}</span> loài
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openBulkModal}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <Layers className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
              <span>Cập nhật hàng loạt</span>
            </button>
            <button
              type="button"
              onClick={handleBulkDelete}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-brand-coral px-3 text-xs font-medium text-white hover:bg-brand-coral-dark"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xóa đã chọn</span>
            </button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                <th className="w-10 px-4 py-2.5">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Chọn tất cả loài đang hiển thị"
                    className="h-4 w-4 accent-foreground"
                  />
                </th>
                <th className="px-3 py-2.5">Sinh vật biển</th>
                <th className="px-3 py-2.5">Nhóm / Họ</th>
                <th className="px-3 py-2.5">IUCN</th>
                <th className="px-3 py-2.5">Tọa độ & Ảnh</th>
                <th className="px-3 py-2.5">Cập nhật</th>
                <th className="px-4 py-2.5 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {paginatedSpecies.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-sm text-foreground-muted"
                  >
                    Không tìm thấy loài nào phù hợp bộ lọc hiện tại.
                  </td>
                </tr>
              ) : (
                paginatedSpecies.map((item) => {
                  const thumb = getPrimaryThumbnail(item);
                  const commonName = getPrimaryCommonName(item);
                  const level = getThreatenedLevel(item.threatened_symbol);
                  const checked = selectedIds.includes(item.id);

                  return (
                    <tr
                      key={item.id}
                      className={cn(
                        "transition-colors hover:bg-surface/70",
                        checked && "bg-surface"
                      )}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSelectOne(item.id)}
                          aria-label={`Chọn ${item.species}`}
                          className="h-4 w-4 accent-foreground"
                        />
                      </td>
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
                                alt={commonName || item.species || "Ảnh loài"}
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
                          <MapPin className="h-3.5 w-3.5 text-foreground-subtle" aria-hidden="true" />
                          {item.coordinates.length}
                        </span>
                        <span className="mx-2 text-border-strong">•</span>
                        <span>{item.thumbnails.length} ảnh</span>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-foreground-subtle">
                        {formatDateVi(item.updated_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSpecies(item);
                              setDrawerOpen(true);
                            }}
                            className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOne(item)}
                            aria-label={`Xóa ${item.species}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <AdminPagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          itemLabel="loài"
          onPageChange={setPage}
        />
      </div>

      <SpeciesFormDrawer
        open={drawerOpen}
        initialSpecies={editingSpecies}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveSpecies}
      />

      <AdminModal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title={`Cập nhật ${bulkRows.length} loài đã chọn`}
        description="Áp dụng giá trị chung hoặc chỉnh trực tiếp từng dòng trước khi lưu."
        maxWidthClassName="max-w-3xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setBulkModalOpen(false)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
            >
              Hủy
            </button>
            <button
              type="submit"
              form="bulk-species-form"
              className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
            >
              Lưu thay đổi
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
                onChange={(e) =>
                  setBulkQuickThreatened(e.target.value as ThreatenedSymbol | "")
                }
                className="h-8 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs"
              >
                <option value="">Giữ nguyên từng dòng</option>
                {THREATENED_SPECIES_LEVELS.map((lvl) => (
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
                onChange={(e) => setBulkQuickGroup(e.target.value)}
                placeholder="Để trống nếu giữ nguyên"
                className="h-8 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={applyQuickFillToBulkRows}
              className="h-8 shrink-0 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              Điền xuống bảng
            </button>
          </div>

          <div className="max-h-72 overflow-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-surface text-foreground-muted">
                  <th className="px-3 py-2 font-medium">Tên khoa học *</th>
                  <th className="px-3 py-2 font-medium">Nhóm loài</th>
                  <th className="px-3 py-2 font-medium">Mức IUCN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {bulkRows.map((row, idx) => (
                  <tr key={row.id}>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={row.species}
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
                        className="h-8 w-full rounded border border-border-strong bg-background px-2.5 italic"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="text"
                        value={row.group}
                        onChange={(e) =>
                          setBulkRows((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, group: e.target.value } : item
                            )
                          )
                        }
                        className="h-8 w-full rounded border border-border-strong bg-background px-2.5"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={row.threatened_symbol}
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
                        className="h-8 w-full rounded border border-border-strong bg-background px-2 font-mono"
                      >
                        {THREATENED_SPECIES_LEVELS.map((lvl) => (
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
    </div>
  );
}
