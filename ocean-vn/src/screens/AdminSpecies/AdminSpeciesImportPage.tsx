"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  FileSpreadsheet,
  FolderOpen,
  ImageOff,
  Loader2,
  MapPin,
  OctagonX,
  Play,
  RotateCcw,
  Star,
  UploadCloud,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import type {
  SpeciesImportMatchGroup,
  SpeciesImportParseResult,
  SpeciesImportPreviewItem,
} from "@/src/types";
import {
  fetchPublicThreatenedLevels,
  PUBLIC_SPECIES_QUERY_KEYS,
} from "@/src/screens/Species/service";
import {
  rollbackCreatedSpeciesAndImages,
  runSpeciesBatchImport,
  SPECIES_IMPORT_BATCH_SIZE,
  type SpeciesBatchImportMode,
  type SpeciesBatchImportResult,
  type SpeciesBatchProgress,
} from "./service";
import {
  formatFileSizeLabel,
  matchSpeciesWithImages,
  parseSpeciesSpreadsheetFile,
  type ImageFileCandidateInput,
} from "./speciesImportHelpers";

const IMAGE_FILE_PATTERN = /\.(jpe?g|png|webp|avif|bmp)$/i;

type ImportFlowState =
  | "idle"
  | "running"
  | "done"
  | "stopped"
  | "rolled_back"
  | "error";

function formatRowRangeLabel(sourceRows: number[]): string {
  if (sourceRows.length === 0) return "Dòng -";
  if (sourceRows.length === 1) return `Dòng ${sourceRows[0]}`;
  const first = sourceRows[0];
  const last = sourceRows[sourceRows.length - 1];
  const isContiguous = last - first + 1 === sourceRows.length;
  return isContiguous
    ? `Dòng ${first}–${last}`
    : `Dòng ${sourceRows.join(", ")}`;
}

function buildTaxonomyLine(item: SpeciesImportPreviewItem): string {
  return [item.phylum, item.class, item.order, item.family, item.genus]
    .filter((value): value is string => Boolean(value))
    .join(" › ");
}

function getPhaseLabel(progress: SpeciesBatchProgress | null): string {
  if (!progress) return "Đang chuẩn bị tiến trình tải lên...";
  switch (progress.phase) {
    case "signing":
      return `Đang xin chữ ký Cloudinary cho cụm ${progress.currentChunk}/${progress.totalChunks}...`;
    case "uploading_images":
      return `Đang đẩy ảnh trực tiếp lên Cloudinary (${progress.uploadedImages}/${progress.totalImages} ảnh) — cụm ${progress.currentChunk}/${progress.totalChunks}...`;
    case "saving_batch":
      return `Đang lưu cụm ${progress.currentChunk}/${progress.totalChunks} (tối đa ${SPECIES_IMPORT_BATCH_SIZE} loài/cụm)...`;
    case "cleaning_up":
      return "Đang dừng và dọn ảnh chưa lưu trên Cloudinary...";
  }
}

function SpeciesItemSummary({ item }: { item: SpeciesImportPreviewItem }) {
  const taxonomy = buildTaxonomyLine(item);
  const metadataParts = [
    item.group,
    item.common_names.length > 0 ? item.common_names.join(", ") : null,
    item.coordinates.length > 0 ? `${item.coordinates.length} tọa độ` : null,
    item.references.length > 0 ? `${item.references.length} tài liệu` : null,
  ].filter((part): part is string => Boolean(part));

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground-muted">
          {formatRowRangeLabel(item.sourceRows)}
        </span>
        <h3 className="text-sm font-semibold italic text-foreground">
          {item.species}
        </h3>
        {item.threatened_symbol && (
          <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[11px] text-foreground">
            {item.threatened_symbol}
          </span>
        )}
      </div>

      {metadataParts.length > 0 && (
        <p className="text-xs text-foreground-muted">
          {metadataParts.join(" • ")}
        </p>
      )}

      {taxonomy && (
        <p className="font-mono text-[11px] text-foreground-subtle">
          {taxonomy}
        </p>
      )}

      {(item.vietnam_distribution || item.habitat) && (
        <p className="text-justify text-xs leading-relaxed text-foreground-secondary">
          {[item.vietnam_distribution, item.habitat]
            .filter((part): part is string => Boolean(part))
            .join(" — ")}
        </p>
      )}

      {item.coordinates.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <MapPin
            className="h-3.5 w-3.5 shrink-0 text-foreground-subtle"
            aria-hidden="true"
          />
          {item.coordinates.slice(0, 4).map((coord, idx) => (
            <span
              key={`${coord.latitude}-${coord.longitude}-${idx}`}
              className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted"
            >
              {coord.latitude.toFixed(4)}, {coord.longitude.toFixed(4)}
            </span>
          ))}
          {item.coordinates.length > 4 && (
            <span className="font-mono text-[10px] text-foreground-subtle">
              +{item.coordinates.length - 4} điểm
            </span>
          )}
        </div>
      )}

      {item.issues.length > 0 && (
        <div className="mt-1 rounded border border-status-warning/30 bg-status-warning-soft px-2.5 py-1.5 text-[11px] text-status-warning">
          {item.issues.join(" • ")}
        </div>
      )}
    </div>
  );
}

