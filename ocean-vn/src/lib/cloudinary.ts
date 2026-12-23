import { apiPost } from "./apiClient";
import { hasVietnameseText } from "./errorMessages";

export type CloudinaryFolderScope =
  | "species"
  | "posts"
  | "org_members"
  | "org_contributors"
  | "org_partners"
  | "org_qrs"
  | "documents";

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
    const rawMsg = payload?.error?.message?.trim();
    throw new Error(
      rawMsg && hasVietnameseText(rawMsg)
        ? rawMsg
        : `Không thể tải ảnh '${file.name}' lên hệ thống lưu trữ. Vui lòng thử lại.`
    );
  }

  return {
    url: payload.secure_url,
    public_id: payload.public_id,
  };
}

export async function uploadSingleFileToCloudinary(
  file: File,
  scope: CloudinaryFolderScope,
  signal?: AbortSignal
): Promise<CloudinaryUploadedAsset> {
  const signature = await requestCloudinarySignature(scope, signal);
  return uploadImageDirectlyToCloudinary(file, signature, signal);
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

export type CloudinaryImageVariant = "card" | "full";

const CLOUDINARY_IMAGE_TRANSFORMS: Record<CloudinaryImageVariant, string> = {
  card: "c_limit,w_800,f_auto,q_auto:good",
  full: "c_limit,w_1600,f_auto,q_auto:good",
};

const CLOUDINARY_UPLOAD_MARKER = "/image/upload/";

function hasCloudinaryTransformSegment(segment: string): boolean {
  if (!segment || /^v\d+$/.test(segment)) {
    return false;
  }
  return /(?:^|,)(?:f_|q_|c_(?:limit|fill|fit|scale|thumb|crop|pad)|w_\d+|h_\d+|dpr_)/.test(
    segment
  );
}

/**
 * Chèn transformation Cloudinary (`c_limit,w_...,f_auto,q_auto:good`) ngay sau `/image/upload/`
 * cho mọi ảnh lưu trên Cloudinary; ảnh local, `blob:`, `data:`, URL ngoài hoặc URL đã có
 * transformation sẽ được giữ nguyên.
 */
export function getOptimizedCloudinaryUrl(
  url: string,
  variant: CloudinaryImageVariant = "card"
): string {
  const trimmed = url.trim();
  if (!trimmed) return url;

  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol !== "https:" && parsed.protocol !== "http:") ||
      parsed.hostname !== "res.cloudinary.com"
    ) {
      return url;
    }

    const markerIdx = parsed.pathname.indexOf(CLOUDINARY_UPLOAD_MARKER);
    if (markerIdx === -1) return url;

    const prefix = parsed.pathname.slice(
      0,
      markerIdx + CLOUDINARY_UPLOAD_MARKER.length
    );
    const rest = parsed.pathname.slice(
      markerIdx + CLOUDINARY_UPLOAD_MARKER.length
    );
    if (!rest) return url;

    const firstSegment = rest.split("/")[0] ?? "";
    if (hasCloudinaryTransformSegment(firstSegment)) {
      return url;
    }

    parsed.pathname = `${prefix}${CLOUDINARY_IMAGE_TRANSFORMS[variant]}/${rest}`;
    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * Xóa danh sách public_id cũ trên Cloudinary theo cơ chế best-effort:
 * trả về số public_id thất bại để UI cảnh báo nhẹ mà không làm hỏng kết quả DB đã lưu.
 */
export async function cleanupReplacedOrDeletedCloudinaryAssets(
  publicIds: string[] | undefined
): Promise<{ failedCount: number }> {
  if (!publicIds?.length) return { failedCount: 0 };
  try {
    const res = await deleteCloudinaryAssets(publicIds);
    return { failedCount: res.failed.length };
  } catch {
    return { failedCount: publicIds.length };
  }
}

export interface PendingMediaDraftItem {
  url: string;
  cloudinary_public_id?: string | null;
  pendingFile?: File | null;
}

export interface CloudinaryMediaSaveResponse {
  message?: string;
  removed_cloudinary_public_ids?: string[];
}

/**
 * Tải lên Cloudinary mọi mục media đang chờ (`pendingFile`), giữ nguyên URL sẵn có,
 * thực thi `saveFn`, hoàn tác xóa ảnh mới nếu upload/lưu thất bại, và dọn dẹp
 * `removed_cloudinary_public_ids` mà backend trả về sau khi cập nhật thành công.
 */
export async function saveWithCloudinaryMediaList<
  TItem extends PendingMediaDraftItem,
  TRes extends CloudinaryMediaSaveResponse,
>(params: {
  items: TItem[];
  scope: CloudinaryFolderScope;
  existingSignature?: CloudinarySignatureResponse | null;
  signal?: AbortSignal;
  saveFn: (
    resolved: Array<{
      item: TItem;
      url: string;
      cloudinary_public_id: string | null;
    }>
  ) => Promise<TRes>;
}): Promise<TRes & { cleanupFailedCount: number }> {
  const uploadedPublicIds: string[] = [];
  try {
    const hasPendingFiles = params.items.some((it) => Boolean(it.pendingFile));
    const signature = hasPendingFiles
      ? (params.existingSignature ??
        (await requestCloudinarySignature(params.scope, params.signal)))
      : null;

    const resolved: Array<{
      item: TItem;
      url: string;
      cloudinary_public_id: string | null;
    }> = [];

    for (const item of params.items) {
      if (item.pendingFile && signature) {
        const uploaded = await uploadImageDirectlyToCloudinary(
          item.pendingFile,
          signature,
          params.signal
        );
        uploadedPublicIds.push(uploaded.public_id);
        resolved.push({
          item,
          url: uploaded.url,
          cloudinary_public_id: uploaded.public_id,
        });
      } else {
        const trimmedUrl = item.url.trim();
        const trimmedPid = item.cloudinary_public_id?.trim() || null;
        if (!trimmedUrl) continue;
        resolved.push({
          item,
          url: trimmedUrl,
          cloudinary_public_id: trimmedPid,
        });
      }
    }

    const res = await params.saveFn(resolved);
    const cleanup = await cleanupReplacedOrDeletedCloudinaryAssets(
      res.removed_cloudinary_public_ids
    );
    return { ...res, cleanupFailedCount: cleanup.failedCount };
  } catch (err) {
    if (uploadedPublicIds.length > 0) {
      await cleanupReplacedOrDeletedCloudinaryAssets(uploadedPublicIds);
    }
    throw err;
  }
}
