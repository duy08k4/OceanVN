import { ApiError, apiDelete, apiPost } from "@/src/lib/apiClient";
import type { SpeciesImportPreviewItem } from "@/src/types";

export type CloudinaryFolderScope = "species" | "posts" | "org" | "documents";

export interface CloudinarySignatureResponse {
  cloud_name: string;
  api_key: string;
  timestamp: number;
  folder: string;
  signature: string;
  upload_url: string;
}

export interface CloudinaryUploadedAsset {
  url: string;
  public_id: string;
}

export interface CloudinaryDeleteFailure {
  public_id: string;
  reason: string;
}

export interface CloudinaryCleanupResponse {
  message: string;
  deleted: string[];
  not_found: string[];
  failed: CloudinaryDeleteFailure[];
}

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

export type SpeciesBatchImportMode = "with_matched_images" | "data_only";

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

export function requestCloudinarySignature(
  folder: CloudinaryFolderScope,
  signal?: AbortSignal
): Promise<CloudinarySignatureResponse> {
  return apiPost<CloudinarySignatureResponse>(
    "/admin/media/cloudinary-signature",
    { folder },
    { signal }
  );
}

/**
 * Đẩy file ảnh trực tiếp từ trình duyệt lên Cloudinary bằng chữ ký do backend cấp
 * (không truyền bytes ảnh qua ocean-server).
 */
export async function uploadImageDirectlyToCloudinary(
  file: File,
  signaturePayload: CloudinarySignatureResponse,
  signal?: AbortSignal
): Promise<CloudinaryUploadedAsset> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", signaturePayload.api_key);
  formData.append("timestamp", String(signaturePayload.timestamp));
  formData.append("folder", signaturePayload.folder);
  formData.append("signature", signaturePayload.signature);

  const response = await fetch(signaturePayload.upload_url, {
    method: "POST",
    body: formData,
    signal,
  });

  const payload = (await response.json().catch(() => null)) as {
    secure_url?: string;
    public_id?: string;
    error?: { message?: string };
  } | null;

  if (!response.ok || !payload?.secure_url || !payload?.public_id) {
    throw new Error(
      payload?.error?.message ??
        `Tải ảnh '${file.name}' lên Cloudinary thất bại (HTTP ${response.status}).`
    );
  }

  return {
    url: payload.secure_url,
    public_id: payload.public_id,
  };
}

export async function deleteCloudinaryAssets(
  publicIds: string[]
): Promise<CloudinaryCleanupResponse> {
  const deduped = Array.from(
    new Set(publicIds.map((id) => id.trim()).filter(Boolean))
  );
  if (deduped.length === 0) {
    return {
      message: "No assets to delete",
      deleted: [],
      not_found: [],
      failed: [],
    };
  }

  const deleted: string[] = [];
  const notFound: string[] = [];
  const failed: CloudinaryDeleteFailure[] = [];

  for (let i = 0; i < deduped.length; i += CLOUDINARY_DELETE_CHUNK_SIZE) {
    const chunk = deduped.slice(i, i + CLOUDINARY_DELETE_CHUNK_SIZE);
    const res = await apiPost<CloudinaryCleanupResponse>(
      "/admin/media/cloudinary-delete",
      { public_ids: chunk }
    );
    deleted.push(...res.deleted);
    notFound.push(...res.not_found);
    failed.push(...res.failed);
  }

  return {
    message: `Deleted ${deleted.length}, not found ${notFound.length}, failed ${failed.length}`,
    deleted,
    not_found: notFound,
    failed,
  };
}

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
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Có lỗi xảy ra trong quá trình tải lên.";
}

/**
 * Chạy quy trình import hàng loạt theo từng cụm 30 loài:
 * 1. Xin chữ ký Cloudinary (nếu có ảnh & mode = with_matched_images).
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
  const totalSpecies = items.length;
  const totalChunks = Math.max(
    1,
    Math.ceil(totalSpecies / SPECIES_IMPORT_BATCH_SIZE)
  );
  const totalImages =
    mode === "with_matched_images"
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

      if (mode === "with_matched_images") {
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
