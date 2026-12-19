import { apiPost } from "./apiClient";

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
