"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FolderOpen,
  HelpCircle,
  ImageOff,
  Loader2,
  MapPin,
  Monitor,
  OctagonX,
  Play,
  RotateCcw,
  Search,
  Star,
  X,
} from "lucide-react";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { cn } from "@/src/lib/cn";
import { useIsMobileDevice } from "@/src/lib/device";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import SpeciesImportGuideModal, {
  STRUCTURE_TEMPLATE_URL,
  type SpeciesImportGuideTab,
} from "./components/SpeciesImportGuideModal";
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
  parseSpeciesWorkbookSheets,
  stripImageExtension,
  type ImageFileCandidateInput,
  type ParsedSpreadsheetSheetOption,
} from "./speciesImportHelpers";

const IMAGE_FILE_PATTERN = /\.(jpe?g|jfif|png|webp|avif|bmp|gif)$/i;
const SHORT_EXTENSION_PATTERN = /\.[a-z0-9]{1,5}$/i;

async function isSupportedImageFile(file: File): Promise<boolean> {
  if (IMAGE_FILE_PATTERN.test(file.name)) return true;
  if (file.type.startsWith("image/")) return true;

  const baseName = file.name.split(/[\\/]/).pop() ?? file.name;
  // Chỉ kiểm tra magic bytes cho file ảnh bị mất phần mở rộng (vd: "15. Acropora grandis (Brook, 1892)")
  if (SHORT_EXTENSION_PATTERN.test(baseName) || file.size < 12) {
    return false;
  }

  try {
    const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
    const isGif =
      bytes[0] === 0x47 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x38;
    const isWebp =
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50;
    return isJpeg || isPng || isGif || isWebp;
  } catch {
    return false;
  }
}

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

function matchesSearchTokens(
  parts: Array<string | null | undefined>,
  normalizedQuery: string
): boolean {
  if (!normalizedQuery) return true;
  return parts
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .toLowerCase()
    .includes(normalizedQuery);
}

function EmptySearchState({
  label,
  query,
  onClear,
}: {
  label: string;
  query: string;
  onClear: () => void;
}) {
  return (
    <div className="py-8 text-center text-xs text-foreground-muted">
      <p>
        Không tìm thấy {label} nào phù hợp với từ khóa{" "}
        <span className="font-mono text-foreground">
          {"\""}{query}{"\""}
        </span>
        .
      </p>
      <button
        type="button"
        onClick={onClear}
        className="mt-2 font-medium text-foreground underline underline-offset-4"
      >
        Xóa bộ lọc
      </button>
    </div>
  );
}

function getImportModeLabel(
  mode: SpeciesBatchImportMode,
  hasMatched: boolean
): string {
  if (!hasMatched || mode === "data_only") {
    return "Chỉ thêm dữ liệu từ Excel (không tải ảnh)";
  }
  return "Chỉ thêm các loài đã khớp ảnh";
}

