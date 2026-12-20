"use client";

import React, { useState } from "react";
import { Image as ImageIcon, MapPin, Plus, Star, Trash2 } from "lucide-react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import type { Species, ThreatenedSymbol } from "@/src/types";

interface SpeciesFormDrawerProps {
  open: boolean;
  initialSpecies: Species | null;
  onClose: () => void;
  onSave: (next: Species) => void;
}

type FormTab = "taxonomy" | "names_refs" | "coordinates" | "thumbnails";

function createBlankSpecies(): Species {
  const now = new Date().toISOString();
  return {
    id: `sp-new-${Date.now()}`,
    group: "San hô cứng",
    phylum: "Cnidaria",
    class: "Hexacorallia",
    order: "Scleractinia",
    family: "",
    genus: "",
    species: "",
    threatened_symbol: "NE",
    impact: "",
    description: "",
    characteristic: "",
    habitat: "",
    vietnam_distribution: "",
    global_distribution: "",
    created_at: now,
    updated_at: now,
    common_names: [],
    coordinates: [],
    references: [],
    thumbnails: [],
  };
}

function SpeciesFormDrawerContent({
  initialSpecies,
  onClose,
  onSave,
}: Omit<SpeciesFormDrawerProps, "open">) {
  const [tab, setTab] = useState<FormTab>("taxonomy");
  const [form, setForm] = useState<Species>(() =>
    initialSpecies
      ? JSON.parse(JSON.stringify(initialSpecies))
      : createBlankSpecies()
  );
  const [error, setError] = useState<string | null>(null);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.species?.trim()) {
      setTab("taxonomy");
      setError("Tên khoa học của loài là trường bắt buộc.");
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
      title={initialSpecies ? "Chỉnh sửa hồ sơ loài" : "Thêm hồ sơ loài mới"}
      subtitle={initialSpecies?.species ?? undefined}
      maxWidthClassName="max-w-3xl"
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
            form="species-editor-form"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
          >
            {initialSpecies ? "Lưu thay đổi" : "Tạo hồ sơ loài"}
          </button>
        </>
      }
    >
      <div className="mb-5 flex flex-wrap gap-1 rounded-md border border-border bg-surface p-1 text-xs font-medium">
        {[
          { key: "taxonomy", label: "Định danh & Sinh học" },
          {
            key: "names_refs",
            label: `Tên gọi & Tham khảo (${form.common_names.length + form.references.length})`,
          },
          {
            key: "coordinates",
            label: `Tọa độ (${form.coordinates.length})`,
          },
          {
            key: "thumbnails",
            label: `Hình ảnh (${form.thumbnails.length})`,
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

      {error && (
        <div className="mb-4 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
          {error}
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
                  value={form.species ?? ""}
                  onChange={(e) => {
                    setError(null);
                    setForm((prev) => ({ ...prev, species: e.target.value }));
                  }}
                  placeholder="Ví dụ: Isopora palifera (Lamarck, 1816)"
                  className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm italic text-foreground focus:border-foreground focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Nhóm loài
                </label>
                <input
                  type="text"
                  value={form.group ?? ""}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, group: e.target.value }))
                  }
                  placeholder="Cá xương, San hô cứng..."
                  className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Mức đe dọa IUCN
                </label>
                <select
                  value={form.threatened_symbol}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      threatened_symbol: e.target.value as ThreatenedSymbol,
                    }))
                  }
                  className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none"
                >
                  {THREATENED_SPECIES_LEVELS.map((lvl) => (
                    <option key={lvl.code} value={lvl.code}>
                      {lvl.code} — {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              {(
                [
                  ["phylum", "Ngành"],
                  ["class", "Lớp"],
                  ["order", "Bộ"],
                  ["family", "Họ"],
                  ["genus", "Chi"],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1">
                  <label className="block text-[11px] font-medium text-foreground-muted">
                    {label}
                  </label>
                  <input
                    type="text"
                    value={form[field] ?? ""}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, [field]: e.target.value }))
                    }
                    className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs focus:border-foreground focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4">
              {(
                [
                  ["description", "Mô tả tổng quan"],
                  ["characteristic", "Đặc điểm nhận dạng"],
                  ["impact", "Giá trị / Tác động sinh thái"],
                  ["habitat", "Sinh cảnh & độ sâu"],
                  ["vietnam_distribution", "Phân bố tại Việt Nam"],
                  ["global_distribution", "Phân bố thế giới"],
                ] as const
              ).map(([field, label]) => (
                <div key={field} className="space-y-1.5">
                  <label className="block text-xs font-medium text-foreground">
                    {label}
                  </label>
                  <textarea
                    rows={field === "description" || field === "habitat" ? 3 : 2}
                    value={form[field] ?? ""}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, [field]: e.target.value }))
                    }
                    className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm text-foreground focus:border-foreground focus:outline-none"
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
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      common_names: [
                        ...prev.common_names,
                        {
                          id: `cn-${Date.now()}`,
                          species_id: prev.id,
                          name: "",
                          created_at: new Date().toISOString(),
                          updated_at: new Date().toISOString(),
                        },
                      ],
                    }))
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm tên gọi</span>
                </button>
              </div>
              {form.common_names.length === 0 ? (
                <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-foreground-muted">
                  Chưa có tên phổ thông nào.
                </p>
              ) : (
                <div className="space-y-2">
                  {form.common_names.map((cnItem, idx) => (
                    <div key={cnItem.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={cnItem.name}
                        placeholder="Ví dụ: Cá ngựa đen"
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            common_names: prev.common_names.map((item, i) =>
                              i === idx ? { ...item, name: e.target.value } : item
                            ),
                          }))
                        }
                        className="h-9 flex-1 rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            common_names: prev.common_names.filter(
                              (_, i) => i !== idx
                            ),
                          }))
                        }
                        aria-label="Xóa tên gọi"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground-muted hover:text-status-danger"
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
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      references: [
                        ...prev.references,
                        {
                          id: `ref-${Date.now()}`,
                          species_id: prev.id,
                          path: "",
                          created_at: new Date().toISOString(),
                          updated_at: new Date().toISOString(),
                        },
                      ],
                    }))
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thêm nguồn</span>
                </button>
              </div>
              {form.references.length === 0 ? (
                <p className="rounded-md border border-dashed border-border p-4 text-center text-xs text-foreground-muted">
                  Chưa có liên kết WoRMS, IUCN hoặc tài liệu tham khảo.
                </p>
              ) : (
                <div className="space-y-2">
                  {form.references.map((refItem, idx) => (
                    <div key={refItem.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={refItem.path}
                        placeholder="https://www.marinespecies.org/..."
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            references: prev.references.map((item, i) =>
                              i === idx ? { ...item, path: e.target.value } : item
                            ),
                          }))
                        }
                        className="h-9 flex-1 rounded-md border border-border-strong bg-background px-3 font-mono text-xs focus:border-foreground focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            references: prev.references.filter(
                              (_, i) => i !== idx
                            ),
                          }))
                        }
                        aria-label="Xóa nguồn tham khảo"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border text-foreground-muted hover:text-status-danger"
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
                <MapPin className="h-4 w-4 text-foreground-muted" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-foreground">
                  Tọa độ ghi nhận phân bố
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    coordinates: [
                      ...prev.coordinates,
                      {
                        id: `coord-${Date.now()}`,
                        species_id: prev.id,
                        latitude: 12.2388,
                        longitude: 109.1967,
                        location_name: "",
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                      },
                    ],
                  }))
                }
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm tọa độ</span>
              </button>
            </div>

            {form.coordinates.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-6 text-center text-xs text-foreground-muted">
                Chưa có tọa độ nào được ghi nhận cho loài này.
              </p>
            ) : (
              <div className="space-y-2.5">
                {form.coordinates.map((coord, idx) => (
                  <div
                    key={coord.id}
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
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            coordinates: prev.coordinates.map((c, i) =>
                              i === idx
                                ? { ...c, latitude: Number(e.target.value) }
                                : c
                            ),
                          }))
                        }
                        className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs"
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
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            coordinates: prev.coordinates.map((c, i) =>
                              i === idx
                                ? { ...c, longitude: Number(e.target.value) }
                                : c
                            ),
                          }))
                        }
                        className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 font-mono text-xs"
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-5">
                      <label className="block text-[11px] font-medium text-foreground-muted">
                        Địa danh
                      </label>
                      <input
                        type="text"
                        value={coord.location_name ?? ""}
                        placeholder="Ví dụ: Hòn Mun, Khánh Hòa"
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            coordinates: prev.coordinates.map((c, i) =>
                              i === idx
                                ? { ...c, location_name: e.target.value }
                                : c
                            ),
                          }))
                        }
                        className="h-9 w-full rounded-md border border-border-strong bg-background px-2.5 text-xs"
                      />
                    </div>
                    <div className="flex justify-end sm:col-span-1">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            coordinates: prev.coordinates.filter(
                              (_, i) => i !== idx
                            ),
                          }))
                        }
                        aria-label="Xóa tọa độ"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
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
                <ImageIcon className="h-4 w-4 text-foreground-muted" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-foreground">
                  Hình ảnh thực địa
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    thumbnails: [
                      ...prev.thumbnails,
                      {
                        id: `thumb-${Date.now()}`,
                        species_id: prev.id,
                        thumbnail: "",
                        description: "",
                        is_primary: prev.thumbnails.length === 0,
                        cloudinary_public_id: "",
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                      },
                    ],
                  }))
                }
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs font-medium hover:bg-surface-muted"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm ảnh</span>
              </button>
            </div>

            {form.thumbnails.length === 0 ? (
              <p className="rounded-md border border-dashed border-border p-6 text-center text-xs text-foreground-muted">
                Chưa có hình ảnh nào cho loài này.
              </p>
            ) : (
              <div className="space-y-3">
                {form.thumbnails.map((thumb, idx) => (
                  <div
                    key={thumb.id}
                    className={cn(
                      "flex flex-col gap-3 rounded-md border p-3 sm:flex-row sm:items-start",
                      thumb.is_primary
                        ? "border-foreground bg-surface"
                        : "border-border bg-background"
                    )}
                  >
                    <div className="relative h-24 w-32 shrink-0 overflow-hidden rounded border border-border bg-surface-muted">
                      {thumb.thumbnail ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={getOptimizedCloudinaryUrl(
                            thumb.thumbnail,
                            "card"
                          )}
                          alt={thumb.description || form.species || "Ảnh loài"}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          value={thumb.thumbnail}
                          placeholder="URL ảnh"
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              thumbnails: prev.thumbnails.map((t, i) =>
                                i === idx
                                  ? { ...t, thumbnail: e.target.value }
                                  : t
                              ),
                            }))
                          }
                          className="h-8 rounded border border-border-strong bg-background px-2.5 font-mono text-[11px]"
                        />
                        <input
                          type="text"
                          value={thumb.cloudinary_public_id ?? ""}
                          placeholder="Mã ảnh Cloudinary (tùy chọn)"
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              thumbnails: prev.thumbnails.map((t, i) =>
                                i === idx
                                  ? {
                                      ...t,
                                      cloudinary_public_id: e.target.value,
                                    }
                                  : t
                              ),
                            }))
                          }
                          className="h-8 rounded border border-border-strong bg-background px-2.5 font-mono text-[11px]"
                        />
                      </div>

                      <input
                        type="text"
                        value={thumb.description ?? ""}
                        placeholder="Chú thích ảnh thực địa..."
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            thumbnails: prev.thumbnails.map((t, i) =>
                              i === idx
                                ? { ...t, description: e.target.value }
                                : t
                            ),
                          }))
                        }
                        className="h-8 w-full rounded border border-border-strong bg-background px-2.5 text-xs"
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              thumbnails: prev.thumbnails.map((t, i) => ({
                                ...t,
                                is_primary: i === idx,
                              })),
                            }))
                          }
                          className={cn(
                            "inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium",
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
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              thumbnails: prev.thumbnails.filter(
                                (_, i) => i !== idx
                              ),
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-status-danger hover:underline"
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

export default function SpeciesFormDrawer({
  open,
  initialSpecies,
  onClose,
  onSave,
}: SpeciesFormDrawerProps) {
  if (!open) return null;
  return (
    <SpeciesFormDrawerContent
      key={initialSpecies?.id ?? "new"}
      initialSpecies={initialSpecies}
      onClose={onClose}
      onSave={onSave}
    />
  );
}
