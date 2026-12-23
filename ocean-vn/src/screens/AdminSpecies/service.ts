import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  apiPut,
  buildQueryString,
  purgePublicCache,
} from "@/src/lib/apiClient";
import { formatAdminErrorMessage } from "@/src/lib/errorMessages";
import {
  cleanupReplacedOrDeletedCloudinaryAssets,
  type CloudinaryCleanupResponse,
  type CloudinaryDeleteFailure,
  type CloudinaryFolderScope,
  type CloudinarySignatureResponse,
  type CloudinaryUploadedAsset,
  deleteCloudinaryAssets,
  requestCloudinarySignature,
  saveWithCloudinaryMediaList,
  uploadImageDirectlyToCloudinary,
} from "@/src/lib/cloudinary";
import { fetchRawThreatenedLevels } from "@/src/screens/Species/service";
import type {
  Species,
  SpeciesImportPreviewItem,
  SpeciesListItem,
  SpeciesThreatenedFilter,
  ThreatenedLevelRecord,
} from "@/src/types";

export {
  deleteCloudinaryAssets,
  requestCloudinarySignature,
  uploadImageDirectlyToCloudinary,
  type CloudinaryCleanupResponse,
  type CloudinaryDeleteFailure,
  type CloudinaryFolderScope,
  type CloudinarySignatureResponse,
  type CloudinaryUploadedAsset,
};

export interface SpeciesBulkThumbnailPayload {
  thumbnail: string;
  description?: string | null;
  is_primary: boolean;
  cloudinary_public_id?: string | null;
}

export interface SpeciesBulkCreateItemPayload {
  species: string;
  group: string | null;
  phylum: string | null;
  class: string | null;
  order: string | null;
  family: string | null;
  genus: string | null;
  threatened_symbol: string | null;
  impact: string | null;
  description: string | null;
  characteristic: string | null;
  habitat: string | null;
  vietnam_distribution: string | null;
  global_distribution: string | null;
  common_names: Array<{ name: string }>;
  coordinates: Array<{ latitude: number; longitude: number }>;
  references: Array<{ path: string }>;
  thumbnails: SpeciesBulkThumbnailPayload[];
}

export interface SpeciesBulkCreateResponse {
  message: string;
  count: number;
  items: Array<{ id: string; species: string }>;
}

export interface SpeciesBulkDeleteResponse {
  message: string;
  count: number;
  deleted_ids: string[];
  deleted_cloudinary_public_ids: string[];
}

export type SpeciesBatchImportMode = "matched_only" | "data_only";

export interface SpeciesBatchProgress {
  phase: "signing" | "uploading_images" | "saving_batch" | "cleaning_up";
  currentChunk: number;
  totalChunks: number;
  processedSpecies: number;
  totalSpecies: number;
  uploadedImages: number;
  totalImages: number;
}

export interface SpeciesBatchImportResult {
  createdSpeciesIds: string[];
  committedPublicIds: string[];
  cleanedUnsavedPublicIds: string[];
  failedCleanupIds: CloudinaryDeleteFailure[];
  aborted: boolean;
  errorMessage: string | null;
}

export const SPECIES_IMPORT_BATCH_SIZE = 30;
const CLOUDINARY_UPLOAD_CONCURRENCY = 4;
const CLOUDINARY_SIGNATURE_TTL_MS = 45 * 60 * 1000;
const CLOUDINARY_DELETE_CHUNK_SIZE = 100;

export function bulkCreateSpecies(
  items: SpeciesBulkCreateItemPayload[],
  signal?: AbortSignal
): Promise<SpeciesBulkCreateResponse> {
  return apiPost<SpeciesBulkCreateResponse>(
    "/admin/species/bulk",
    { items },
    { signal }
  );
}

export async function bulkDeleteSpecies(
  ids: string[]
): Promise<SpeciesBulkDeleteResponse> {
  const deduped = Array.from(
    new Set(ids.map((id) => id.trim()).filter(Boolean))
  );
  if (deduped.length === 0) {
    return {
      message: "No species to delete",
      count: 0,
      deleted_ids: [],
      deleted_cloudinary_public_ids: [],
    };
  }

  const deletedIds: string[] = [];
  const deletedCloudinaryIds: string[] = [];

  for (let i = 0; i < deduped.length; i += CLOUDINARY_DELETE_CHUNK_SIZE) {
    const chunk = deduped.slice(i, i + CLOUDINARY_DELETE_CHUNK_SIZE);
    const res = await apiDelete<SpeciesBulkDeleteResponse>(
      "/admin/species/bulk",
      { ids: chunk }
    );
    deletedIds.push(...res.deleted_ids);
    deletedCloudinaryIds.push(...res.deleted_cloudinary_public_ids);
  }

  if (deletedIds.length > 0) {
    await purgePublicCache(["species"]);
  }

  return {
    message: `Deleted ${deletedIds.length} species`,
    count: deletedIds.length,
    deleted_ids: deletedIds,
    deleted_cloudinary_public_ids: deletedCloudinaryIds,
  };
}

