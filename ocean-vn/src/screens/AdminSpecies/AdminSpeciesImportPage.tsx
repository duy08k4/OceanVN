"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  ImageOff,
  Play,
  RotateCcw,
  Star,
  UploadCloud,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import {
  MOCK_SPECIES_IMPORT_DATA_ONLY,
  MOCK_SPECIES_IMPORT_EXTRA_IMAGES,
  MOCK_SPECIES_IMPORT_MATCHED,
} from "@/src/screens/Admin/adminData";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import type {
  SpeciesImportExtraImage,
  SpeciesImportImageCandidate,
  SpeciesImportMatchGroup,
  SpeciesImportPreviewItem,
} from "@/src/types";

function normalizeSpeciesKey(raw: string): string {
  return raw
    .replace(/\([^)]*\)/g, " ")
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export default function AdminSpeciesImportPage() {
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const [excelFileName, setExcelFileName] = useState<string>(
    "TruongDuLieu_SVBVN_San ho cung.xlsx"
  );
  const [folderSummary, setFolderSummary] = useState<string>(
    "Chưa chọn thư mục ảnh từ máy"
  );
  const [activeTab, setActiveTab] = useState<SpeciesImportMatchGroup>("matched");
  const [matchedItems, setMatchedItems] = useState<SpeciesImportPreviewItem[]>(
    MOCK_SPECIES_IMPORT_MATCHED
  );
  const [dataOnlyItems, setDataOnlyItems] = useState<SpeciesImportPreviewItem[]>(
    MOCK_SPECIES_IMPORT_DATA_ONLY
  );
  const [extraImages, setExtraImages] = useState<SpeciesImportExtraImage[]>(
    MOCK_SPECIES_IMPORT_EXTRA_IMAGES
  );

  const [surplusModalOpen, setSurplusModalOpen] = useState(false);
  const [importState, setImportState] = useState<
    "idle" | "running" | "done" | "rolled_back"
  >("idle");
  const [batchProgress, setBatchProgress] = useState(0);
  const [importModeLabel, setImportModeLabel] = useState<string>("");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute("webkitdirectory", "");
      folderInputRef.current.setAttribute("directory", "");
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  function setPrimaryImage(itemId: string, imageId: string) {
    setMatchedItems((prev) =>
      prev.map((row) =>
        row.id === itemId
          ? {
              ...row,
              images: row.images.map((img) => ({
                ...img,
                isPrimary: img.id === imageId,
              })),
            }
          : row
      )
    );
  }

  function handleSelectExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelFileName(`${file.name} (${Math.round(file.size / 1024)} KB)`);
    setImportState("idle");
  }

  function handleSelectFolder(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) =>
      /\.(jpe?g|png|webp)$/i.test(f.name)
    );
    if (files.length === 0) return;
    setFolderSummary(`${files.length} ảnh từ máy`);

    const allSpecies = [...matchedItems, ...dataOnlyItems].map((item) => ({
      ...item,
      images: [] as SpeciesImportImageCandidate[],
    }));

    const extras: SpeciesImportExtraImage[] = [];

    files.forEach((file, idx) => {
      const stem = normalizeSpeciesKey(file.name);
      const target = allSpecies.find((sp) => {
        const key = normalizeSpeciesKey(sp.species);
        return key.length > 0 && stem.startsWith(key);
      });

      const previewUrl = URL.createObjectURL(file);
      const sizeLabel = `${Math.max(1, Math.round(file.size / 1024))} KB`;

      if (target) {
        target.images.push({
          id: `local-img-${idx}-${Date.now()}`,
          fileName: file.name,
          previewUrl,
          isPrimary: target.images.length === 0,
          sizeLabel,
        });
      } else {
        extras.push({
          id: `local-extra-${idx}-${Date.now()}`,
          fileName: file.name,
          normalizedStem: stem,
          previewUrl,
          sizeLabel,
        });
      }
    });

    setMatchedItems(allSpecies.filter((item) => item.images.length > 0));
    setDataOnlyItems(allSpecies.filter((item) => item.images.length === 0));
    setExtraImages(extras);
    setActiveTab("matched");
    setImportState("idle");
  }

  function resetSampleData() {
    setExcelFileName("TruongDuLieu_SVBVN_San ho cung.xlsx");
    setFolderSummary("Chưa chọn thư mục ảnh từ máy");
    setMatchedItems(MOCK_SPECIES_IMPORT_MATCHED);
    setDataOnlyItems(MOCK_SPECIES_IMPORT_DATA_ONLY);
    setExtraImages(MOCK_SPECIES_IMPORT_EXTRA_IMAGES);
    setActiveTab("matched");
    setImportState("idle");
    setBatchProgress(0);
  }

  function startImportProcess(mode: "with_matched_images" | "data_only") {
    setSurplusModalOpen(false);
    setImportModeLabel(
      mode === "with_matched_images"
        ? "Thêm loài không kèm ảnh dư"
        : "Chỉ thêm dữ liệu không có ảnh"
    );
    setImportState("running");
    setBatchProgress(15);

    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setBatchProgress((prev) => {
        if (prev >= 100) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          setImportState("done");
          return 100;
        }
        return prev + 25;
      });
    }, 450);
  }

  function handleTriggerImport() {
    if (extraImages.length > 0) {
      setSurplusModalOpen(true);
      return;
    }
    startImportProcess("with_matched_images");
  }

  function handleRollback() {
    if (timerRef.current) window.clearInterval(timerRef.current);
    setImportState("rolled_back");
    setBatchProgress(0);
  }

  const totalBatchItems = matchedItems.length + dataOnlyItems.length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Import loài từ Excel"
        description="Chọn bảng dữ liệu Excel và thư mục ảnh để đối khớp theo tên khoa học trước khi tải lên từng cụm 30 loài."
        actions={
          <>
            <Link
              href="/admin/species"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Danh sách loài</span>
            </Link>
            <button
              type="button"
              onClick={resetSampleData}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Làm mới</span>
            </button>
          </>
        }
      />

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <label className="flex cursor-pointer flex-col justify-between rounded-lg border border-dashed border-border-strong bg-background p-4 transition-colors hover:border-foreground">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-foreground">
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                1. File Excel dữ liệu loài (.xlsx)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                Dòng 5 trở đi là dữ liệu từng loài; hệ thống gộp các dòng trùng tên khoa học và chuẩn hóa tọa độ.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-xs">
            <span className="truncate font-mono text-foreground-secondary">
              {excelFileName}
            </span>
            <span className="shrink-0 font-medium text-foreground">
              Chọn file
            </span>
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleSelectExcel}
            className="sr-only"
          />
        </label>

        <label className="flex cursor-pointer flex-col justify-between rounded-lg border border-dashed border-border-strong bg-background p-4 transition-colors hover:border-foreground">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-foreground">
              <FolderOpen className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                2. Thư mục ảnh loài (tùy chọn)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                Tên tệp ảnh bắt đầu bằng tên khoa học của loài; ảnh khớp đầu tiên được đặt làm ảnh đại diện.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-xs">
            <span className="truncate font-mono text-foreground-secondary">
              {folderSummary}
            </span>
            <span className="shrink-0 font-medium text-foreground">
              Chọn thư mục
            </span>
          </div>
          <input
            ref={folderInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleSelectFolder}
            className="sr-only"
          />
        </label>
      </section>

      {importState !== "idle" && (
        <section className="rounded-lg border border-border bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                {importState === "running" &&
                  "Đang tải ảnh và đẩy dữ liệu theo cụm 30 loài..."}
                {importState === "done" &&
                  `Đã hoàn tất import ${totalBatchItems} loài (${importModeLabel}).`}
                {importState === "rolled_back" &&
                  "Đã hủy tiến trình và thu hồi dữ liệu vừa tạo."}
              </p>
              <p className="font-mono text-xs text-foreground-muted">
                Tiến độ: {batchProgress}% • {importModeLabel}
              </p>
            </div>
            {(importState === "running" || importState === "done") && (
              <button
                type="button"
                onClick={handleRollback}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-status-danger-soft px-3 text-xs font-medium text-status-danger hover:bg-brand-coral hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Hủy & Thu hồi</span>
              </button>
            )}
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={cn(
                "h-full transition-all duration-300",
                importState === "rolled_back"
                  ? "bg-brand-coral"
                  : importState === "done"
                    ? "bg-status-safe"
                    : "bg-foreground"
              )}
              style={{ width: `${batchProgress}%` }}
            />
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="flex flex-col gap-3 border-b border-border bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                {
                  key: "matched",
                  label: `Khớp đầy đủ (${matchedItems.length})`,
                },
                {
                  key: "data_only",
                  label: `Chỉ có dữ liệu (${dataOnlyItems.length})`,
                },
                {
                  key: "extra_image",
                  label: `Ảnh chưa khớp (${extraImages.length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                  activeTab === tab.key
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-background text-foreground-muted hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleTriggerImport}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thêm loài</span>
          </button>
        </div>

        <div className="p-4">
          {activeTab === "matched" && (
            <div className="space-y-4">
              {matchedItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-foreground-muted">
                  Chưa có loài nào khớp với ảnh trong thư mục vừa chọn.
                </p>
              ) : (
                matchedItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-md border border-border bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground-muted">
                            Dòng {item.rowNumber}
                          </span>
                          <h3 className="text-sm font-semibold italic text-foreground">
                            {item.species}
                          </h3>
                          <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-foreground">
                            {item.threatened_symbol}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-foreground-muted">
                          {item.common_names.join(", ")} • {item.coordinates_count} tọa độ
                          {item.vietnam_distribution
                            ? ` • ${item.vietnam_distribution}`
                            : ""}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-status-safe">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{item.images.length} ảnh</span>
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {item.images.map((img) => (
                        <div
                          key={img.id}
                          className={cn(
                            "flex items-center gap-3 rounded-md border bg-background p-2",
                            img.isPrimary ? "border-foreground" : "border-border"
                          )}
                        >
                          <div className="h-14 w-16 shrink-0 overflow-hidden rounded bg-surface-muted">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={img.previewUrl}
                              alt={img.fileName}
                              className="h-full w-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-mono text-[11px] font-medium text-foreground">
                              {img.fileName}
                            </p>
                            <p className="font-mono text-[10px] text-foreground-subtle">
                              {img.sizeLabel}
                            </p>
                            <button
                              type="button"
                              onClick={() => setPrimaryImage(item.id, img.id)}
                              className={cn(
                                "mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium",
                                img.isPrimary
                                  ? "bg-foreground text-background"
                                  : "text-foreground-muted hover:bg-surface-muted"
                              )}
                            >
                              <Star className="h-3 w-3" aria-hidden="true" />
                              <span>
                                {img.isPrimary ? "Ảnh chính" : "Chọn làm chính"}
                              </span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "data_only" && (
            <div className="space-y-2.5">
              {dataOnlyItems.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-md border border-border bg-surface p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground-muted">
                        Dòng {item.rowNumber}
                      </span>
                      <h3 className="text-sm font-semibold italic text-foreground">
                        {item.species}
                      </h3>
                      <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[11px]">
                        {item.threatened_symbol}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-foreground-muted">
                      {item.common_names.join(", ")}
                      {item.habitat ? ` • ${item.habitat}` : ""}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-status-warning">
                    <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Chưa có ảnh</span>
                  </span>
                </div>
              ))}
            </div>
          )}

          {activeTab === "extra_image" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {extraImages.map((img) => (
                <div
                  key={img.id}
                  className="overflow-hidden rounded-md border border-border bg-surface"
                >
                  <div className="aspect-[16/10] bg-surface-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.previewUrl}
                      alt={img.fileName}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3">
                    <p className="truncate font-mono text-xs font-medium text-foreground">
                      {img.fileName}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-foreground-muted">
                      {img.sizeLabel}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <AdminModal
        open={surplusModalOpen}
        onClose={() => setSurplusModalOpen(false)}
        title="Phát hiện ảnh chưa khớp với dữ liệu"
        description="Những hình ảnh không khớp với dữ liệu sẽ không được thêm vào hệ thống."
        footer={
          <button
            type="button"
            onClick={() => setSurplusModalOpen(false)}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
          >
            Quay lại kiểm tra
          </button>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-md border border-status-warning/30 bg-status-warning-soft px-3.5 py-2.5 text-xs text-status-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Hiện có {extraImages.length} ảnh không khớp với dòng dữ liệu nào. Vui lòng chọn cách xử lý trước khi tải lên.
            </span>
          </div>

          <button
            type="button"
            onClick={() => startImportProcess("with_matched_images")}
            className="flex w-full items-start gap-3 rounded-md border border-border bg-background p-3.5 text-left transition-colors hover:border-foreground hover:bg-surface"
          >
            <UploadCloud className="mt-0.5 h-5 w-5 shrink-0 text-foreground" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Thêm loài (Không bao gồm ảnh không khớp dữ liệu)
              </p>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Tải lên {matchedItems.length} loài đã khớp ảnh và {dataOnlyItems.length} loài chỉ có dữ liệu, bỏ qua {extraImages.length} ảnh dư.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => startImportProcess("data_only")}
            className="flex w-full items-start gap-3 rounded-md border border-border bg-background p-3.5 text-left transition-colors hover:border-foreground hover:bg-surface"
          >
            <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-foreground-muted" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                Chỉ thêm dữ liệu và không có ảnh
              </p>
              <p className="mt-0.5 text-xs text-foreground-muted">
                Bỏ qua toàn bộ bước tải ảnh, chỉ lưu dữ liệu loài từ bảng Excel.
              </p>
            </div>
          </button>
        </div>
      </AdminModal>
    </div>
  );
}
