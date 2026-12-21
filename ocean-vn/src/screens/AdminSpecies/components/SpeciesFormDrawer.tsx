"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Image as ImageIcon,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Star,
  Trash2,
} from "lucide-react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { cn } from "@/src/lib/cn";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminImageUploadField, {
  type AdminImageFieldValue,
} from "@/src/screens/Admin/components/AdminImageUploadField";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import type {
  Species,
  SpeciesListItem,
  ThreatenedSpeciesLevel,
  ThreatenedSymbol,
} from "@/src/types";
import {
  ADMIN_SPECIES_QUERY_KEYS,
  type SpeciesFormSubmitPayload,
  fetchSpeciesDetail,
} from "../service";

interface SpeciesFormDrawerProps {
  open: boolean;
  initialSpecies: SpeciesListItem | Species | null;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  isSaving?: boolean;
  serverError?: string | null;
  onClose: () => void;
  onSave: (payload: SpeciesFormSubmitPayload) => void;
}

type FormTab = "taxonomy" | "names_refs" | "coordinates" | "thumbnails";

interface DraftTextEntry {
  localKey: string;
  value: string;
}

interface DraftCoordEntry {
  localKey: string;
  latitude: string;
  longitude: string;
  location_name: string;
}

interface DraftThumbEntry {
  localKey: string;
  image: AdminImageFieldValue;
  description: string;
  is_primary: boolean;
}