function buildUploadActionMeta(params: {
  mode: SpeciesBatchImportMode;
  totalBatchItems: number;
  matchedCount: number;
  dataOnlyCount: number;
  extraImageCount: number;
  selectedImageCount: number;
  totalMatchedImages: number;
}): { buttonLabel: string; summaryText: string } {
  const {
    mode,
    totalBatchItems,
    matchedCount,
    dataOnlyCount,
    extraImageCount,
    selectedImageCount,
    totalMatchedImages,
  } = params;

  if (totalBatchItems === 0) {
    return {
      buttonLabel: "Cần file Excel để thêm loài",
      summaryText:
        selectedImageCount > 0
          ? `Đã đọc ${selectedImageCount} ảnh. Màn hình này tạo hồ sơ loài từ file Excel (không hỗ trợ chỉ thêm ảnh rời mà không có Excel); hãy chọn file Excel để đối khớp và tải lên.`
          : "Chọn file Excel dữ liệu loài (có thể kèm thư mục ảnh) để xem tùy chọn tải lên.",
    };
  }

  if (matchedCount === 0) {
    return {
      buttonLabel: `Chỉ thêm dữ liệu (${totalBatchItems} loài · 0 ảnh)`,
      summaryText:
        extraImageCount > 0
          ? `Sẽ lưu dữ liệu của ${totalBatchItems} loài từ Excel; chưa có ảnh nào khớp trong ${extraImageCount} ảnh đã chọn.`
          : `Sẽ lưu dữ liệu chữ & tọa độ của ${totalBatchItems} loài từ Excel (không tải ảnh lên Cloudinary).`,
    };
  }

  if (mode === "data_only") {
    return {
      buttonLabel: `Chỉ thêm dữ liệu (${totalBatchItems} loài · 0 ảnh)`,
      summaryText: `Sẽ chỉ lưu dữ liệu chữ & tọa độ của ${totalBatchItems} loài từ Excel; bỏ qua toàn bộ thư mục ảnh (${selectedImageCount} ảnh, không tải lên Cloudinary).`,
    };
  }

  const skippedParts = [
    dataOnlyCount > 0 ? `${dataOnlyCount} loài chưa có ảnh` : null,
    extraImageCount > 0 ? `${extraImageCount} ảnh chưa khớp` : null,
  ].filter(Boolean);

  return {
    buttonLabel: `Chỉ thêm loài khớp ảnh (${matchedCount} loài · ${totalMatchedImages} ảnh)`,
    summaryText: `Sẽ tạo ${matchedCount} loài đã khớp kèm ${totalMatchedImages} ảnh lên Cloudinary${skippedParts.length > 0 ? `; bỏ qua ${skippedParts.join(" và ")}` : ""}.`,
  };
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
        <h3 className="text-sm font-semibold text-foreground">
          <ScientificName
            item={{ genus: item.genus, species: item.species }}
          />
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
  const isMobileDevice = useIsMobileDevice();
  const threatenedLevelsQuery = useQuery({
    queryKey: PUBLIC_SPECIES_QUERY_KEYS.threatenedLevels,
    queryFn: () => fetchPublicThreatenedLevels({ auth: true }),
    enabled: !isMobileDevice,
    staleTime: 0,
    retry: 1,
  });
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlsRef = useRef<string[]>([]);
  const abortControllerRef = useRef<AbortController | null>(null);
  const rollbackOnAbortRef = useRef<boolean>(false);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);

  const [excelFileName, setExcelFileName] = useState<string | null>(null);
  const [excelParsing, setExcelParsing] = useState(false);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [availableSheets, setAvailableSheets] = useState<
    ParsedSpreadsheetSheetOption[]
  >([]);
  const [selectedSheetName, setSelectedSheetName] = useState<string | null>(
    null
  );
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
  const [uploadMode, setUploadMode] =
    useState<SpeciesBatchImportMode>("matched_only");
  const [modalUploadMode, setModalUploadMode] =
    useState<SpeciesBatchImportMode>("matched_only");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(12);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [sheetModalOpen, setSheetModalOpen] = useState(false);
  const [progressModalOpen, setProgressModalOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<SpeciesImportGuideTab | null>(null);
  const [confirmCountdown, setConfirmCountdown] = useState(0);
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

  const isConfirmCountingDown = confirmCountdown > 0;

  useEffect(() => {
    if (!confirmModalOpen || !isConfirmCountingDown) return;
    const timer = window.setInterval(() => {
      setConfirmCountdown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [confirmModalOpen, isConfirmCountingDown]);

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

  const effectiveUploadMode: SpeciesBatchImportMode =
    matchedItems.length === 0 ? "data_only" : uploadMode;

  const modalEffectiveMode: SpeciesBatchImportMode =
    matchedItems.length === 0 ? "data_only" : modalUploadMode;

  const uploadActionMeta = useMemo(
    () =>
      buildUploadActionMeta({
        mode: effectiveUploadMode,
        totalBatchItems,
        matchedCount: matchedItems.length,
        dataOnlyCount: dataOnlyItems.length,
        extraImageCount: extraImages.length,
        selectedImageCount: selectedImages.length,
        totalMatchedImages,
      }),
    [
      dataOnlyItems.length,
      effectiveUploadMode,
      extraImages.length,
      matchedItems.length,
      selectedImages.length,
      totalBatchItems,
      totalMatchedImages,
    ]
  );

  const modalActionMeta = useMemo(
    () =>
      buildUploadActionMeta({
        mode: modalEffectiveMode,
        totalBatchItems,
        matchedCount: matchedItems.length,
        dataOnlyCount: dataOnlyItems.length,
        extraImageCount: extraImages.length,
        selectedImageCount: selectedImages.length,
        totalMatchedImages,
      }),
    [
      dataOnlyItems.length,
      extraImages.length,
      matchedItems.length,
      modalEffectiveMode,
      selectedImages.length,
      totalBatchItems,
      totalMatchedImages,
    ]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const normalizedQuery = debouncedSearchQuery.trim().toLowerCase();

  const filteredMatchedItems = useMemo(() => {
    if (!normalizedQuery) return matchedItems;
    return matchedItems.filter((item) =>
      matchesSearchTokens(
        [
          item.species,
          item.genus,
          item.family,
          item.group,
          item.threatened_symbol,
          formatRowRangeLabel(item.sourceRows),
          ...item.common_names,
          ...item.images.map((img) => img.fileName),
        ],
        normalizedQuery
      )
    );
  }, [matchedItems, normalizedQuery]);

  const filteredDataOnlyItems = useMemo(() => {
    if (!normalizedQuery) return dataOnlyItems;
    return dataOnlyItems.filter((item) =>
      matchesSearchTokens(
        [
          item.species,
          item.genus,
          item.family,
          item.group,
          item.threatened_symbol,
          formatRowRangeLabel(item.sourceRows),
          ...item.common_names,
        ],
        normalizedQuery
      )
    );
  }, [dataOnlyItems, normalizedQuery]);

  const filteredExtraImages = useMemo(() => {
    if (!normalizedQuery) return extraImages;
    return extraImages.filter((img) =>
      matchesSearchTokens(
        [
          img.fileName,
          img.normalizedStem,
          stripImageExtension(img.fileName),
          img.file?.webkitRelativePath,
        ],
        normalizedQuery
      )
    );
  }, [extraImages, normalizedQuery]);

  const activeRawCount =
    activeTab === "matched"
      ? matchedItems.length
      : activeTab === "data_only"
        ? dataOnlyItems.length
        : extraImages.length;

  const activeFilteredCount =
    activeTab === "matched"
      ? filteredMatchedItems.length
      : activeTab === "data_only"
        ? filteredDataOnlyItems.length
        : filteredExtraImages.length;

  const totalPages = Math.max(1, Math.ceil(activeFilteredCount / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * pageSize;

  const paginatedMatchedItems = filteredMatchedItems.slice(
    pageStart,
    pageStart + pageSize
  );
  const paginatedDataOnlyItems = filteredDataOnlyItems.slice(
    pageStart,
    pageStart + pageSize
  );
  const paginatedExtraImages = filteredExtraImages.slice(
    pageStart,
    pageStart + pageSize
  );

  const activeItemLabel =
    activeTab === "matched"
      ? "loài khớp ảnh"
      : activeTab === "data_only"
        ? "loài chỉ có dữ liệu"
        : "ảnh chưa khớp";

  function scrollResultsToTop() {
    resultsScrollRef.current?.scrollTo({ top: 0 });
  }

  function handleTabChange(nextTab: SpeciesImportMatchGroup) {
    setActiveTab(nextTab);
    setCurrentPage(1);
    scrollResultsToTop();
  }

  function handlePageChange(nextPage: number) {
    setCurrentPage(nextPage);
    scrollResultsToTop();
  }

  function clearSearchFilter() {
    setSearchQuery("");
    setCurrentPage(1);
    scrollResultsToTop();
  }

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
      const msg = formatAdminErrorMessage(err, {
        fallback: "Không thể hoàn tất thu hồi dữ liệu. Vui lòng thử lại.",
      });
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
      const errMsg = formatAdminErrorMessage(err, {
        fallback: "Không thể chạy tiến trình tải lên. Vui lòng thử lại.",
      });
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

  function applyParsedSheetSelection(
    sheetOption: ParsedSpreadsheetSheetOption | null
  ) {
    setSelectedSheetName(sheetOption?.name ?? null);
    setPrimaryImageBySpecies({});
    setSearchQuery("");
    setCurrentPage(1);
    scrollResultsToTop();
    setImportState("idle");
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress(null);

    if (!sheetOption || !sheetOption.parseResult) {
      setParseResult(null);
      setExcelError(
        sheetOption?.errorMessage ??
          "Không tìm thấy dữ liệu loài hợp lệ trong sheet đã chọn."
      );
      return;
    }

    const parsed = sheetOption.parseResult;
    setExcelError(null);
    setParseResult(parsed);

    const previewMatch = matchSpeciesWithImages(parsed.items, selectedImages);
    if (previewMatch.matchedItems.length > 0) {
      setActiveTab("matched");
    } else if (previewMatch.dataOnlyItems.length > 0) {
      setActiveTab("data_only");
    } else if (previewMatch.extraImages.length > 0) {
      setActiveTab("extra_image");
    }
  }

  function handleSelectSheet(sheetName: string) {
    const matchedSheet = availableSheets.find((s) => s.name === sheetName);
    if (!matchedSheet) return;
    applyParsedSheetSelection(matchedSheet);
  }

  async function handleSelectExcel(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (isMobileDevice) {
      toast.error("Tính năng thêm nhiều loài tạm thời chỉ hỗ trợ trên máy tính.");
      return;
    }
    if (!file) return;

    setExcelParsing(true);
    setExcelError(null);
    setSheetModalOpen(false);
    setAvailableSheets([]);
    setSelectedSheetName(null);
    setExcelFileName(`${file.name} (${formatFileSizeLabel(file.size)})`);
    setImportState("idle");
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress(null);

    try {
      const validCodes = threatenedLevelsQuery.data?.map((item) => item.code);
      const workbook = await parseSpeciesWorkbookSheets(file, validCodes);
      const sheetOptions = workbook.isMultiSheetCapable ? workbook.sheets : [];
      setAvailableSheets(sheetOptions);

      const defaultOption =
        workbook.sheets.find((s) => s.name === workbook.defaultSheetName) ??
        workbook.sheets[0] ??
        null;
      applyParsedSheetSelection(defaultOption);

      if (sheetOptions.length > 1) {
        setSheetModalOpen(true);
      }
    } catch (err) {
      const message = formatAdminErrorMessage(err, {
        fallback: "Không thể đọc file Excel. Vui lòng kiểm tra lại định dạng bảng.",
      });
      setAvailableSheets([]);
      setSelectedSheetName(null);
      setParseResult(null);
      setExcelError(message);
    } finally {
      setExcelParsing(false);
    }
  }

  async function handleSelectFolder(e: React.ChangeEvent<HTMLInputElement>) {
    const rawFiles = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (isMobileDevice) {
      toast.error("Tính năng thêm nhiều loài tạm thời chỉ hỗ trợ trên máy tính.");
      return;
    }
    if (rawFiles.length === 0) return;

    const checks = await Promise.all(rawFiles.map((f) => isSupportedImageFile(f)));
    const pickedFiles = rawFiles.filter((_, idx) => checks[idx]);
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
    setSearchQuery("");
    setCurrentPage(1);
    scrollResultsToTop();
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
    setConfirmModalOpen(false);
    setSheetModalOpen(false);
    setProgressModalOpen(false);
    setConfirmCountdown(0);
    setExcelFileName(null);
    setExcelError(null);
    setAvailableSheets([]);
    setSelectedSheetName(null);
    setParseResult(null);
    setFolderSummary(null);
    setSelectedImages([]);
    setPrimaryImageBySpecies({});
    setActiveTab("matched");
    setUploadMode("matched_only");
    setModalUploadMode("matched_only");
    setSearchQuery("");
    setCurrentPage(1);
    scrollResultsToTop();
    setImportState("idle");
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress(null);
    setImportModeLabel("");
  }

  function startImportProcess(mode: SpeciesBatchImportMode) {
    setConfirmModalOpen(false);
    setConfirmCountdown(0);
    if (isMobileDevice) {
      toast.error("Tính năng thêm nhiều loài tạm thời chỉ hỗ trợ trên máy tính.");
      return;
    }
    const targetItems =
      mode === "matched_only" ? matchedItems : [...matchedItems, ...dataOnlyItems];
    if (targetItems.length === 0 || importMutation.isPending) return;

    const targetImagesCount =
      mode === "data_only"
        ? 0
        : targetItems.reduce((sum, item) => sum + item.images.length, 0);

    rollbackOnAbortRef.current = false;
    setImportModeLabel(getImportModeLabel(mode, matchedItems.length > 0));
    setImportState("running");
    setProgressModalOpen(true);
    setImportOutcome(null);
    setStatusMessage(null);
    setProgress({
      phase:
        mode !== "data_only" && targetImagesCount > 0
          ? "signing"
          : "saving_batch",
      currentChunk: 1,
      totalChunks: Math.max(
        1,
        Math.ceil(targetItems.length / SPECIES_IMPORT_BATCH_SIZE)
      ),
      processedSpecies: 0,
      totalSpecies: targetItems.length,
      uploadedImages: 0,
      totalImages: targetImagesCount,
    });

    importMutation.mutate({
      items: targetItems,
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
    setModalUploadMode(effectiveUploadMode);
    setConfirmCountdown(5);
    setConfirmModalOpen(true);
  }

  function handleConfirmStartImport() {
    if (
      confirmCountdown > 0 ||
      importMutation.isPending ||
      rollbackMutation.isPending
    ) {
      return;
    }
    setUploadMode(modalEffectiveMode);
    startImportProcess(modalEffectiveMode);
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
  const activeThreatenedLevels =
    threatenedLevelsQuery.data && threatenedLevelsQuery.data.length > 0
      ? threatenedLevelsQuery.data
      : THREATENED_SPECIES_LEVELS;

  useEffect(() => {
    if (!isBusy) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isBusy]);

  if (isMobileDevice && importState !== "running") {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          title="Thêm nhiều loài"
          description="Đối khớp bảng Excel và thư mục ảnh theo tên khoa học trước khi tải lên."
          actions={
            <Link
              href="/admin/species"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Danh sách loài</span>
            </Link>
          }
        />

        <div className="mx-auto max-w-xl rounded-xl border border-border bg-background p-6 text-center shadow-2xs sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-surface text-foreground">
            <Monitor className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-foreground">
            Chỉ hỗ trợ trên máy tính
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
            Tính năng tải lên hàng loạt bằng file Excel và thư mục ảnh cần chọn cả
            thư mục từ hệ thống tệp, tiêu tốn nhiều RAM trình duyệt và dễ bị ngắt
            kết nối giữa chừng trên điện thoại. Trước mắt hệ thống tạm khóa chức
            năng này trên thiết bị di động.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-foreground-muted">
            Trên điện thoại, bạn vẫn có thể vào mục{" "}
            <strong className="text-foreground">Sinh vật biển</strong> để thêm
            hoặc chỉnh sửa từng loài bình thường.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Link
              href="/admin/species"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
            >
              <span>Mở danh sách loài</span>
            </Link>
            <Link
              href="/admin"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <span>Về bảng điều khiển</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Thêm nhiều loài"
        description="Đối khớp bảng Excel và thư mục ảnh theo tên khoa học trước khi tải lên."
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
        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground">
                {excelParsing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-foreground">
                  1. File dữ liệu loài
                </h2>
                <p className="text-[11px] text-foreground-muted">
                  Định dạng .xlsx hoặc .csv
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <a
                href={STRUCTURE_TEMPLATE_URL}
                download="Structure.xlsx"
                title="Tải file Excel cấu trúc mẫu"
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:border-foreground hover:bg-surface-muted"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>File mẫu</span>
              </a>
              <button
                type="button"
                onClick={() => setGuideTab("excel")}
                aria-label="Xem hướng dẫn chuẩn bị file Excel và tải file mẫu"
                title="Hướng dẫn cấu trúc Excel"
                className="inline-flex h-8 items-center gap-1 rounded-md bg-brand-sky px-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-brand-sky-dark"
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Hướng dẫn</span>
              </button>
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-4">
            <p className="text-xs leading-relaxed text-foreground-muted">
              Hỗ trợ file nhiều sheet; tự động gộp các dòng cùng Tên khoa học. Ô chưa có dữ liệu hãy để trống.
            </p>

            <div className="space-y-2.5">
              <label className="group block cursor-pointer rounded-lg border border-dashed border-border-strong bg-surface/60 p-3 transition-colors hover:border-brand-sky hover:bg-brand-sky-soft/25">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate font-mono text-foreground-secondary">
                    {excelFileName ?? "Chọn hoặc thả file dữ liệu (.xlsx, .csv)"}
                  </span>
                  <span className="shrink-0 rounded border border-border bg-background px-2.5 py-1 font-medium text-foreground transition-colors group-hover:border-brand-sky group-hover:text-brand-sky-dark">
                    {excelParsing
                      ? "Đang đọc..."
                      : excelFileName
                        ? "Đổi file"
                        : "Chọn file"}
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

              {availableSheets.length > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                  <span className="shrink-0 font-medium text-foreground-muted">
                    Sheet ({availableSheets.length}):
                  </span>
                  <select
                    aria-label="Chọn sheet dữ liệu Excel"
                    disabled={isBusy || excelParsing}
                    value={selectedSheetName ?? ""}
                    onChange={(e) => handleSelectSheet(e.target.value)}
                    className="min-w-0 flex-1 rounded border border-border bg-background px-2 py-1 text-xs font-medium text-foreground focus:border-foreground focus:outline-none disabled:opacity-50"
                  >
                    {availableSheets.map((sheetInfo) => (
                      <option key={sheetInfo.name} value={sheetInfo.name}>
                        {sheetInfo.parseResult
                          ? `${sheetInfo.name} (${sheetInfo.parseResult.items.length} loài)`
                          : `${sheetInfo.name} (chưa đúng cấu trúc bảng loài)`}
                      </option>
                    ))}
                  </select>
                  {availableSheets.length > 1 && (
                    <button
                      type="button"
                      disabled={isBusy || excelParsing}
                      onClick={() => setSheetModalOpen(true)}
                      className="shrink-0 rounded border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:border-foreground hover:bg-surface-muted disabled:opacity-50"
                    >
                      Chọn sheet
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground">
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold text-foreground">
                  2. Thư mục ảnh loài
                </h2>
                <p className="text-[11px] text-foreground-muted">
                  Tùy chọn · Tự khớp theo tên file hoặc thư mục
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setGuideTab("images")}
              aria-label="Xem hướng dẫn đặt tên thư mục và ảnh loài"
              title="Hướng dẫn thư mục ảnh"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-brand-sky px-2.5 text-xs font-semibold text-white shadow-2xs transition-colors hover:bg-brand-sky-dark"
            >
              <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Hướng dẫn</span>
            </button>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-4">
            <p className="text-xs leading-relaxed text-foreground-muted">
              Tên file ảnh hoặc thư mục chứa ảnh chỉ cần có cụm Tên khoa học; ảnh khớp đầu tiên được chọn làm ảnh chính.
            </p>

            <div className="space-y-2.5">
              <label className="group block cursor-pointer rounded-lg border border-dashed border-border-strong bg-surface/60 p-3 transition-colors hover:border-brand-sky hover:bg-brand-sky-soft/25">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate font-mono text-foreground-secondary">
                    {folderSummary ?? "Chọn thư mục chứa ảnh loài từ máy"}
                  </span>
                  <span className="shrink-0 rounded border border-border bg-background px-2.5 py-1 font-medium text-foreground transition-colors group-hover:border-brand-sky group-hover:text-brand-sky-dark">
                    {folderSummary ? "Đổi thư mục" : "Chọn thư mục"}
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

              {selectedImages.length > 0 && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-xs text-foreground-muted">
                  <span>Trạng thái đối khớp:</span>
                  <span className="font-mono font-medium text-foreground">
                    {parseResult
                      ? `${totalMatchedImages} ảnh khớp • ${extraImages.length} ảnh dư`
                      : `${selectedImages.length} ảnh sẵn sàng đối khớp`}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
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

      {importState !== "idle" && !progressModalOpen && (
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
        <div className="border-b border-border bg-surface px-4 py-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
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
                  onClick={() => handleTabChange(tab.key)}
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

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {totalBatchItems > 0 && matchedItems.length > 0 && (
                <select
                  aria-label="Chọn kiểu tải lên hàng loạt"
                  disabled={isBusy}
                  value={effectiveUploadMode}
                  onChange={(e) =>
                    setUploadMode(e.target.value as SpeciesBatchImportMode)
                  }
                  className="h-9 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground focus:border-foreground focus:outline-none disabled:opacity-50"
                >
                  <option value="matched_only">
                    Chỉ thêm loài đã khớp ảnh ({matchedItems.length} loài · {totalMatchedImages} ảnh)
                  </option>
                  <option value="data_only">
                    Chỉ thêm dữ liệu, không tải ảnh ({totalBatchItems} loài · 0 ảnh)
                  </option>
                </select>
              )}

              <button
                type="button"
                disabled={totalBatchItems === 0 || isBusy}
                onClick={handleTriggerImport}
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-45"
              >
                {importMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {importMutation.isPending
                    ? "Đang tải lên..."
                    : uploadActionMeta.buttonLabel}
                </span>
              </button>
            </div>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-foreground-muted">
            {uploadActionMeta.summaryText}
          </p>

          {(activeRawCount > 0 || searchQuery.length > 0) && (
            <div className="mt-3 flex flex-col gap-2 border-t border-border/60 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-foreground-subtle"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                    scrollResultsToTop();
                  }}
                  placeholder="Tìm nhanh tên loài, tên ảnh, dòng..."
                  className="h-8 w-full rounded-md border border-border bg-background pr-7 pl-8 text-xs text-foreground placeholder:text-foreground-subtle focus:border-foreground focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Xóa từ khóa tìm kiếm"
                    onClick={clearSearchFilter}
                    className="absolute top-1/2 right-2 -translate-y-1/2 text-foreground-subtle hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <label className="flex items-center gap-2 text-xs text-foreground-muted">
                <span>Hiển thị</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                    scrollResultsToTop();
                  }}
                  className="h-8 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground focus:border-foreground focus:outline-none"
                >
                  {[12, 24, 48].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
                <span>/ trang</span>
              </label>
            </div>
          )}
        </div>

        <div
          ref={resultsScrollRef}
          className="max-h-[min(65vh,620px)] overflow-y-auto p-4"
        >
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
              ) : filteredMatchedItems.length === 0 ? (
                <EmptySearchState
                  label="loài khớp ảnh"
                  query={searchQuery}
                  onClear={clearSearchFilter}
                />
              ) : (
                paginatedMatchedItems.map((item) => (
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
                              loading="lazy"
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
              ) : filteredDataOnlyItems.length === 0 ? (
                <EmptySearchState
                  label="loài chỉ có dữ liệu"
                  query={searchQuery}
                  onClear={clearSearchFilter}
                />
              ) : (
                paginatedDataOnlyItems.map((item) => (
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
              ) : filteredExtraImages.length === 0 ? (
                <EmptySearchState
                  label="ảnh chưa khớp"
                  query={searchQuery}
                  onClear={clearSearchFilter}
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {paginatedExtraImages.map((img) => (
                    <div
                      key={img.id}
                      className="overflow-hidden rounded-md border border-border bg-surface"
                    >
                      <div className="aspect-[16/10] bg-surface-muted">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.previewUrl}
                          alt={img.fileName}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="p-3">
                        <p className="truncate font-mono text-xs font-medium text-foreground">
                          {stripImageExtension(img.fileName)}
                        </p>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-foreground-muted">
                          {img.fileName} • {img.sizeLabel}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <AdminPagination
          page={safePage}
          pageSize={pageSize}
          total={activeFilteredCount}
          itemLabel={activeItemLabel}
          onPageChange={handlePageChange}
        />
      </section>

      <AdminModal
        open={confirmModalOpen}
        onClose={() => {
          setConfirmModalOpen(false);
          setConfirmCountdown(0);
        }}
        title="Xác nhận trước khi thêm nhiều loài"
        description="Hệ thống chỉ bắt đầu tải lên khi bạn kiểm tra đúng kiểu thêm và bấm xác nhận."
        maxWidthClassName="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setConfirmModalOpen(false);
                setConfirmCountdown(0);
              }}
              className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
            >
              Hủy, quay lại kiểm tra
            </button>
            <button
              type="button"
              disabled={confirmCountdown > 0 || isBusy}
              onClick={handleConfirmStartImport}
              className="inline-flex h-9 items-center justify-center rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-45"
            >
              {confirmCountdown > 0
                ? `Vui lòng kiểm tra (${confirmCountdown}s)`
                : modalEffectiveMode === "matched_only"
                  ? `Xác nhận thêm ${matchedItems.length} loài khớp ảnh`
                  : `Xác nhận chỉ thêm dữ liệu (${totalBatchItems} loài)`}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-md border border-status-warning/40 bg-status-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-status-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">
                Chú ý: Màn hình này có nhiều kiểu thêm hàng loạt khác nhau!
              </p>
              <p>
                Hãy chọn đúng chế độ bạn muốn bên dưới trước khi bấm xác nhận (màn hình này chỉ tạo loài từ Excel, chưa hỗ trợ chỉ thêm ảnh rời không có Excel).
                {extraImages.length > 0
                  ? ` Hiện có ${extraImages.length} ảnh chưa khớp sẽ không được tải lên.`
                  : ""}
              </p>
            </div>
          </div>

          <div role="radiogroup" aria-label="Chọn kiểu thêm hàng loạt" className="space-y-2.5">
            <button
              type="button"
              role="radio"
              aria-checked={modalEffectiveMode === "matched_only"}
              disabled={matchedItems.length === 0}
              onClick={() => setModalUploadMode("matched_only")}
              className={cn(
                "flex w-full items-start gap-3 rounded-md border p-3.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55",
                modalEffectiveMode === "matched_only"
                  ? "border-foreground bg-surface ring-1 ring-foreground"
                  : "border-border bg-background hover:border-border-strong hover:bg-surface"
              )}
            >
              <span
                className={cn(
                  "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                  modalEffectiveMode === "matched_only"
                    ? "border-foreground bg-foreground"
                    : "border-border-strong bg-background"
                )}
              >
                {modalEffectiveMode === "matched_only" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-background" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Chỉ thêm các loài đã khớp ảnh
                  </span>
                  <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground-secondary">
                    {matchedItems.length} loài · {totalMatchedImages} ảnh
                  </span>
                  {modalEffectiveMode === "matched_only" && (
                    <span className="rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">
                      Đang chọn
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                  {matchedItems.length === 0
                    ? "Chưa khả dụng vì hiện chưa có loài nào khớp với ảnh trong thư mục."
                    : `Chỉ tạo ${matchedItems.length} loài đã khớp kèm ${totalMatchedImages} ảnh lên Cloudinary${
                        dataOnlyItems.length > 0
                          ? `; bỏ qua ${dataOnlyItems.length} loài chưa có ảnh`
                          : ""
                      }${
                        extraImages.length > 0
                          ? ` và bỏ qua ${extraImages.length} ảnh chưa khớp`
                          : ""
                      }.`}
                </p>
              </div>
            </button>

            <button
              type="button"
              role="radio"
              aria-checked={modalEffectiveMode === "data_only"}
              onClick={() => setModalUploadMode("data_only")}
              className={cn(
                "flex w-full items-start gap-3 rounded-md border p-3.5 text-left transition-colors",
                modalEffectiveMode === "data_only"
                  ? "border-foreground bg-surface ring-1 ring-foreground"
                  : "border-border bg-background hover:border-border-strong hover:bg-surface"
              )}
            >
              <span
                className={cn(
                  "mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border",
                  modalEffectiveMode === "data_only"
                    ? "border-foreground bg-foreground"
                    : "border-border-strong bg-background"
                )}
              >
                {modalEffectiveMode === "data_only" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-background" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    Chỉ thêm dữ liệu từ Excel (không tải ảnh)
                  </span>
                  <span className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground-secondary">
                    {totalBatchItems} loài · 0 ảnh
                  </span>
                  {modalEffectiveMode === "data_only" && (
                    <span className="rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">
                      Đang chọn
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                  Lưu dữ liệu chữ & tọa độ của toàn bộ {totalBatchItems} loài trong Excel; bỏ qua thư mục ảnh ({selectedImages.length} ảnh, không tải ảnh lên Cloudinary).
                </p>
              </div>
            </button>
          </div>

          <div className="rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-foreground-secondary">
            <span className="font-semibold text-foreground">Tóm tắt sắp chạy: </span>
            {modalActionMeta.summaryText}
          </div>
        </div>
      </AdminModal>

      <AdminModal
        open={sheetModalOpen}
        onClose={() => setSheetModalOpen(false)}
        title={`File Excel có ${availableSheets.length} sheet dữ liệu`}
        description="Vui lòng kiểm tra và chọn đúng sheet bạn muốn dùng để đối khớp với thư mục ảnh."
        maxWidthClassName="max-w-lg"
        footer={
          <button
            type="button"
            onClick={() => setSheetModalOpen(false)}
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
          >
            {selectedSheetName
              ? `Dùng sheet "${selectedSheetName}"`
              : "Đóng"}
          </button>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-md border border-status-warning/40 bg-status-warning-soft px-3.5 py-2.5 text-xs leading-relaxed text-status-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Chú ý: File Excel này có nhiều sheet ({availableSheets.length} sheet). Bấm chọn sheet bên dưới nếu dữ liệu bạn cần nằm ở sheet khác; bạn cũng có thể đổi lại bất kỳ lúc nào ngay dưới ô chọn file Excel.
            </span>
          </div>

          <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {availableSheets.map((sheetInfo, index) => {
              const isSelected = sheetInfo.name === selectedSheetName;
              const parsed = sheetInfo.parseResult;
              const isValid = Boolean(parsed);

              return (
                <button
                  key={`${sheetInfo.name}-${index}`}
                  type="button"
                  disabled={!isValid}
                  aria-pressed={isSelected}
                  onClick={() => {
                    handleSelectSheet(sheetInfo.name);
                    setSheetModalOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-start justify-between gap-3 rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-55",
                    isSelected
                      ? "border-foreground bg-surface ring-1 ring-foreground"
                      : "border-border bg-background hover:border-border-strong hover:bg-surface"
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] text-foreground-subtle">
                        #{index + 1}
                      </span>
                      <span className="truncate text-sm font-semibold text-foreground">
                        {sheetInfo.name}
                      </span>
                      {isSelected && (
                        <span className="rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold text-background">
                          Đang chọn
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                      {parsed
                        ? `${parsed.items.length} loài • ${parsed.totalDataRows} dòng dữ liệu${
                            parsed.warnings.length > 0
                              ? ` • ${parsed.warnings.length} lưu ý`
                              : ""
                          }`
                        : (sheetInfo.errorMessage ??
                          "Sheet này chưa đúng cấu trúc bảng loài.")}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </AdminModal>

      <AdminModal
        open={progressModalOpen}
        onClose={() => {
          if (!isBusy) setProgressModalOpen(false);
        }}
        dismissible={!isBusy}
        backdropClassName="bg-black/60 backdrop-blur-[2px]"
        zIndexClassName="z-[70]"
        title={
          rollbackMutation.isPending
            ? "Đang hủy & thu hồi toàn bộ"
            : importState === "running"
              ? "Đang tải lên loài hàng loạt"
              : importState === "done"
                ? "Hoàn tất tải lên hàng loạt"
                : importState === "stopped"
                  ? "Đã dừng quá trình tải lên"
                  : importState === "rolled_back"
                    ? "Đã hủy & thu hồi toàn bộ"
                    : "Quá trình tải lên gặp gián đoạn"
        }
        description={
          isBusy
            ? "Vui lòng không đóng hoặc tải lại trang trong lúc đang xử lý. Các thao tác khác đã được tạm khóa."
            : importModeLabel || undefined
        }
        maxWidthClassName="max-w-lg"
        footer={
          <>
            {importState === "running" && (
              <button
                type="button"
                disabled={rollbackMutation.isPending}
                onClick={handleStopOnly}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-50"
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
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 text-xs font-medium text-status-danger hover:bg-brand-coral hover:text-white disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {rollbackMutation.isPending
                    ? "Đang thu hồi..."
                    : "Hủy & Thu hồi toàn bộ"}
                </span>
              </button>
            )}

            {!isBusy && (
              <>
                {importState === "done" && (
                  <Link
                    href="/admin/species"
                    className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    Xem danh sách loài
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setProgressModalOpen(false)}
                  className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
                >
                  Đóng
                </button>
              </>
            )}
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex items-start gap-2.5">
            {isBusy ? (
              <Loader2
                className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-foreground"
                aria-hidden="true"
              />
            ) : importState === "done" ? (
              <CheckCircle2
                className="mt-0.5 h-4 w-4 shrink-0 text-status-safe"
                aria-hidden="true"
              />
            ) : importState === "stopped" ? (
              <OctagonX
                className="mt-0.5 h-4 w-4 shrink-0 text-status-warning"
                aria-hidden="true"
              />
            ) : (
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-status-danger"
                aria-hidden="true"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <p className="text-sm font-semibold text-foreground">
                {importState === "running"
                  ? getPhaseLabel(progress)
                  : (statusMessage ?? "")}
              </p>
              {progress && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-foreground-muted">
                  <span>Tiến độ: {batchProgressPercent}%</span>
                  <span>
                    Loài: {progress.processedSpecies}/{progress.totalSpecies}
                  </span>
                  {progress.totalImages > 0 && (
                    <span>
                      Ảnh: {progress.uploadedImages}/{progress.totalImages}
                    </span>
                  )}
                  <span>
                    Cụm: {progress.currentChunk}/{progress.totalChunks}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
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

          {isBusy && (
            <p className="rounded-md border border-border bg-surface px-3 py-2 text-xs leading-relaxed text-foreground-muted">
              Bạn có thể bấm <strong className="text-foreground">Dừng lại</strong> để ngắt các cụm chưa gửi (giữ lại các loài đã lưu từ cụm trước và dọn ảnh chưa lưu trên Cloudinary), hoặc <strong className="text-foreground">Hủy & Thu hồi toàn bộ</strong> để xóa sạch toàn bộ đợt tải lên này.
            </p>
          )}
        </div>
      </AdminModal>

      <SpeciesImportGuideModal
        activeTab={guideTab}
        onTabChange={setGuideTab}
        onClose={() => setGuideTab(null)}
        threatenedLevels={activeThreatenedLevels}
      />
    </div>
  );
}