export function buildSpeciesBulkPayload(
  item: SpeciesImportPreviewItem,
  thumbnails: SpeciesBulkThumbnailPayload[]
): SpeciesBulkCreateItemPayload {
  return {
    species: item.species,
    group: item.group,
    phylum: item.phylum,
    class: item.class,
    order: item.order,
    family: item.family,
    genus: item.genus,
    threatened_symbol: item.threatened_symbol,
    impact: item.impact,
    description: item.description,
    characteristic: item.characteristic,
    habitat: item.habitat,
    vietnam_distribution: item.vietnam_distribution,
    global_distribution: item.global_distribution,
    common_names: item.common_names.map((name) => ({ name })),
    coordinates: item.coordinates.map((coord) => ({
      latitude: coord.latitude,
      longitude: coord.longitude,
    })),
    references: item.references.map((path) => ({ path })),
    thumbnails,
  };
}

async function runWithConcurrency<T>(
  tasks: Array<() => Promise<T>>,
  concurrency: number,
  signal?: AbortSignal
): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let cursor = 0;

  async function worker() {
    while (cursor < tasks.length) {
      if (signal?.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }
      const currentIndex = cursor++;
      results[currentIndex] = await tasks[currentIndex]();
    }
  }

  const workerCount = Math.min(concurrency, tasks.length);
  const settled = await Promise.allSettled(
    Array.from({ length: workerCount }, () => worker())
  );
  const firstRejection = settled.find(
    (entry): entry is PromiseRejectedResult => entry.status === "rejected"
  );
  if (firstRejection) {
    throw firstRejection.reason;
  }
  return results;
}

function isAbortError(err: unknown): boolean {
  return (
    err instanceof DOMException && err.name === "AbortError"
  ) || (err instanceof Error && err.name === "AbortError");
}

function extractReadableError(err: unknown): string {
  return formatAdminErrorMessage(err, {
    fallback: "Có lỗi xảy ra trong quá trình tải lên. Vui lòng thử lại.",
  });
}

/**
 * Chạy quy trình import hàng loạt theo từng cụm 30 loài:
 * 1. Xin chữ ký Cloudinary (nếu có ảnh & chế độ import có kèm ảnh).
 * 2. Upload ảnh cụm đó trực tiếp lên Cloudinary, lưu vết từng public_id đã lên.
 * 3. Merge URL/public_id vào metadata và gửi cụm lên `POST /admin/species/bulk`.
 * 4. Nếu bị hủy hoặc lỗi, tự động gọi backend xóa toàn bộ ảnh chưa lưu DB khỏi Cloudinary.
 */