function SpeciesFormDrawerContent({
  initialSpecies,
  threatenedLevels = THREATENED_SPECIES_LEVELS,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: Omit<SpeciesFormDrawerProps, "open" | "initialSpecies"> & {
  initialSpecies: Species | null;
}) {
  const activeLevels =
    threatenedLevels.length > 0 ? threatenedLevels : THREATENED_SPECIES_LEVELS;
  const [tab, setTab] = useState<FormTab>("taxonomy");
  const [speciesName, setSpeciesName] = useState(
    initialSpecies?.species ?? ""
  );
  const [group, setGroup] = useState(initialSpecies?.group ?? "");
  const [threatenedSymbol, setThreatenedSymbol] = useState<ThreatenedSymbol>(
    initialSpecies?.threatened_symbol ?? (activeLevels[0]?.code || "NE")
  );
  const [phylum, setPhylum] = useState(initialSpecies?.phylum ?? "");
  const [className, setClassName] = useState(initialSpecies?.class ?? "");
  const [orderName, setOrderName] = useState(initialSpecies?.order ?? "");
  const [family, setFamily] = useState(initialSpecies?.family ?? "");
  const [genus, setGenus] = useState(initialSpecies?.genus ?? "");
  const [description, setDescription] = useState(
    initialSpecies?.description ?? ""
  );
  const [characteristic, setCharacteristic] = useState(
    initialSpecies?.characteristic ?? ""
  );
  const [impact, setImpact] = useState(initialSpecies?.impact ?? "");
  const [habitat, setHabitat] = useState(initialSpecies?.habitat ?? "");
  const [vietnamDistribution, setVietnamDistribution] = useState(
    initialSpecies?.vietnam_distribution ?? ""
  );
  const [globalDistribution, setGlobalDistribution] = useState(
    initialSpecies?.global_distribution ?? ""
  );

  const [commonNames, setCommonNames] = useState<DraftTextEntry[]>(() =>
    (initialSpecies?.common_names ?? []).map((cnItem, idx) => ({
      localKey: cnItem.id || `cn-${idx}`,
      value: cnItem.name,
    }))
  );
  const [references, setReferences] = useState<DraftTextEntry[]>(() =>
    (initialSpecies?.references ?? []).map((refItem, idx) => ({
      localKey: refItem.id || `ref-${idx}`,
      value: refItem.path,
    }))
  );
  const [coordinates, setCoordinates] = useState<DraftCoordEntry[]>(() =>
    (initialSpecies?.coordinates ?? []).map((coord, idx) => ({
      localKey: coord.id || `coord-${idx}`,
      latitude: String(coord.latitude),
      longitude: String(coord.longitude),
      location_name: coord.location_name ?? "",
    }))
  );
  const [thumbnails, setThumbnails] = useState<DraftThumbEntry[]>(() =>
    (initialSpecies?.thumbnails ?? []).map((thumb, idx) => ({
      localKey: thumb.id || `thumb-${idx}`,
      image: {
        url: thumb.thumbnail,
        cloudinary_public_id: thumb.cloudinary_public_id ?? null,
        pendingFile: null,
      },
      description: thumb.description ?? "",
      is_primary: thumb.is_primary,
    }))
  );

  const [validationError, setValidationError] = useState<string | null>(null);
  const errorMessage = validationError ?? serverError;

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmedSpecies = speciesName.trim();
    if (!trimmedSpecies) {
      setTab("taxonomy");
      setValidationError("Tên khoa học của loài là trường bắt buộc.");
      return;
    }

    const emptyCommon = commonNames.some((c) => !c.value.trim());
    if (emptyCommon) {
      setTab("names_refs");
      setValidationError(
        "Tên phổ thông không được để trống (hãy nhập tên hoặc xóa dòng trống)."
      );
      return;
    }

    const emptyRef = references.some((r) => !r.value.trim());
    if (emptyRef) {
      setTab("names_refs");
      setValidationError(
        "Nguồn tham khảo không được để trống (hãy nhập đường dẫn hoặc xóa dòng trống)."
      );
      return;
    }

    const parsedCoords: Array<{
      latitude: number;
      longitude: number;
      location_name?: string | null;
    }> = [];
    for (const coord of coordinates) {
      const lat = Number(coord.latitude);
      const lng = Number(coord.longitude);
      if (
        !coord.latitude.trim() ||
        !coord.longitude.trim() ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        setTab("coordinates");
        setValidationError(
          "Tọa độ không hợp lệ: Vĩ độ phải trong [-90, 90] và Kinh độ trong [-180, 180]."
        );
        return;
      }
      parsedCoords.push({
        latitude: lat,
        longitude: lng,
        location_name: coord.location_name.trim() || null,
      });
    }

    const hasIncompleteThumb = thumbnails.some(
      (thumb) => !thumb.image.pendingFile && !thumb.image.url.trim()
    );
    if (hasIncompleteThumb) {
      setTab("thumbnails");
      setValidationError(
        "Vui lòng tải ảnh lên hoặc nhập URL cho tất cả các mục ảnh (hoặc xóa mục trống)."
      );
      return;
    }

    setValidationError(null);
    onSave({
      species: trimmedSpecies,
      group: group.trim() || null,
      phylum: phylum.trim() || null,
      class: className.trim() || null,
      order: orderName.trim() || null,
      family: family.trim() || null,
      genus: genus.trim() || null,
      threatened_symbol: threatenedSymbol,
      impact: impact.trim() || null,
      description: description.trim() || null,
      characteristic: characteristic.trim() || null,
      habitat: habitat.trim() || null,
      vietnam_distribution: vietnamDistribution.trim() || null,
      global_distribution: globalDistribution.trim() || null,
      common_names: commonNames.map((c) => ({ name: c.value.trim() })),
      coordinates: parsedCoords,
      references: references.map((r) => ({ path: r.value.trim() })),
      thumbnails: thumbnails.map((thumb) => ({
        url: thumb.image.url.trim(),
        description: thumb.description.trim() || null,
        is_primary: thumb.is_primary,
        cloudinary_public_id: thumb.image.cloudinary_public_id,
        pendingFile: thumb.image.pendingFile,
      })),
    });
  }

  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title={initialSpecies ? "Chỉnh sửa hồ sơ loài" : "Thêm hồ sơ loài mới"}
      subtitle={
        initialSpecies ? <ScientificName item={initialSpecies} /> : undefined
      }
      maxWidthClassName="max-w-3xl"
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
            form="species-editor-form"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isSaving
                ? "Đang lưu..."
                : initialSpecies
                  ? "Lưu thay đổi"
                  : "Tạo hồ sơ loài"}
            </span>
          </button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap gap-1 rounded-md border border-border bg-surface p-1 text-xs font-medium">
        {[
          { key: "taxonomy", label: "Định danh & Sinh học" },
          {
            key: "names_refs",
            label: `Tên gọi & Tham khảo (${commonNames.length + references.length})`,
          },
          {
            key: "coordinates",
            label: `Tọa độ (${coordinates.length})`,
          },
          {
            key: "thumbnails",
            label: `Hình ảnh (${thumbnails.length})`,
          },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as FormTab)}
            className={cn(
              "rounded px-3 py-1.5 transition-colors",
              tab === item.key
                ? "bg-background font-semibold text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                : "text-foreground-muted hover:text-foreground"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {errorMessage && (
        <div className="mb-4 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
          {errorMessage}
        </div>
      )}

      <form id="species-editor-form" onSubmit={handleSave} className="space-y-5">
        {tab === "taxonomy" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="block text-xs font-medium text-foreground">
                  Tên khoa học <span className="text-brand-coral">*</span>
                </label>
                <input
                  type="text"
                  value={speciesName}
                  disabled={isSaving}
                  onChange={(e) => {
                    setValidationError(null);
                    setSpeciesName(e.target.value);
                  }}
                  placeholder="Ví dụ: Isopora palifera (Lamarck, 1816)"
                  className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none disabled:opacity-60"
                />
                {(genus.trim() || speciesName.trim()) && (
                  <p className="mt-1 text-[11px] text-foreground-muted">
                    Hiển thị chuẩn:{" "}
                    <ScientificName
                      item={{
                        genus: genus.trim() || null,
                        species: speciesName.trim(),
                      }}
                      className="text-foreground"
                    />
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Nhóm loài
                </label>
                <input
                  type="text"
                  value={group}
                  disabled={isSaving}
                  onChange={(e) => setGroup(e.target.value)}
                  placeholder="Cá xương, San hô cứng..."
                  className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Mức đe dọa IUCN
                </label>
                <select
                  value={threatenedSymbol}
                  disabled={isSaving}
                  onChange={(e) =>
                    setThreatenedSymbol(e.target.value as ThreatenedSymbol)
                  }
                  className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
                >
                  {activeLevels.map((lvl) => (
                    <option key={lvl.code} value={lvl.code}>
                      {lvl.code} — {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {[
                {
                  key: "phylum",
                  label: "Ngành",
                  value: phylum,
                  setter: setPhylum,
                  placeholder: "Cnidaria",
                },
                {
                  key: "class",
                  label: "Lớp",
                  value: className,
                  setter: setClassName,
                  placeholder: "Hexacorallia",
                },
                {
                  key: "order",
                  label: "Bộ",
                  value: orderName,
                  setter: setOrderName,
                  placeholder: "Scleractinia",
                },
                {
                  key: "family",
                  label: "Họ",
                  value: family,
                  setter: setFamily,
                  placeholder: "Acroporidae",
                },
                {
                  key: "genus",
                  label: "Chi",
                  value: genus,
                  setter: setGenus,
                  placeholder: "Isopora",
                },
              ].map((field) => (
                <div key={field.key} className="space-y-1">
                  <label className="block text-[11px] font-medium text-foreground-muted">
                    {field.label}
                  </label>
                  <input
                    type="text"
                    value={field.value}
                    disabled={isSaving}
                    placeholder={field.placeholder}
                    onChange={(e) => field.setter(e.target.value)}
                    className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs focus:border-foreground focus:outline-none disabled:opacity-60"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4">
              {[
                {
                  key: "description",
                  label: "Mô tả tổng quan",
                  rows: 3,
                  value: description,
                  setter: setDescription,
                },
                {
                  key: "characteristic",
                  label: "Đặc điểm nhận dạng",
                  rows: 2,
                  value: characteristic,
                  setter: setCharacteristic,
                },
                {
                  key: "impact",
                  label: "Giá trị / Tác động sinh thái",
                  rows: 2,
                  value: impact,
                  setter: setImpact,
                },
                {
                  key: "habitat",
                  label: "Sinh cảnh & độ sâu",
                  rows: 3,
                  value: habitat,
                  setter: setHabitat,
                },
                {
                  key: "vietnam_distribution",
                  label: "Phân bố tại Việt Nam",
                  rows: 2,
                  value: vietnamDistribution,
                  setter: setVietnamDistribution,
                },
                {
                  key: "global_distribution",
                  label: "Phân bố thế giới",
                  rows: 2,
                  value: globalDistribution,
                  setter: setGlobalDistribution,
                },
              ].map((field) => (
                <div key={field.key} className="space-y-1.5">
                  <label className="block text-xs font-medium text-foreground">
                    {field.label}
                  </label>
                  <textarea
                    rows={field.rows}
                    value={field.value}
                    disabled={isSaving}
                    onChange={(e) => field.setter(e.target.value)}
                    className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm text-foreground focus:border-foreground focus:outline-none disabled:opacity-60"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "names_refs" && (
          <div className="space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Tên gọi phổ thông
                </h3>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setValidationError(null);
                    setCommonNames((prev) => [
                      ...prev,
                      {
                        localKey: `cn-${Date.now()}-${prev.length}`,
                        value: "",
                      },
                    ]);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm tên gọi</span>
                </button>
              </div>
              {commonNames.length === 0 ? (
                <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-foreground-muted">
                  Chưa có tên phổ thông nào.
                </p>
              ) : (
                <div className="space-y-2">
                  {commonNames.map((cnItem, idx) => (
                    <div key={cnItem.localKey} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={cnItem.value}
                        disabled={isSaving}
                        placeholder="Ví dụ: Cá ngựa đen"
                        onChange={(e) => {
                          setValidationError(null);
                          setCommonNames((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, value: e.target.value }
                                : item
                            )
                          );
                        }}
                        className="h-9 flex-1 rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          setCommonNames((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label="Xóa tên gọi"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground-muted hover:text-status-danger disabled:opacity-60"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3 border-t border-border pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Nguồn tham khảo
                </h3>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => {
                    setValidationError(null);
                    setReferences((prev) => [
                      ...prev,
                      {
                        localKey: `ref-${Date.now()}-${prev.length}`,
                        value: "",
                      },
                    ]);
                  }}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm nguồn</span>
                </button>
              </div>
              {references.length === 0 ? (
                <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-foreground-muted">
                  Chưa có liên kết WoRMS, IUCN hoặc tài liệu tham khảo.
                </p>
              ) : (
                <div className="space-y-2">
                  {references.map((refItem, idx) => (
                    <div key={refItem.localKey} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={refItem.value}
                        disabled={isSaving}
                        placeholder="https://www.marinespecies.org/..."
                        onChange={(e) => {
                          setValidationError(null);
                          setReferences((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, value: e.target.value }
                                : item
                            )
                          );
                        }}
                        className="h-9 flex-1 rounded-md border border-border-strong bg-background px-3 font-mono text-xs focus:border-foreground focus:outline-none disabled:opacity-60"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          setReferences((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label="Xóa nguồn tham khảo"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground-muted hover:text-status-danger disabled:opacity-60"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "coordinates" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin
                  className="h-4 w-4 text-foreground-muted"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-foreground">
                  Tọa độ ghi nhận phân bố
                </h3>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setValidationError(null);
                  setCoordinates((prev) => [
                    ...prev,
                    {
                      localKey: `coord-${Date.now()}-${prev.length}`,
                      latitude: "12.2388",
                      longitude: "109.1967",
                      location_name: "",
                    },
                  ]);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm tọa độ</span>
              </button>
            </div>

            {coordinates.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-6 text-center text-xs text-foreground-muted">
                Chưa có tọa độ nào được ghi nhận cho loài này.
              </p>
            ) : (
              <div className="space-y-2.5">
                {coordinates.map((coord, idx) => (
                  <div
                    key={coord.localKey}
                    className="grid grid-cols-1 gap-2.5 rounded-md border border-border bg-surface p-3 sm:grid-cols-12 sm:items-end"
                  >
                    <div className="space-y-1 sm:col-span-3">
                      <label className="block text-[11px] font-medium text-foreground-muted">
                        Vĩ độ (Lat)
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        value={coord.latitude}
                        disabled={isSaving}
                        onChange={(e) => {
                          setValidationError(null);
                          setCoordinates((prev) =>
                            prev.map((c, i) =>
                              i === idx
                                ? { ...c, latitude: e.target.value }
                                : c
                            )
                          );
                        }}
                        className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs disabled:opacity-60"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-3">
                      <label className="block text-[11px] font-medium text-foreground-muted">
                        Kinh độ (Long)
                      </label>
                      <input
                        type="number"
                        step="0.000001"
                        value={coord.longitude}
                        disabled={isSaving}
                        onChange={(e) => {
                          setValidationError(null);
                          setCoordinates((prev) =>
                            prev.map((c, i) =>
                              i === idx
                                ? { ...c, longitude: e.target.value }
                                : c
                            )
                          );
                        }}
                        className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs disabled:opacity-60"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-5">
                      <label className="block text-[11px] font-medium text-foreground-muted">
                        Địa danh
                      </label>
                      <input
                        type="text"
                        value={coord.location_name}
                        disabled={isSaving}
                        placeholder="Ví dụ: Hòn Mun, Khánh Hòa"
                        onChange={(e) =>
                          setCoordinates((prev) =>
                            prev.map((c, i) =>
                              i === idx
                                ? { ...c, location_name: e.target.value }
                                : c
                            )
                          )
                        }
                        className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs disabled:opacity-60"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() =>
                          setCoordinates((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        aria-label="Xóa tọa độ"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "thumbnails" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon
                  className="h-4 w-4 text-foreground-muted"
                  aria-hidden="true"
                />
                <h3 className="text-sm font-semibold text-foreground">
                  Hình ảnh thực địa
                </h3>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  setValidationError(null);
                  setThumbnails((prev) => [
                    ...prev,
                    {
                      localKey: `thumb-${Date.now()}-${prev.length}`,
                      image: {
                        url: "",
                        cloudinary_public_id: null,
                        pendingFile: null,
                      },
                      description: "",
                      is_primary: prev.length === 0,
                    },
                  ]);
                }}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted disabled:opacity-60"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm ảnh</span>
              </button>
            </div>

            {thumbnails.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-6 text-center text-xs text-foreground-muted">
                Chưa có hình ảnh nào cho loài này. Nhấn &ldquo;Thêm ảnh&rdquo; để tải ảnh lên Cloudinary (svbvn_web/species) hoặc dán URL.
              </p>
            ) : (
              <div className="space-y-3">
                {thumbnails.map((thumb, idx) => (
                  <div
                    key={thumb.localKey}
                    className={cn(
                      "space-y-3 rounded-lg border p-3",
                      thumb.is_primary
                        ? "border-foreground bg-surface/80"
                        : "border-border bg-background"
                    )}
                  >
                    <AdminImageUploadField
                      id={`species-thumb-${thumb.localKey}`}
                      label={`Ảnh #${idx + 1}${thumb.is_primary ? " (Ảnh đại diện)" : ""}`}
                      previewShape="logo"
                      folderHint="svbvn_web/species"
                      value={thumb.image}
                      disabled={isSaving}
                      onChange={(nextImage) => {
                        setValidationError(null);
                        setThumbnails((prev) =>
                          prev.map((t, i) =>
                            i === idx ? { ...t, image: nextImage } : t
                          )
                        );
                      }}
                    />

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={thumb.description}
                        disabled={isSaving}
                        placeholder="Chú thích ảnh thực địa..."
                        onChange={(e) =>
                          setThumbnails((prev) =>
                            prev.map((t, i) =>
                              i === idx
                                ? { ...t, description: e.target.value }
                                : t
                            )
                          )
                        }
                        className="h-8 flex-1 rounded border border-border-strong bg-background px-2.5 text-xs disabled:opacity-60"
                      />

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            setThumbnails((prev) =>
                              prev.map((t, i) => ({
                                ...t,
                                is_primary: i === idx,
                              }))
                            )
                          }
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium disabled:opacity-60",
                            thumb.is_primary
                              ? "bg-foreground text-background"
                              : "border border-border bg-background text-foreground-muted hover:text-foreground"
                          )}
                        >
                          <Star className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {thumb.is_primary
                              ? "Ảnh đại diện"
                              : "Đặt làm ảnh đại diện"}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            setThumbnails((prev) => {
                              const remaining = prev.filter(
                                (_, i) => i !== idx
                              );
                              if (
                                thumb.is_primary &&
                                remaining.length > 0 &&
                                !remaining.some((t) => t.is_primary)
                              ) {
                                remaining[0] = {
                                  ...remaining[0],
                                  is_primary: true,
                                };
                              }
                              return remaining;
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-status-danger hover:underline disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Xóa ảnh</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>
    </AdminDrawer>
  );
}

function SpeciesFormDrawerDetailLoader({
  speciesSummary,
  threatenedLevels,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: Omit<SpeciesFormDrawerProps, "open" | "initialSpecies"> & {
  speciesSummary: SpeciesListItem | Species;
}) {
  const detailQuery = useQuery({
    queryKey: ADMIN_SPECIES_QUERY_KEYS.detail(speciesSummary.id),
    queryFn: () => fetchSpeciesDetail(speciesSummary.id),
    retry: 1,
  });

  if (detailQuery.isPending) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title="Đang tải hồ sơ loài"
        subtitle={speciesSummary.species ?? speciesSummary.id}
        maxWidthClassName="max-w-3xl"
      >
        <div className="flex items-center gap-2 py-8 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải đầy đủ phân loại học, tọa độ và ảnh tư liệu...</span>
        </div>
      </AdminDrawer>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title="Không tải được hồ sơ loài"
        subtitle={speciesSummary.species ?? speciesSummary.id}
        maxWidthClassName="max-w-3xl"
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
    <SpeciesFormDrawerContent
      key={`${detailQuery.data.id}:${detailQuery.data.updated_at ?? ""}`}
      initialSpecies={detailQuery.data}
      threatenedLevels={threatenedLevels}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

export default function SpeciesFormDrawer({
  open,
  initialSpecies,
  threatenedLevels,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: SpeciesFormDrawerProps) {
  if (!open) return null;
  if (!initialSpecies) {
    return (
      <SpeciesFormDrawerContent
        key="new"
        initialSpecies={null}
        threatenedLevels={threatenedLevels}
        isSaving={isSaving}
        serverError={serverError}
        onClose={onClose}
        onSave={onSave}
      />
    );
  }

  return (
    <SpeciesFormDrawerDetailLoader
      key={initialSpecies.id}
      speciesSummary={initialSpecies}
      threatenedLevels={threatenedLevels}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
