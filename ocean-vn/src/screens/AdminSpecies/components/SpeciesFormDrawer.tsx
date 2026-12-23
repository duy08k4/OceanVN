"use client";

import React, { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Edit3,
  HelpCircle,
  Image as ImageIcon,
  Loader2,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminImageUploadField, {
  LocalFilePreviewImg,
  type AdminImageFieldValue,
} from "@/src/screens/Admin/components/AdminImageUploadField";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import { getThreatenedLevel } from "@/src/screens/Species/speciesHelpers";
import type {
  Species,
  SpeciesListItem,
  ThreatenedSpeciesLevel,
  ThreatenedSymbol,
} from "@/src/types";
import {
  ADMIN_SPECIES_QUERY_KEYS,
  type SpeciesFormSubmitPayload,
  type SpeciesQueueSaveProgress,
  fetchSpeciesDetail,
  saveSpeciesQueue,
} from "../service";

interface SpeciesFormDrawerProps {
  open: boolean;
  initialSpecies: SpeciesListItem | Species | null;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  isSaving?: boolean;
  serverError?: string | null;
  onClose: () => void;
  onSave: (payload: SpeciesFormSubmitPayload) => void;
  onQueueSaved?: (result: {
    succeededCount: number;
    failedCount: number;
  }) => void;
}

type FormTab = "taxonomy" | "names_refs" | "coordinates" | "thumbnails";

interface SpeciesTaxonomyPreset {
  group: string;
  phylum: string;
  class: string;
  order: string;
  family: string;
  genus: string;
}

interface QueuedSpeciesItem {
  queueId: string;
  payload: SpeciesFormSubmitPayload;
  errorMessage: string | null;
}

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

function speciesToFormPayload(species: Species): SpeciesFormSubmitPayload {
  return {
    species: species.species ?? "",
    group: species.group ?? null,
    phylum: species.phylum ?? null,
    class: species.class ?? null,
    order: species.order ?? null,
    family: species.family ?? null,
    genus: species.genus ?? null,
    threatened_symbol: species.threatened_symbol ?? null,
    impact: species.impact ?? null,
    description: species.description ?? null,
    characteristic: species.characteristic ?? null,
    habitat: species.habitat ?? null,
    vietnam_distribution: species.vietnam_distribution ?? null,
    global_distribution: species.global_distribution ?? null,
    common_names: (species.common_names ?? []).map((item) => ({
      name: item.name,
    })),
    coordinates: (species.coordinates ?? []).map((coord) => ({
      latitude: coord.latitude,
      longitude: coord.longitude,
      location_name: coord.location_name ?? null,
    })),
    references: (species.references ?? []).map((ref) => ({ path: ref.path })),
    thumbnails: (species.thumbnails ?? []).map((thumb) => ({
      url: thumb.thumbnail,
      description: thumb.description ?? null,
      is_primary: thumb.is_primary,
      cloudinary_public_id: thumb.cloudinary_public_id ?? null,
      pendingFile: null,
    })),
  };
}

function normalizeSpeciesKey(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

function SpeciesFormBody({
  formId,
  initialValues,
  taxonomyPreset,
  threatenedLevels = THREATENED_SPECIES_LEVELS,
  isSaving = false,
  serverError = null,
  reservedSpeciesNames,
  onSave,
}: {
  formId: string;
  initialValues: SpeciesFormSubmitPayload | null;
  taxonomyPreset?: SpeciesTaxonomyPreset | null;
  threatenedLevels?: ThreatenedSpeciesLevel[];
  isSaving?: boolean;
  serverError?: string | null;
  reservedSpeciesNames?: string[];
  onSave: (payload: SpeciesFormSubmitPayload) => void;
}) {
  const activeLevels =
    threatenedLevels.length > 0 ? threatenedLevels : THREATENED_SPECIES_LEVELS;
  const [tab, setTab] = useState<FormTab>("taxonomy");
  const [speciesName, setSpeciesName] = useState(
    initialValues?.species ?? ""
  );
  const [group, setGroup] = useState(
    initialValues?.group ?? taxonomyPreset?.group ?? ""
  );
  const [threatenedSymbol, setThreatenedSymbol] = useState<ThreatenedSymbol>(
    initialValues?.threatened_symbol ?? (activeLevels[0]?.code || "NE")
  );
  const [phylum, setPhylum] = useState(
    initialValues?.phylum ?? taxonomyPreset?.phylum ?? ""
  );
  const [className, setClassName] = useState(
    initialValues?.class ?? taxonomyPreset?.class ?? ""
  );
  const [orderName, setOrderName] = useState(
    initialValues?.order ?? taxonomyPreset?.order ?? ""
  );
  const [family, setFamily] = useState(
    initialValues?.family ?? taxonomyPreset?.family ?? ""
  );
  const [genus, setGenus] = useState(
    initialValues?.genus ?? taxonomyPreset?.genus ?? ""
  );
  const [description, setDescription] = useState(
    initialValues?.description ?? ""
  );
  const [characteristic, setCharacteristic] = useState(
    initialValues?.characteristic ?? ""
  );
  const [impact, setImpact] = useState(initialValues?.impact ?? "");
  const [habitat, setHabitat] = useState(initialValues?.habitat ?? "");
  const [vietnamDistribution, setVietnamDistribution] = useState(
    initialValues?.vietnam_distribution ?? ""
  );
  const [globalDistribution, setGlobalDistribution] = useState(
    initialValues?.global_distribution ?? ""
  );

  const [commonNames, setCommonNames] = useState<DraftTextEntry[]>(() =>
    (initialValues?.common_names ?? []).map((cnItem, idx) => ({
      localKey: `cn-${idx}-${cnItem.name}`,
      value: cnItem.name,
    }))
  );
  const [references, setReferences] = useState<DraftTextEntry[]>(() =>
    (initialValues?.references ?? []).map((refItem, idx) => ({
      localKey: `ref-${idx}-${refItem.path}`,
      value: refItem.path,
    }))
  );
  const [coordinates, setCoordinates] = useState<DraftCoordEntry[]>(() =>
    (initialValues?.coordinates ?? []).map((coord, idx) => ({
      localKey: `coord-${idx}`,
      latitude: String(coord.latitude),
      longitude: String(coord.longitude),
      location_name: coord.location_name ?? "",
    }))
  );
  const [thumbnails, setThumbnails] = useState<DraftThumbEntry[]>(() =>
    (initialValues?.thumbnails ?? []).map((thumb, idx) => ({
      localKey: `thumb-${idx}`,
      image: {
        url: thumb.url,
        cloudinary_public_id: thumb.cloudinary_public_id ?? null,
        pendingFile: thumb.pendingFile ?? null,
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

    if (reservedSpeciesNames?.length) {
      const normalized = normalizeSpeciesKey(trimmedSpecies);
      if (reservedSpeciesNames.some((n) => normalizeSpeciesKey(n) === normalized)) {
        setTab("taxonomy");
        setValidationError(
          `Loài "${trimmedSpecies}" đã có sẵn trong danh sách chờ. Hãy chỉnh sửa mục đó thay vì thêm trùng.`
        );
        return;
      }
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
    <>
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

      <form id={formId} onSubmit={handleSave} className="space-y-5">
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
    </>
  );
}

function SpeciesFormDrawerContent({
  initialSpecies,
  threatenedLevels = THREATENED_SPECIES_LEVELS,
  isSaving = false,
  serverError = null,
  onClose,
  onSave,
}: Omit<SpeciesFormDrawerProps, "open" | "initialSpecies" | "onQueueSaved"> & {
  initialSpecies: Species;
}) {
  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title="Chỉnh sửa hồ sơ loài"
      subtitle={<ScientificName item={initialSpecies} />}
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
            <span>{isSaving ? "Đang lưu..." : "Lưu thay đổi"}</span>
          </button>
        </>
      }
    >
      <SpeciesFormBody
        formId="species-editor-form"
        initialValues={speciesToFormPayload(initialSpecies)}
        threatenedLevels={threatenedLevels}
        isSaving={isSaving}
        serverError={serverError}
        onSave={onSave}
      />
    </AdminDrawer>
  );
}

function SpeciesCreateQueueWorkspace({
  threatenedLevels = THREATENED_SPECIES_LEVELS,
  onClose,
  onQueueSaved,
}: {
  threatenedLevels?: ThreatenedSpeciesLevel[];
  onClose: () => void;
  onQueueSaved?: (result: {
    succeededCount: number;
    failedCount: number;
  }) => void;
}) {
  const activeLevels =
    threatenedLevels.length > 0 ? threatenedLevels : THREATENED_SPECIES_LEVELS;

  const [queue, setQueue] = useState<QueuedSpeciesItem[]>([]);
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const [formRevision, setFormRevision] = useState(0);
  const [formCollapsed, setFormCollapsed] = useState(false);
  const [mobileTab, setMobileTab] = useState<"form" | "queue">("form");
  const [keepTaxonomy, setKeepTaxonomy] = useState(false);
  const [keepTaxonomyTooltip, setKeepTaxonomyTooltip] = useState<{
    left: number;
    top: number;
    placement: "top" | "bottom";
  } | null>(null);
  const [taxonomyPreset, setTaxonomyPreset] =
    useState<SpeciesTaxonomyPreset | null>(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [isSavingQueue, setIsSavingQueue] = useState(false);
  const [saveProgress, setSaveProgress] =
    useState<SpeciesQueueSaveProgress | null>(null);

  const editingItem = editingQueueId
    ? (queue.find((item) => item.queueId === editingQueueId) ?? null)
    : null;

  const reservedSpeciesNames = queue
    .filter((item) => item.queueId !== editingQueueId)
    .map((item) => item.payload.species);

  const hasUnsavedItems = queue.length > 0 || isSavingQueue;

  useEffect(() => {
    if (!hasUnsavedItems) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedItems]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || isSavingQueue || confirmDiscardOpen) return;
      if (queue.length === 0) {
        onClose();
      } else {
        setConfirmDiscardOpen(true);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmDiscardOpen, isSavingQueue, onClose, queue.length]);

  function showKeepTaxonomyTooltip(anchor: HTMLElement) {
    const rect = anchor.getBoundingClientRect();
    const tooltipWidth = 280;
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : 1024;
    const centeredLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(centeredLeft, viewportWidth - tooltipWidth - 12)
    );
    const placeBelow = rect.top < 170;
    setKeepTaxonomyTooltip({
      left: clampedLeft,
      top: placeBelow ? rect.bottom + 8 : rect.top - 8,
      placement: placeBelow ? "bottom" : "top",
    });
  }

  function requestCloseWorkspace() {
    if (isSavingQueue) return;
    if (queue.length === 0) {
      onClose();
      return;
    }
    setConfirmDiscardOpen(true);
  }

  function handleFormSubmit(payload: SpeciesFormSubmitPayload) {
    if (editingQueueId) {
      setQueue((prev) =>
        prev.map((item) =>
          item.queueId === editingQueueId
            ? { ...item, payload, errorMessage: null }
            : item
        )
      );
      setEditingQueueId(null);
      setFormRevision((prev) => prev + 1);
      toast.success(`Đã cập nhật "${payload.species}" trong danh sách chờ.`);
      return;
    }

    const nextId = `q-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setQueue((prev) => [
      ...prev,
      { queueId: nextId, payload, errorMessage: null },
    ]);

    if (keepTaxonomy) {
      setTaxonomyPreset({
        group: payload.group ?? "",
        phylum: payload.phylum ?? "",
        class: payload.class ?? "",
        order: payload.order ?? "",
        family: payload.family ?? "",
        genus: payload.genus ?? "",
      });
    } else {
      setTaxonomyPreset(null);
    }

    setFormRevision((prev) => prev + 1);
    toast.success(`Đã đưa "${payload.species}" vào danh sách chờ.`);
  }

  function handleEditQueuedItem(item: QueuedSpeciesItem) {
    if (isSavingQueue) return;
    setEditingQueueId(item.queueId);
    setFormCollapsed(false);
    setMobileTab("form");
    setFormRevision((prev) => prev + 1);
  }

  function handleCancelEditQueuedItem() {
    setEditingQueueId(null);
    setFormRevision((prev) => prev + 1);
  }

  function handleRemoveQueuedItem(queueId: string) {
    if (isSavingQueue) return;
    setQueue((prev) => prev.filter((item) => item.queueId !== queueId));
    if (editingQueueId === queueId) {
      setEditingQueueId(null);
      setFormRevision((prev) => prev + 1);
    }
  }

  function handleCollapseForm() {
    setFormCollapsed(true);
    setMobileTab("queue");
  }

  function handleExpandForm() {
    setFormCollapsed(false);
    setMobileTab("form");
  }

  async function handleSaveAllToDatabase() {
    if (queue.length === 0 || isSavingQueue) return;

    const snapshot = queue.map((item) => ({
      queueId: item.queueId,
      payload: item.payload,
    }));

    setIsSavingQueue(true);
    setEditingQueueId(null);
    setSaveProgress({
      currentIndex: 1,
      total: snapshot.length,
      currentSpeciesName: snapshot[0].payload.species,
      succeededCount: 0,
      failedCount: 0,
    });

    try {
      const result = await saveSpeciesQueue({
        items: snapshot,
        onProgress: (nextProgress) => setSaveProgress(nextProgress),
        onItemSucceeded: (queueId) => {
          setQueue((prev) => prev.filter((item) => item.queueId !== queueId));
        },
        onItemFailed: (failure) => {
          setQueue((prev) =>
            prev.map((item) =>
              item.queueId === failure.queueId
                ? { ...item, errorMessage: failure.errorMessage }
                : item
            )
          );
        },
      });

      const succeededCount = result.succeededIds.length;
      const failedCount = result.failedItems.length;

      if (succeededCount > 0) {
        onQueueSaved?.({ succeededCount, failedCount });
      }

      if (result.cleanupFailedCount > 0) {
        toast.warning(
          `Không dọn được ${result.cleanupFailedCount} ảnh tạm trên Cloudinary.`
        );
      }

      if (failedCount === 0) {
        toast.success(`Đã lưu thành công ${succeededCount} hồ sơ loài.`);
        onClose();
      } else {
        setMobileTab("queue");
        setFormCollapsed(false);
        toast.warning(
          `Đã lưu ${succeededCount}/${snapshot.length} loài. Còn ${failedCount} loài bị lỗi cần kiểm tra lại.`
        );
      }
    } catch (err) {
      toast.error(
        formatAdminErrorMessage(err, {
          fallback:
            "Không thể khởi tạo phiên tải lên danh sách loài. Vui lòng thử lại.",
        })
      );
    } finally {
      setIsSavingQueue(false);
      setSaveProgress(null);
    }
  }

  const progressPercent = saveProgress
    ? Math.min(
        100,
        Math.round(
          ((saveProgress.succeededCount + saveProgress.failedCount) /
            Math.max(1, saveProgress.total)) *
            100
        )
      )
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thêm hồ sơ loài mới"
      onClick={requestCloseWorkspace}
    >
      <div
        className="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-background shadow-elevated sm:h-[90vh] sm:rounded-lg sm:border sm:border-border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">
                Thêm hồ sơ loài mới
              </h2>
              <span className="rounded border border-border bg-surface px-2 py-0.5 font-mono text-[11px] font-medium text-foreground-muted">
                Chờ lưu: {queue.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-foreground-muted">
              Nhập từng loài đưa vào danh sách chờ để rà soát, sau đó lưu toàn bộ
              lên hệ thống trong một lượt.
            </p>
          </div>
          <button
            type="button"
            disabled={isSavingQueue}
            onClick={requestCloseWorkspace}
            aria-label="Đóng"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex border-b border-border bg-surface px-4 py-2 lg:hidden">
          <div className="grid w-full grid-cols-2 gap-1 rounded-md border border-border bg-background p-0.5 text-xs font-medium">
            <button
              type="button"
              disabled={isSavingQueue}
              onClick={() => {
                setFormCollapsed(false);
                setMobileTab("form");
              }}
              className={cn(
                "rounded px-3 py-1.5 transition-colors",
                mobileTab === "form"
                  ? "bg-foreground font-semibold text-background"
                  : "text-foreground-muted hover:text-foreground"
              )}
            >
              {editingItem ? "Đang sửa mục chờ" : "Form nhập"}
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("queue")}
              className={cn(
                "rounded px-3 py-1.5 transition-colors",
                mobileTab === "queue"
                  ? "bg-foreground font-semibold text-background"
                  : "text-foreground-muted hover:text-foreground"
              )}
            >
              Danh sách chờ ({queue.length})
            </button>
          </div>
        </div>

        <div
          className={cn(
            "grid min-h-0 flex-1 grid-cols-1 overflow-hidden",
            formCollapsed
              ? "lg:grid-cols-1"
              : "lg:grid-cols-[minmax(0,1fr)_370px] xl:grid-cols-[minmax(0,1fr)_400px]"
          )}
        >
          <div
            className={cn(
              "flex min-h-0 flex-col border-border lg:border-r",
              formCollapsed ? "hidden" : mobileTab !== "form" ? "hidden lg:flex" : "flex"
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface/60 px-4 py-2.5 sm:px-6">
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <span className="font-semibold text-foreground">
                  {editingItem ? "Đang chỉnh sửa mục chờ" : "Thông tin loài mới"}
                </span>
                {editingItem && (
                  <span className="truncate text-foreground-muted">
                    — <ScientificName item={editingItem.payload} />
                  </span>
                )}
              </div>

              {!editingItem && (
                <div className="inline-flex items-center gap-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-foreground-secondary">
                    <input
                      type="checkbox"
                      disabled={isSavingQueue}
                      checked={keepTaxonomy}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setKeepTaxonomy(checked);
                        if (!checked) setTaxonomyPreset(null);
                      }}
                      className="h-3.5 w-3.5 accent-foreground"
                    />
                    <span>Giữ bậc phân loại (Nhóm → Chi)</span>
                  </label>
                  <button
                    type="button"
                    aria-label="Giải thích tùy chọn Giữ bậc phân loại"
                    onMouseEnter={(e) => showKeepTaxonomyTooltip(e.currentTarget)}
                    onMouseLeave={() => setKeepTaxonomyTooltip(null)}
                    onFocus={(e) => showKeepTaxonomyTooltip(e.currentTarget)}
                    onBlur={() => setKeepTaxonomyTooltip(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (keepTaxonomyTooltip) {
                        setKeepTaxonomyTooltip(null);
                      } else {
                        showKeepTaxonomyTooltip(e.currentTarget);
                      }
                    }}
                    className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-foreground-muted transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
                  >
                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div
              onScroll={() => setKeepTaxonomyTooltip(null)}
              className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5"
            >
              <SpeciesFormBody
                key={`${editingQueueId ?? "new"}:${formRevision}`}
                formId="species-queue-form"
                initialValues={editingItem?.payload ?? null}
                taxonomyPreset={editingItem ? null : taxonomyPreset}
                threatenedLevels={activeLevels}
                isSaving={isSavingQueue}
                reservedSpeciesNames={reservedSpeciesNames}
                onSave={handleFormSubmit}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3 sm:px-6">
              <button
                type="button"
                disabled={isSavingQueue}
                onClick={handleCollapseForm}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
              >
                <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thu gọn form</span>
              </button>

              <div className="flex flex-wrap items-center gap-2">
                {editingItem && (
                  <button
                    type="button"
                    disabled={isSavingQueue}
                    onClick={handleCancelEditQueuedItem}
                    className="h-9 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
                  >
                    Hủy sửa
                  </button>
                )}
                <button
                  type="submit"
                  form="species-queue-form"
                  disabled={isSavingQueue}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {editingItem ? "Cập nhật mục chờ" : "Đưa vào danh sách"}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <aside
            className={cn(
              "flex min-h-0 flex-col bg-surface/35",
              formCollapsed
                ? "flex"
                : mobileTab !== "queue"
                  ? "hidden lg:flex"
                  : "flex"
            )}
          >
            <div className="flex items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
              <div className="min-w-0">
                <h3 className="text-xs font-semibold text-foreground">
                  Danh sách chờ lưu ({queue.length})
                </h3>
                <p className="text-[11px] text-foreground-muted">
                  Ảnh chỉ tải lên Cloudinary khi nhấn lưu tất cả.
                </p>
              </div>

              {formCollapsed && (
                <button
                  type="button"
                  disabled={isSavingQueue}
                  onClick={handleExpandForm}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-60"
                >
                  <PanelLeftOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Mở lại form</span>
                </button>
              )}
            </div>

            {saveProgress && (
              <div className="space-y-1.5 border-b border-border bg-surface px-4 py-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex min-w-0 items-center gap-1.5 font-medium text-foreground">
                    <Loader2
                      className="h-3.5 w-3.5 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      Đang lưu {saveProgress.currentIndex}/{saveProgress.total}:{" "}
                      {saveProgress.currentSpeciesName}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-foreground-muted">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full bg-foreground transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-4">
              {queue.length === 0 ? (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-8 text-center">
                  <p className="text-xs font-medium text-foreground-secondary">
                    Chưa có loài nào trong danh sách chờ
                  </p>
                  <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-foreground-muted">
                    Điền thông tin ở form rồi nhấn{" "}
                    <strong className="text-foreground">
                      Đưa vào danh sách
                    </strong>{" "}
                    để gom nhiều loài trước khi lưu lên hệ thống.
                  </p>
                </div>
              ) : (
                <div
                  className={cn(
                    "grid grid-cols-1 gap-2.5",
                    formCollapsed && "sm:grid-cols-2 lg:grid-cols-3"
                  )}
                >
                  {queue.map((item) => {
                    const firstThumb =
                      item.payload.thumbnails.find((t) => t.is_primary) ??
                      item.payload.thumbnails[0] ??
                      null;
                    const level = getThreatenedLevel(
                      item.payload.threatened_symbol,
                      activeLevels
                    );
                    const isEditingThis = editingQueueId === item.queueId;

                    return (
                      <div
                        key={item.queueId}
                        className={cn(
                          "space-y-2 rounded-lg border bg-background p-3 transition-colors",
                          isEditingThis
                            ? "border-foreground ring-1 ring-foreground/20"
                            : item.errorMessage
                              ? "border-status-danger/50 bg-status-danger-soft/30"
                              : "border-border"
                        )}
                      >
                        <div className="flex items-start gap-2.5">
                          <div className="flex h-11 w-14 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-surface-muted text-foreground-subtle">
                            {firstThumb?.pendingFile ? (
                              <LocalFilePreviewImg
                                file={firstThumb.pendingFile}
                                alt={item.payload.species}
                                className="h-full w-full object-cover"
                              />
                            ) : firstThumb?.url.trim() ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={getOptimizedCloudinaryUrl(
                                  firstThumb.url.trim(),
                                  "card"
                                )}
                                alt={item.payload.species}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-4 w-4" aria-hidden="true" />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-1.5">
                              <p className="min-w-0 text-xs font-medium text-foreground">
                                <ScientificName item={item.payload} />
                              </p>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                                <span
                                  className="h-1.5 w-1.5 rounded-full"
                                  style={{ backgroundColor: level.hex }}
                                />
                                {level.code}
                              </span>
                            </div>

                            <p className="mt-0.5 truncate text-[11px] text-foreground-muted">
                              {item.payload.common_names[0]?.name ??
                                "Chưa có tên thường gọi"}
                            </p>

                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[10px] text-foreground-subtle">
                              <span className="inline-flex items-center gap-0.5">
                                <MapPin className="h-3 w-3" aria-hidden="true" />
                                {item.payload.coordinates.length}
                              </span>
                              <span>{item.payload.thumbnails.length} ảnh</span>
                              <span>
                                {item.payload.common_names.length} tên
                              </span>
                              <span>
                                {item.payload.references.length} nguồn
                              </span>
                            </div>
                          </div>
                        </div>

                        {item.errorMessage && (
                          <div className="flex items-start gap-1.5 rounded border border-status-danger/30 bg-status-danger-soft px-2.5 py-1.5 text-[11px] text-status-danger">
                            <AlertTriangle
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="leading-snug">
                              {item.errorMessage}
                            </span>
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-1.5 pt-0.5">
                          <button
                            type="button"
                            disabled={isSavingQueue}
                            onClick={() => handleEditQueuedItem(item)}
                            className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-[11px] font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSavingQueue}
                            onClick={() => handleRemoveQueuedItem(item.queueId)}
                            aria-label={`Xóa ${item.payload.species} khỏi danh sách chờ`}
                            className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2 border-t border-border bg-surface px-4 py-3">
              <button
                type="button"
                disabled={queue.length === 0 || isSavingQueue}
                onClick={() => void handleSaveAllToDatabase()}
                className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingQueue ? (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {isSavingQueue
                    ? "Đang lưu danh sách..."
                    : `Lưu tất cả lên hệ thống (${queue.length})`}
                </span>
              </button>

              <button
                type="button"
                disabled={isSavingQueue}
                onClick={requestCloseWorkspace}
                className="h-9 w-full rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary transition-colors hover:bg-surface-muted disabled:opacity-50"
              >
                {queue.length > 0 ? "Hủy danh sách" : "Đóng"}
              </button>
            </div>
          </aside>
        </div>
      </div>

      <AdminModal
        open={confirmDiscardOpen}
        onClose={() => setConfirmDiscardOpen(false)}
        title="Hủy danh sách loài đang chờ?"
        description={`Danh sách hiện có ${queue.length} loài chưa lưu lên hệ thống. Nếu đóng hoặc hủy bây giờ, toàn bộ dữ liệu tạm sẽ bị mất.`}
        maxWidthClassName="max-w-md"
        zIndexClassName="z-[60]"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDiscardOpen(false)}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
            >
              Tiếp tục nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmDiscardOpen(false);
                onClose();
              }}
              className="h-9 rounded-md bg-brand-coral px-4 text-xs font-semibold text-white hover:bg-brand-coral-dark"
            >
              Hủy và đóng
            </button>
          </>
        }
      >
        <p className="text-xs leading-relaxed text-foreground-muted">
          Các ảnh bạn vừa chọn mới chỉ nằm tạm trên thiết bị và chưa được tải
          lên Cloudinary.
        </p>
      </AdminModal>

      {keepTaxonomyTooltip && (
        <div
          role="tooltip"
          style={{
            left: `${keepTaxonomyTooltip.left}px`,
            top: `${keepTaxonomyTooltip.top}px`,
            transform:
              keepTaxonomyTooltip.placement === "top"
                ? "translateY(-100%)"
                : undefined,
          }}
          className="pointer-events-none fixed z-[80] w-[280px] rounded-md border border-border-strong bg-background p-3 shadow-elevated"
        >
          <p className="text-xs font-semibold text-foreground">
            Giữ bậc phân loại (Nhóm → Chi)
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-foreground-secondary">
            Khi bật, sau khi nhấn{" "}
            <strong className="text-foreground">Đưa vào danh sách</strong>, 6 ô{" "}
            <strong>Nhóm, Ngành, Lớp, Bộ, Họ, Chi</strong> sẽ được giữ nguyên
            cho loài tiếp theo để đỡ nhập lặp lại. Các trường riêng (tên khoa
            học, mô tả, tên gọi, tọa độ, ảnh, nguồn) vẫn tự xóa sạch.
          </p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-foreground-muted">
            Ví dụ: thêm liên tiếp nhiều loài san hô cùng chi{" "}
            <em className="text-foreground-secondary">Acropora</em>.
          </p>
        </div>
      )}
    </div>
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
  onQueueSaved,
}: SpeciesFormDrawerProps) {
  if (!open) return null;
  if (!initialSpecies) {
    return (
      <SpeciesCreateQueueWorkspace
        threatenedLevels={threatenedLevels}
        onClose={onClose}
        onQueueSaved={onQueueSaved}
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