export async function runSpeciesBatchImport(params: {
  items: SpeciesImportPreviewItem[];
  mode: SpeciesBatchImportMode;
  signal: AbortSignal;
  onProgress: (progress: SpeciesBatchProgress) => void;
}): Promise<SpeciesBatchImportResult> {
  const { items, mode, signal, onProgress } = params;
  const includeImages = mode !== "data_only";
  const totalSpecies = items.length;
  const totalChunks = Math.max(
    1,
    Math.ceil(totalSpecies / SPECIES_IMPORT_BATCH_SIZE)
  );
  const totalImages = includeImages
    ? items.reduce((sum, item) => sum + item.images.length, 0)
    : 0;

  const createdSpeciesIds: string[] = [];
  const committedPublicIds: string[] = [];
  let unsavedChunkPublicIds: string[] = [];
  let uploadedImages = 0;
  let processedSpecies = 0;
  let cachedSignature: {
    payload: CloudinarySignatureResponse;
    fetchedAt: number;
  } | null = null;

  async function getValidSignature(): Promise<CloudinarySignatureResponse> {
    if (
      cachedSignature &&
      Date.now() - cachedSignature.fetchedAt < CLOUDINARY_SIGNATURE_TTL_MS
    ) {
      return cachedSignature.payload;
    }
    const sig = await requestCloudinarySignature("species", signal);
    cachedSignature = { payload: sig, fetchedAt: Date.now() };
    return sig;
  }

  async function cleanupUnsavedImages(): Promise<{
    cleaned: string[];
    failed: CloudinaryDeleteFailure[];
  }> {
    if (unsavedChunkPublicIds.length === 0) {
      return { cleaned: [], failed: [] };
    }
    try {
      const cleanup = await deleteCloudinaryAssets(unsavedChunkPublicIds);
      return {
        cleaned: [...cleanup.deleted, ...cleanup.not_found],
        failed: cleanup.failed,
      };
    } catch (cleanupErr) {
      return {
        cleaned: [],
        failed: unsavedChunkPublicIds.map((public_id) => ({
          public_id,
          reason: extractReadableError(cleanupErr),
        })),
      };
    }
  }

  try {
    for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
      if (signal.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      const start = chunkIndex * SPECIES_IMPORT_BATCH_SIZE;
      const chunkItems = items.slice(start, start + SPECIES_IMPORT_BATCH_SIZE);
      unsavedChunkPublicIds = [];

      const thumbnailsBySpecies = new Map<string, SpeciesBulkThumbnailPayload[]>();
      const uploadTasks: Array<() => Promise<void>> = [];

      if (includeImages) {
        const chunkHasImages = chunkItems.some((sp) => sp.images.length > 0);
        if (chunkHasImages) {
          onProgress({
            phase: "signing",
            currentChunk: chunkIndex + 1,
            totalChunks,
            processedSpecies,
            totalSpecies,
            uploadedImages,
            totalImages,
          });
          const signature = await getValidSignature();

          onProgress({
            phase: "uploading_images",
            currentChunk: chunkIndex + 1,
            totalChunks,
            processedSpecies,
            totalSpecies,
            uploadedImages,
            totalImages,
          });

          for (const speciesItem of chunkItems) {
            if (speciesItem.images.length === 0) continue;

            const orderedImages = [...speciesItem.images].sort((a, b) =>
              a.isPrimary === b.isPrimary ? 0 : a.isPrimary ? -1 : 1
            );
            const resultSlots: SpeciesBulkThumbnailPayload[] = new Array(
              orderedImages.length
            );
            thumbnailsBySpecies.set(speciesItem.id, resultSlots);

            orderedImages.forEach((candidate, slotIdx) => {
              if (!candidate.file) return;
              const imageFile = candidate.file;
              uploadTasks.push(async () => {
                const uploaded = await uploadImageDirectlyToCloudinary(
                  imageFile,
                  signature,
                  signal
                );
                unsavedChunkPublicIds.push(uploaded.public_id);
                resultSlots[slotIdx] = {
                  thumbnail: uploaded.url,
                  is_primary: candidate.isPrimary,
                  cloudinary_public_id: uploaded.public_id,
                };
                uploadedImages++;
                onProgress({
                  phase: "uploading_images",
                  currentChunk: chunkIndex + 1,
                  totalChunks,
                  processedSpecies,
                  totalSpecies,
                  uploadedImages,
                  totalImages,
                });
              });
            });
          }

          if (uploadTasks.length > 0) {
            await runWithConcurrency(
              uploadTasks,
              CLOUDINARY_UPLOAD_CONCURRENCY,
              signal
            );
          }
        }
      }

      if (signal.aborted) {
        throw new DOMException("Aborted", "AbortError");
      }

      onProgress({
        phase: "saving_batch",
        currentChunk: chunkIndex + 1,
        totalChunks,
        processedSpecies,
        totalSpecies,
        uploadedImages,
        totalImages,
      });

      const bulkPayloads = chunkItems.map((speciesItem) =>
        buildSpeciesBulkPayload(
          speciesItem,
          (thumbnailsBySpecies.get(speciesItem.id) ?? []).filter(Boolean)
        )
      );

      const response = await bulkCreateSpecies(bulkPayloads, signal);
      for (const created of response.items) {
        createdSpeciesIds.push(created.id);
      }
      committedPublicIds.push(...unsavedChunkPublicIds);
      unsavedChunkPublicIds = [];
      processedSpecies += chunkItems.length;

      onProgress({
        phase: "saving_batch",
        currentChunk: chunkIndex + 1,
        totalChunks,
        processedSpecies,
        totalSpecies,
        uploadedImages,
        totalImages,
      });
    }

    if (createdSpeciesIds.length > 0) {
      await purgePublicCache(["species"]);
    }

    return {
      createdSpeciesIds,
      committedPublicIds,
      cleanedUnsavedPublicIds: [],
      failedCleanupIds: [],
      aborted: false,
      errorMessage: null,
    };
  } catch (err) {
    const aborted = isAbortError(err) || signal.aborted;
    onProgress({
      phase: "cleaning_up",
      currentChunk: Math.min(
        totalChunks,
        Math.floor(processedSpecies / SPECIES_IMPORT_BATCH_SIZE) + 1
      ),
      totalChunks,
      processedSpecies,
      totalSpecies,
      uploadedImages,
      totalImages,
    });

    const cleanup = await cleanupUnsavedImages();
    if (createdSpeciesIds.length > 0) {
      await purgePublicCache(["species"]);
    }

    return {
      createdSpeciesIds,
      committedPublicIds,
      cleanedUnsavedPublicIds: cleanup.cleaned,
      failedCleanupIds: cleanup.failed,
      aborted,
      errorMessage: aborted ? null : extractReadableError(err),
    };
  }
}