export default function AdminSpeciesImportPage() {
  const queryClient = useQueryClient();
  const threatenedLevelsQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.threatenedLevels,
    queryFn: () => fetchPublicThreatenedLevels({ auth: true }),
    staleTime: 0,
    retry: 1,
  });
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const rollbackOnAbortRef = useRef<boolean>(false);

  const [excelFileName, setExcelFileName] = useState<string | null>(null);
  const [excelParsing, setExcelParsing] = useState(false);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [parseResult, setParseResult] =
    useState<SpeciesImportParseResult | null>(null);

  const [folderSummary, setFolderSummary] = useState<string | null>(null);
  const [selectedImages, setSelectedImages] = useState<
    ImageFileCandidateInput[]
  >([]);
  const [primaryImageBySpecies, setPrimaryImageBySpecies] = useState<
    Record<string, string>
  >({});

  const [activeTab, setActiveTab] =
    useState<SpeciesImportMatchGroup>("matched");
  const [surplusModalOpen, setSurplusModalOpen] = useState(false);
  const [importState, setImportState] = useState<ImportFlowState>("idle");
  const [importModeLabel, setImportModeLabel] = useState<string>("");
  const [progress, setProgress] = useState<SpeciesBatchProgress | null>(null);
  const [importOutcome, setImportOutcome] =
    useState<SpeciesBatchImportResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  function revokeSelectedObjectUrls() {
    const urls = Array.isArray(objectUrlsRef.current)
      ? objectUrlsRef.current
      : [];
    for (const url of urls) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
  }

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute("webkitdirectory", "");
      folderInputRef.current.setAttribute("directory", "");
    }
    return () => {
      abortControllerRef.current?.abort();
      revokeSelectedObjectUrls();
    };
  }, []);

  const matchResult = useMemo(() => {
    const rawMatch = matchSpeciesWithImages(
      parseResult?.items ?? [],
      selectedImages
    );

    const matchedItems = rawMatch.matchedItems.map((item) => {
      const preferredId = primaryImageBySpecies[item.id];
      const hasPreferred =
        preferredId && item.images.some((img) => img.id === preferredId);
      const effectivePrimaryId = hasPreferred
        ? preferredId
        : item.images[0]?.id;

      return {
        ...item,
        images: item.images.map((img) => ({
          ...img,
          isPrimary: img.id === effectivePrimaryId,
        })),
      };
    });

    return {
      ...rawMatch,
      matchedItems,
    };
  }, [parseResult, selectedImages, primaryImageBySpecies]);

  const { matchedItems, dataOnlyItems, extraImages } = matchResult;
  const totalMatchedImages = matchedItems.reduce(
    (sum, item) => sum + item.images.length,
    0
  );
  const totalBatchItems = matchedItems.length + dataOnlyItems.length;

  const rollbackMutation = useMutation({
    mutationFn: rollbackCreatedSpeciesAndImages,
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ["species"] });
      setImportState("rolled_back");
      setImportOutcome(null);
      const rollbackMsg =
        res.failedCleanupIds.length > 0
          ? `Đã thu hồi ${res.rolledBackSpeciesCount} loài và xóa ${res.cleanedCloudinaryCount} ảnh trên Cloudinary (${res.failedCleanupIds.length} ảnh cần kiểm tra lại).`
          : `Đã thu hồi toàn bộ ${res.rolledBackSpeciesCount} loài và xóa ${res.cleanedCloudinaryCount} ảnh khỏi Cloudinary.`;
      setStatusMessage(rollbackMsg);
      toast.warning(rollbackMsg);
    },
    onError: (err) => {
      const msg =
        err instanceof Error
          ? err.message
          : "Không thể hoàn tất thu hồi dữ liệu. Vui lòng thử lại.";
      setImportState("error");
      setStatusMessage(msg);
      toast.error(msg);
    },
  });

  const importMutation = useMutation({
    mutationFn: async (vars: {
      items: SpeciesImportPreviewItem[];
      mode: SpeciesBatchImportMode;
    }) => {
      const controller = new AbortController();
      abortControllerRef.current = controller;
      return runSpeciesBatchImport({
        items: vars.items,
        mode: vars.mode,
        signal: controller.signal,
        onProgress: (nextProgress) => setProgress(nextProgress),
      });
    },
    onSuccess: async (result) => {
      abortControllerRef.current = null;
      setImportOutcome(result);

      if (result.createdSpeciesIds.length > 0) {
        await queryClient.invalidateQueries({ queryKey: ["species"] });
      }

      if (rollbackOnAbortRef.current) {
        rollbackOnAbortRef.current = false;
        if (
          result.createdSpeciesIds.length > 0 ||
          result.committedPublicIds.length > 0
        ) {
          rollbackMutation.mutate({
            createdSpeciesIds: result.createdSpeciesIds,
            committedPublicIds: result.committedPublicIds,
          });
          return;
        }
        const rolledBackMsg = `Đã hủy tiến trình và xóa ${result.cleanedUnsavedPublicIds.length} ảnh chưa lưu khỏi Cloudinary.`;
        setImportState("rolled_back");
        setStatusMessage(rolledBackMsg);
        toast.warning(rolledBackMsg);
        return;
      }

      if (result.aborted) {
        const abortedMsg = `Đã dừng tải lên. Đã lưu ${result.createdSpeciesIds.length} loài từ các cụm trước và xóa ${result.cleanedUnsavedPublicIds.length} ảnh chưa lưu trên Cloudinary.`;
        setImportState("stopped");
        setStatusMessage(abortedMsg);
        toast.warning(abortedMsg);
        return;
      }

      if (result.errorMessage) {
        const errMsg = `${result.errorMessage} Đã dọn ${result.cleanedUnsavedPublicIds.length} ảnh chưa lưu khỏi Cloudinary${result.createdSpeciesIds.length > 0 ? ` (${result.createdSpeciesIds.length} loài ở các cụm trước đã được lưu)` : ""}.`;
        setImportState("error");
        setStatusMessage(errMsg);
        toast.error(errMsg);
        return;
      }

      const doneMsg = `Đã import thành công ${result.createdSpeciesIds.length} loài (${importModeLabel}).`;
      setImportState("done");
      setStatusMessage(doneMsg);
      toast.success(doneMsg);
    },
    onError: (err) => {
      abortControllerRef.current = null;
      rollbackOnAbortRef.current = false;
      const errMsg =
        err instanceof Error
          ? err.message
          : "Không thể chạy tiến trình tải lên.";
      setImportState("error");
      setStatusMessage(errMsg);
      toast.error(errMsg);
    },
  });

  function setPrimaryImage(itemId: string, imageId: string) {
    setPrimaryImageBySpecies((prev) => ({
      ...prev,
      [itemId]: imageId,
    }));
  }

  async function handleSelectExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setExcelParsing(true);
    setExcelError(null);
    setExcelFileName(`${file.name} (${formatFileSizeLabel(file.size)})`);
    setImportState("idle");
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress(null);

    try {
      const validCodes = threatenedLevelsQuery.data?.map((item) => item.code);
      const parsed = await parseSpeciesSpreadsheetFile(file, validCodes);
      setParseResult(parsed);
      setPrimaryImageBySpecies({});

      const previewMatch = matchSpeciesWithImages(parsed.items, selectedImages);
      if (previewMatch.matchedItems.length > 0) {
        setActiveTab("matched");
      } else if (previewMatch.dataOnlyItems.length > 0) {
        setActiveTab("data_only");
      } else if (previewMatch.extraImages.length > 0) {
        setActiveTab("extra_image");
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Không thể đọc file Excel. Vui lòng kiểm tra lại định dạng bảng.";
      setParseResult(null);
      setExcelError(message);
    } finally {
      setExcelParsing(false);
    }
  }

  function handleSelectFolder(e: React.ChangeEvent<HTMLInputElement>) {
    const pickedFiles = Array.from(e.target.files ?? []).filter((f) =>
      IMAGE_FILE_PATTERN.test(f.name)
    );
    e.target.value = "";
    if (pickedFiles.length === 0) return;

    revokeSelectedObjectUrls();

    let totalBytes = 0;
    const nextImages: ImageFileCandidateInput[] = pickedFiles.map((file) => {
      totalBytes += file.size;
      const previewUrl = URL.createObjectURL(file);
      objectUrlsRef.current.push(previewUrl);
      return {
        fileName: file.name,
        sizeBytes: file.size,
        previewUrl,
        relativePath: file.webkitRelativePath || file.name,
        file,
      };
    });

    setSelectedImages(nextImages);
    setPrimaryImageBySpecies({});
    setFolderSummary(
      `${nextImages.length} ảnh hợp lệ (${formatFileSizeLabel(totalBytes)})`
    );
    setImportState("idle");
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress(null);

    const previewMatch = matchSpeciesWithImages(
      parseResult?.items ?? [],
      nextImages
    );
    if (previewMatch.matchedItems.length > 0) {
      setActiveTab("matched");
    } else if (previewMatch.extraImages.length > 0) {
      setActiveTab("extra_image");
    } else if (previewMatch.dataOnlyItems.length > 0) {
      setActiveTab("data_only");
    }
  }

  function resetAllInputs() {
    if (importState === "running") return;
    revokeSelectedObjectUrls();
    setExcelFileName(null);
    setExcelError(null);
    setParseResult(null);
    setFolderSummary(null);
    setSelectedImages([]);
    setPrimaryImageBySpecies({});
    setActiveTab("matched");
    setImportState("idle");
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress(null);
    setImportModeLabel("");
  }

  function startImportProcess(mode: SpeciesBatchImportMode) {
    setSurplusModalOpen(false);
    if (totalBatchItems === 0 || importMutation.isPending) return;

    rollbackOnAbortRef.current = false;
    setImportModeLabel(
      mode === "with_matched_images"
        ? "Thêm loài (Không bao gồm ảnh không khớp dữ liệu)"
        : "Chỉ thêm dữ liệu và không có ảnh"
    );
    setImportState("running");
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress({
      phase: mode === "with_matched_images" && matchedItems.length > 0 ? "signing" : "saving_batch",
      currentChunk: 1,
      totalChunks: Math.max(1, Math.ceil(totalBatchItems / SPECIES_IMPORT_BATCH_SIZE)),
      processedSpecies: 0,
      totalSpecies: totalBatchItems,
      uploadedImages: 0,
      totalImages:
        mode === "with_matched_images"
          ? matchedItems.reduce((sum, item) => sum + item.images.length, 0)
          : 0,
    });

    importMutation.mutate({
      items: [...matchedItems, ...dataOnlyItems],
      mode,
    });
  }

  function handleTriggerImport() {
    if (
      totalBatchItems === 0 ||
      importMutation.isPending ||
      rollbackMutation.isPending
    ) {
      return;
    }
    if (extraImages.length > 0) {
      setSurplusModalOpen(true);
      return;
    }
    startImportProcess("with_matched_images");
  }

  function handleStopOnly() {
    rollbackOnAbortRef.current = false;
    abortControllerRef.current?.abort();
  }

  function handleRollbackAll() {
    if (importMutation.isPending) {
      rollbackOnAbortRef.current = true;
      abortControllerRef.current?.abort();
      return;
    }
    if (
      importOutcome &&
      (importOutcome.createdSpeciesIds.length > 0 ||
        importOutcome.committedPublicIds.length > 0)
    ) {
      rollbackMutation.mutate({
        createdSpeciesIds: importOutcome.createdSpeciesIds,
        committedPublicIds: importOutcome.committedPublicIds,
      });
    }
  }

  const batchProgressPercent = useMemo(() => {
    if (importState === "done") return 100;
    if (!progress || progress.totalSpecies === 0) return 0;
    return Math.min(
      99,
      Math.round((progress.processedSpecies / progress.totalSpecies) * 100)
    );
  }, [importState, progress]);

  const isBusy = importMutation.isPending || rollbackMutation.isPending;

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
              disabled={isBusy}
              onClick={resetAllInputs}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-45"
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
              {excelParsing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                1. File Excel dữ liệu loài (.xlsx, .csv)
              </h2>
              <p className="mt-1 text-justify text-xs leading-relaxed text-foreground-muted">
                Dòng 1 là tiêu đề cột, dòng 2 trở đi là dữ liệu. Hệ thống tự gộp các dòng cùng Tên khoa học; ô không có dữ liệu hãy để trống.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs">
            <span className="truncate font-mono text-foreground-secondary">
              {excelFileName ?? "Chưa chọn file dữ liệu (.xlsx, .csv)"}
            </span>
            <span className="shrink-0 font-medium text-foreground">
              {excelParsing ? "Đang đọc..." : "Chọn file"}
            </span>
          </div>
          <input
            ref={excelInputRef}
            type="file"
            accept=".xlsx,.csv"
            disabled={isBusy}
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
              <p className="mt-1 text-justify text-xs leading-relaxed text-foreground-muted">
                Tên ảnh bắt đầu bằng Tên khoa học đầy đủ trong Excel (ví dụ: Isopora palifera (Lamarck, 1816)_1.jpg). Ảnh khớp đầu tiên được chọn làm ảnh đại diện.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs">
            <span className="truncate font-mono text-foreground-secondary">
              {folderSummary ?? "Chưa chọn thư mục ảnh từ máy"}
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
            disabled={isBusy}
            onChange={handleSelectFolder}
            className="sr-only"
          />
        </label>
      </section>

      {excelError && (
        <div className="flex items-start gap-2 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{excelError}</span>
        </div>
      )}

      {(parseResult || selectedImages.length > 0) && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-lg border border-border bg-surface px-4 py-3">
            <p className="text-xs text-foreground-muted">Loài đọc từ Excel</p>
            <p className="mt-1 font-mono text-lg font-semibold text-foreground">
              {totalBatchItems}
            </p>
            <p className="font-mono text-[11px] text-foreground-subtle">
              {parseResult ? `${parseResult.totalDataRows} dòng dữ liệu` : "Chưa có file"}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface px-4 py-3">
            <p className="text-xs text-foreground-muted">Khớp đầy đủ</p>
            <p className="mt-1 font-mono text-lg font-semibold text-status-safe">
              {matchedItems.length}
            </p>
            <p className="font-mono text-[11px] text-foreground-subtle">
              {totalMatchedImages} ảnh đã khớp
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface px-4 py-3">
            <p className="text-xs text-foreground-muted">Chỉ có dữ liệu</p>
            <p className="mt-1 font-mono text-lg font-semibold text-status-warning">
              {dataOnlyItems.length}
            </p>
            <p className="font-mono text-[11px] text-foreground-subtle">
              Chưa có ảnh khớp
            </p>
          </div>
          <div className="rounded-lg border border-border bg-surface px-4 py-3">
            <p className="text-xs text-foreground-muted">Ảnh chưa khớp</p>
            <p className="mt-1 font-mono text-lg font-semibold text-foreground">
              {extraImages.length}
            </p>
            <p className="font-mono text-[11px] text-foreground-subtle">
              {selectedImages.length} ảnh trong thư mục
            </p>
          </div>
        </section>
      )}

      {parseResult && parseResult.warnings.length > 0 && (
        <section className="rounded-lg border border-status-warning/30 bg-status-warning-soft px-4 py-3 text-xs text-status-warning">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Có {parseResult.warnings.length} lưu ý khi đọc dữ liệu Excel
            </span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-[11px]">
            {parseResult.warnings.slice(0, 8).map((warn, idx) => (
              <li key={`${warn.rowNumber}-${idx}`}>
                Dòng {warn.rowNumber}: {warn.message}
              </li>
            ))}
            {parseResult.warnings.length > 8 && (
              <li>...và {parseResult.warnings.length - 8} lưu ý khác.</li>
            )}
          </ul>
        </section>
      )}

      {importState !== "idle" && (
        <section className="rounded-lg border border-border bg-background p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                {importState === "running" && getPhaseLabel(progress)}
                {importState !== "running" && (statusMessage ?? "")}
              </p>
              <p className="font-mono text-xs text-foreground-muted">
                Tiến độ: {batchProgressPercent}%
                {progress
                  ? ` • ${progress.processedSpecies}/${progress.totalSpecies} loài`
                  : ""}
                {importModeLabel ? ` • ${importModeLabel}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {importState === "running" && (
                <button
                  type="button"
                  onClick={handleStopOnly}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  <OctagonX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dừng lại</span>
                </button>
              )}

              {(importState === "running" ||
                (importOutcome &&
                  importOutcome.createdSpeciesIds.length > 0)) && (
                <button
                  type="button"
                  disabled={rollbackMutation.isPending}
                  onClick={handleRollbackAll}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-status-danger-soft px-3 text-xs font-medium text-status-danger hover:bg-brand-coral hover:text-white disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {rollbackMutation.isPending
                      ? "Đang thu hồi..."
                      : "Hủy & Thu hồi toàn bộ"}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
            <div
              className={cn(
                "h-full transition-all duration-300",
                importState === "rolled_back" || importState === "error"
                  ? "bg-brand-coral"
                  : importState === "done"
                    ? "bg-status-safe"
                    : importState === "stopped"
                      ? "bg-status-warning"
                      : "bg-foreground"
              )}
              style={{ width: `${batchProgressPercent}%` }}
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
            disabled={totalBatchItems === 0 || isBusy}
            onClick={handleTriggerImport}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-45"
          >
            {importMutation.isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {importMutation.isPending ? "Đang tải lên..." : "Thêm loài"}
            </span>
          </button>
        </div>

        <div className="p-4">
          {activeTab === "matched" && (
            <div className="space-y-4">
              {matchedItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-foreground-muted">
                  {parseResult
                    ? selectedImages.length > 0
                      ? "Chưa có loài nào khớp với ảnh trong thư mục vừa chọn."
                      : "Đã đọc xong dữ liệu Excel. Hãy chọn thêm thư mục ảnh để đối khớp hình ảnh cho từng loài."
                    : "Hãy chọn file Excel (.xlsx) và thư mục ảnh để xem kết quả đối khớp."}
                </p>
              ) : (
                matchedItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-md border border-border bg-surface p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <SpeciesItemSummary item={item} />
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-status-safe">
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
                              disabled={isBusy}
                              onClick={() => setPrimaryImage(item.id, img.id)}
                              className={cn(
                                "mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium disabled:opacity-50",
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
              {dataOnlyItems.length === 0 ? (
                <p className="py-8 text-center text-xs text-foreground-muted">
                  {parseResult
                    ? "Tất cả loài trong file Excel đều đã có ảnh khớp."
                    : "Chưa chọn file Excel dữ liệu loài (.xlsx, .csv)."}
                </p>
              ) : (
                dataOnlyItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-md border border-border bg-surface p-3.5 sm:flex-row sm:items-start"
                  >
                    <div className="min-w-0 flex-1">
                      <SpeciesItemSummary item={item} />
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-status-warning">
                      <ImageOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Chưa có ảnh</span>
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "extra_image" && (
            <>
              {extraImages.length === 0 ? (
                <p className="py-8 text-center text-xs text-foreground-muted">
                  {selectedImages.length === 0
                    ? "Chưa chọn thư mục ảnh từ máy."
                    : parseResult
                      ? "Tất cả ảnh trong thư mục đều đã khớp với dữ liệu loài."
                      : "Hãy chọn file Excel để kiểm tra danh sách ảnh chưa khớp."}
                </p>
              ) : (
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
                        <p className="mt-0.5 truncate font-mono text-[11px] text-foreground-muted">
                          {img.sizeLabel} • stem: {img.normalizedStem}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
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