export async function rollbackCreatedSpeciesAndImages(params: {
  createdSpeciesIds: string[];
  committedPublicIds: string[];
}): Promise<{
  rolledBackSpeciesCount: number;
  cleanedCloudinaryCount: number;
  failedCleanupIds: CloudinaryDeleteFailure[];
}> {
  const deleteSpeciesRes = await bulkDeleteSpecies(params.createdSpeciesIds);
  const allPublicIds = Array.from(
    new Set([
      ...params.committedPublicIds,
      ...deleteSpeciesRes.deleted_cloudinary_public_ids,
    ])
  );
  const cleanup = await deleteCloudinaryAssets(allPublicIds);

  return {
    rolledBackSpeciesCount: deleteSpeciesRes.count,
    cleanedCloudinaryCount: cleanup.deleted.length + cleanup.not_found.length,
    failedCleanupIds: cleanup.failed,
  };
}

// ==================== Admin CRUD & Query Services ====================

export interface SpeciesListParams {
  page?: number;
  limit?: number;
  search?: string;
  group?: string;
  threatened_symbol?: SpeciesThreatenedFilter;
}

export interface PaginatedSpeciesResponse {
  items: SpeciesListItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export interface SpeciesThumbnailDraftPayload {
  url: string;
  description: string | null;
  is_primary: boolean;
  cloudinary_public_id: string | null;
  pendingFile: File | null;
}

export interface SpeciesFormSubmitPayload {
  species: string;
  group: string | null;
  phylum: string | null;
  class: string | null;
  order: string | null;
  family: string | null;
  genus: string | null;
  threatened_symbol: string | null;
  impact: string | null;
  description: string | null;
  characteristic: string | null;
  habitat: string | null;
  vietnam_distribution: string | null;
  global_distribution: string | null;
  common_names: Array<{ name: string }>;
  coordinates: Array<{
    latitude: number;
    longitude: number;
    location_name?: string | null;
  }>;
  references: Array<{ path: string }>;
  thumbnails: SpeciesThumbnailDraftPayload[];
}

export interface SpeciesBulkPatchItemPayload {
  id: string;
  species: string;
  group: string | null;
  threatened_symbol: string | null;
}

export function fetchSpeciesList(
  params: SpeciesListParams
): Promise<PaginatedSpeciesResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    view: "admin",
    search: params.search,
    group: params.group && params.group !== "all" ? params.group : undefined,
    threatened_symbol:
      params.threatened_symbol && params.threatened_symbol !== "all"
        ? params.threatened_symbol
        : undefined,
  });
  return apiGet<PaginatedSpeciesResponse>(`/species${qs}`);
}

export const ADMIN_SPECIES_QUERY_KEYS = {
  all: ["admin", "species"] as const,
  list: (params: SpeciesListParams) =>
    ["admin", "species", "list", params] as const,
  groups: ["admin", "species", "groups"] as const,
  detail: (id: string) => ["admin", "species", "detail", id] as const,
};

export async function fetchSpeciesGroups(): Promise<string[]> {
  const res = await apiGet<{ groups: string[] }>("/species/groups");
  return res.groups;
}

export async function fetchSpeciesDetail(id: string): Promise<Species> {
  const res = await apiGet<{ species: Species }>(
    `/species/${encodeURIComponent(id)}`
  );
  return res.species;
}

export interface SaveSpeciesOptions {
  existingSignature?: CloudinarySignatureResponse | null;
  skipCachePurge?: boolean;
  signal?: AbortSignal;
}

export async function saveSpeciesWithMedia(
  editingId: string | null,
  draft: SpeciesFormSubmitPayload,
  options: SaveSpeciesOptions = {}
): Promise<{
  message: string;
  species: Species;
  removed_cloudinary_public_ids?: string[];
  cleanupFailedCount: number;
}> {
  const res = await saveWithCloudinaryMediaList({
    items: draft.thumbnails,
    scope: "species",
    existingSignature: options.existingSignature,
    signal: options.signal,
    saveFn: (resolvedThumbnails) => {
      const payload = {
        species: draft.species,
        group: draft.group,
        phylum: draft.phylum,
        class: draft.class,
        order: draft.order,
        family: draft.family,
        genus: draft.genus,
        threatened_symbol: draft.threatened_symbol,
        impact: draft.impact,
        description: draft.description,
        characteristic: draft.characteristic,
        habitat: draft.habitat,
        vietnam_distribution: draft.vietnam_distribution,
        global_distribution: draft.global_distribution,
        common_names: draft.common_names,
        coordinates: draft.coordinates,
        references: draft.references,
        thumbnails: resolvedThumbnails.map((entry) => ({
          thumbnail: entry.url,
          description: entry.item.description,
          is_primary: entry.item.is_primary,
          cloudinary_public_id: entry.cloudinary_public_id,
        })),
      };

      if (editingId) {
        return apiPut<{
          message: string;
          species: Species;
          removed_cloudinary_public_ids: string[];
        }>(`/admin/species/${encodeURIComponent(editingId)}`, payload);
      }

      return apiPost<{
        message: string;
        species: Species;
      }>("/admin/species", payload);
    },
  });
  if (!options.skipCachePurge) {
    await purgePublicCache(
      editingId ? ["species", `species:${editingId}`] : ["species"]
    );
  }
  return res;
}

export interface SpeciesQueueSaveInput {
  queueId: string;
  payload: SpeciesFormSubmitPayload;
}

export interface SpeciesQueueSaveProgress {
  currentIndex: number;
  total: number;
  currentSpeciesName: string;
  succeededCount: number;
  failedCount: number;
}

export interface SpeciesQueueSaveFailure {
  queueId: string;
  errorMessage: string;
}

export interface SpeciesQueueSaveResult {
  succeededIds: string[];
  failedItems: SpeciesQueueSaveFailure[];
  cleanupFailedCount: number;
}

/**
 * Lưu tuần tự hàng chờ các loài thêm lẻ:
 * - Xin chữ ký Cloudinary 1 lần dùng chung (nếu có ảnh mới).
 * - Với từng loài: tải ảnh của riêng loài đó -> `POST /admin/species` -> lỗi thì dọn ảnh loài đó.
 * - Chỉ `purgePublicCache(["species"])` 1 lần duy nhất ở cuối đợt.
 */
export async function saveSpeciesQueue(params: {
  items: SpeciesQueueSaveInput[];
  onProgress?: (progress: SpeciesQueueSaveProgress) => void;
  onItemSucceeded?: (queueId: string, species: Species) => void;
  onItemFailed?: (failure: SpeciesQueueSaveFailure) => void;
}): Promise<SpeciesQueueSaveResult> {
  const { items, onProgress, onItemSucceeded, onItemFailed } = params;
  const succeededIds: string[] = [];
  const failedItems: SpeciesQueueSaveFailure[] = [];
  let cleanupFailedCount = 0;

  if (items.length === 0) {
    return { succeededIds, failedItems, cleanupFailedCount };
  }

  const hasAnyPendingImage = items.some((entry) =>
    entry.payload.thumbnails.some((thumb) => Boolean(thumb.pendingFile))
  );

  let sharedSignature: CloudinarySignatureResponse | null = null;
  if (hasAnyPendingImage) {
    sharedSignature = await requestCloudinarySignature("species");
  }

  for (let idx = 0; idx < items.length; idx += 1) {
    const entry = items[idx];
    onProgress?.({
      currentIndex: idx + 1,
      total: items.length,
      currentSpeciesName: entry.payload.species,
      succeededCount: succeededIds.length,
      failedCount: failedItems.length,
    });

    try {
      const res = await saveSpeciesWithMedia(null, entry.payload, {
        existingSignature: sharedSignature,
        skipCachePurge: true,
      });
      cleanupFailedCount += res.cleanupFailedCount;
      succeededIds.push(entry.queueId);
      onItemSucceeded?.(entry.queueId, res.species);
    } catch (err) {
      const failure: SpeciesQueueSaveFailure = {
        queueId: entry.queueId,
        errorMessage: extractReadableError(err),
      };
      failedItems.push(failure);
      onItemFailed?.(failure);
    }
  }

  if (succeededIds.length > 0) {
    await purgePublicCache(["species"]);
  }

  return { succeededIds, failedItems, cleanupFailedCount };
}

export async function deleteSpeciesWithCleanup(id: string): Promise<{
  message: string;
  id: string;
  deleted_cloudinary_public_ids: string[];
  cleanupFailedCount: number;
}> {
  const res = await apiDelete<{
    message: string;
    id: string;
    deleted_cloudinary_public_ids: string[];
  }>(`/admin/species/${encodeURIComponent(id)}`);
  const cleanup = await cleanupReplacedOrDeletedCloudinaryAssets(
    res.deleted_cloudinary_public_ids
  );
  await purgePublicCache(["species", `species:${id}`]);
  return { ...res, cleanupFailedCount: cleanup.failedCount };
}

export async function bulkPatchSpecies(
  items: SpeciesBulkPatchItemPayload[]
): Promise<{
  message: string;
  count: number;
  items: Array<{
    id: string;
    group: string | null;
    family: string | null;
    genus: string | null;
    species: string;
    threatened_symbol: string | null;
  }>;
}> {
  const updatedItems: Array<{
    id: string;
    group: string | null;
    family: string | null;
    genus: string | null;
    species: string;
    threatened_symbol: string | null;
  }> = [];

  for (let i = 0; i < items.length; i += CLOUDINARY_DELETE_CHUNK_SIZE) {
    const chunk = items.slice(i, i + CLOUDINARY_DELETE_CHUNK_SIZE);
    const res = await apiPatch<{
      message: string;
      count: number;
      items: Array<{
        id: string;
        group: string | null;
        family: string | null;
        genus: string | null;
        species: string;
        threatened_symbol: string | null;
      }>;
    }>("/admin/species/bulk", { items: chunk });
    updatedItems.push(...res.items);
  }

  if (updatedItems.length > 0) {
    await purgePublicCache(["species"]);
  }
  return {
    message: `Updated ${updatedItems.length} species`,
    count: updatedItems.length,
    items: updatedItems,
  };
}

export async function bulkDeleteSpeciesWithCleanup(ids: string[]): Promise<
  SpeciesBulkDeleteResponse & { cleanupFailedCount: number }
> {
  const res = await bulkDeleteSpecies(ids);
  const cleanup = await cleanupReplacedOrDeletedCloudinaryAssets(
    res.deleted_cloudinary_public_ids
  );
  return { ...res, cleanupFailedCount: cleanup.failedCount };
}

// ==================== IUCN Threatened Levels Admin Services ====================

export interface ThreatenedLevelUpsertPayload {
  level: number;
  hex_color: string;
  threatened_code: string;
  label: string;
}

export const ADMIN_THREATENED_LEVELS_QUERY_KEYS = {
  all: ["admin", "species", "threatened-levels"] as const,
};

export function fetchAdminThreatenedLevels(): Promise<ThreatenedLevelRecord[]> {
  return fetchRawThreatenedLevels({ auth: true });
}

export async function createThreatenedLevel(
  payload: ThreatenedLevelUpsertPayload
): Promise<{
  message: string;
  threatened_level: ThreatenedLevelRecord;
}> {
  const res = await apiPost<{
    message: string;
    threatened_level: ThreatenedLevelRecord;
  }>("/admin/species/threatened-levels", payload);
  await purgePublicCache(["species"]);
  return res;
}

export async function updateThreatenedLevel(
  id: string,
  payload: ThreatenedLevelUpsertPayload
): Promise<{
  message: string;
  threatened_level: ThreatenedLevelRecord;
}> {
  const res = await apiPut<{
    message: string;
    threatened_level: ThreatenedLevelRecord;
  }>(`/admin/species/threatened-levels/${encodeURIComponent(id)}`, payload);
  await purgePublicCache(["species"]);
  return res;
}

export async function deleteThreatenedLevel(id: string): Promise<{
  message: string;
  id: string;
}> {
  const res = await apiDelete<{
    message: string;
    id: string;
  }>(`/admin/species/threatened-levels/${encodeURIComponent(id)}`);
  await purgePublicCache(["species"]);
  return res;
}
