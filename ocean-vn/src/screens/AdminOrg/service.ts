import { ApiError, apiDelete, apiGet, apiPost, apiPut } from "@/src/lib/apiClient";
import {
  cleanupReplacedOrDeletedCloudinaryAssets,
  type CloudinaryFolderScope,
  uploadSingleFileToCloudinary,
} from "@/src/lib/cloudinary";
import type {
  ContributionForm,
  ContributionFormKind,
  ContributionQr,
  OrganizationInfo,
  OrgPartnerItem,
  OrgPersonItem,
} from "@/src/types";

export const ORG_QUERY_KEYS = {
  organization: ["org", "info"] as const,
  members: ["org", "members"] as const,
  contributors: ["org", "contributors"] as const,
  partners: ["org", "partners"] as const,
  publicContributions: ["org", "contributions", "public"] as const,
  adminContributions: ["org", "contributions", "admin"] as const,
};

export interface OrgDeleteResponse {
  message: string;
  id: string;
  deleted_cloudinary_public_ids: string[];
}

export interface OrgPersonMutationPayload {
  name: string;
  thumbnail: string | null;
  cloudinary_public_id: string | null;
  affiliation: string | null;
  description: string | null;
}

export interface OrgPartnerMutationPayload {
  name: string;
  logo_url: string;
  cloudinary_public_id: string | null;
  website_url: string;
}

export interface OrgQrMutationPayload {
  group_name?: string | null;
  representative: string;
  account_number: string;
  bank_name: string;
  qr_url: string;
  cloudinary_public_id: string | null;
  note: string | null;
  is_active: boolean;
}

export interface OrgFormUpsertPayload {
  kind: ContributionFormKind;
  title: string;
  form_url: string;
  is_active: boolean;
}

export function formatOrgErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403) {
      return "Tài khoản không có quyền thực hiện thao tác này.";
    }
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return "Không thể kết nối tới máy chủ. Vui lòng thử lại.";
}

// ==================== Public Queries ====================

export async function fetchOrganizationInfo(): Promise<OrganizationInfo | null> {
  const res = await apiGet<{ organization: OrganizationInfo | null }>("/org", {
    auth: false,
  });
  return res.organization;
}

export async function fetchOrgMembers(): Promise<OrgPersonItem[]> {
  const res = await apiGet<{ members: OrgPersonItem[] }>("/org/members", {
    auth: false,
  });
  return res.members;
}

export async function fetchOrgContributors(): Promise<OrgPersonItem[]> {
  const res = await apiGet<{ contributors: OrgPersonItem[] }>(
    "/org/contributors",
    { auth: false }
  );
  return res.contributors;
}

export async function fetchOrgPartners(): Promise<OrgPartnerItem[]> {
  const res = await apiGet<{ partners: OrgPartnerItem[] }>("/org/partners", {
    auth: false,
  });
  return res.partners;
}

export function fetchPublicContributions(): Promise<{
  qrs: ContributionQr[];
  forms: ContributionForm[];
}> {
  return apiGet<{ qrs: ContributionQr[]; forms: ContributionForm[] }>(
    "/org/contributions",
    { auth: false }
  );
}

// ==================== Admin Mutations & Queries ====================

export function saveOrganizationInfo(payload: {
  name: string;
  foreword: string | null;
  introduction: string | null;
}): Promise<{ message: string; organization: OrganizationInfo }> {
  return apiPut<{ message: string; organization: OrganizationInfo }>(
    "/admin/org",
    payload
  );
}

export function createOrgMember(payload: OrgPersonMutationPayload): Promise<{
  message: string;
  member: OrgPersonItem;
}> {
  return apiPost("/admin/org/members", payload);
}

export function updateOrgMember(
  id: string,
  payload: OrgPersonMutationPayload
): Promise<{
  message: string;
  member: OrgPersonItem;
  removed_cloudinary_public_ids: string[];
}> {
  return apiPut(`/admin/org/members/${encodeURIComponent(id)}`, payload);
}

export function deleteOrgMember(id: string): Promise<OrgDeleteResponse> {
  return apiDelete(`/admin/org/members/${encodeURIComponent(id)}`);
}

export function createOrgContributor(
  payload: OrgPersonMutationPayload
): Promise<{
  message: string;
  contributor: OrgPersonItem;
}> {
  return apiPost("/admin/org/contributors", payload);
}

export function updateOrgContributor(
  id: string,
  payload: OrgPersonMutationPayload
): Promise<{
  message: string;
  contributor: OrgPersonItem;
  removed_cloudinary_public_ids: string[];
}> {
  return apiPut(`/admin/org/contributors/${encodeURIComponent(id)}`, payload);
}

export function deleteOrgContributor(id: string): Promise<OrgDeleteResponse> {
  return apiDelete(`/admin/org/contributors/${encodeURIComponent(id)}`);
}

export function createOrgPartner(payload: OrgPartnerMutationPayload): Promise<{
  message: string;
  partner: OrgPartnerItem;
}> {
  return apiPost("/admin/org/partners", payload);
}

export function updateOrgPartner(
  id: string,
  payload: OrgPartnerMutationPayload
): Promise<{
  message: string;
  partner: OrgPartnerItem;
  removed_cloudinary_public_ids: string[];
}> {
  return apiPut(`/admin/org/partners/${encodeURIComponent(id)}`, payload);
}

export function deleteOrgPartner(id: string): Promise<OrgDeleteResponse> {
  return apiDelete(`/admin/org/partners/${encodeURIComponent(id)}`);
}

export function fetchAdminContributions(): Promise<{
  qrs: ContributionQr[];
  forms: ContributionForm[];
}> {
  return apiGet<{ qrs: ContributionQr[]; forms: ContributionForm[] }>(
    "/admin/org/contributions"
  );
}

export function createContributionQr(payload: OrgQrMutationPayload): Promise<{
  message: string;
  qr: ContributionQr;
}> {
  return apiPost("/admin/org/contribution-qrs", payload);
}

export function updateContributionQr(
  id: string,
  payload: OrgQrMutationPayload
): Promise<{
  message: string;
  qr: ContributionQr;
  removed_cloudinary_public_ids: string[];
}> {
  return apiPut(
    `/admin/org/contribution-qrs/${encodeURIComponent(id)}`,
    payload
  );
}

export function deleteContributionQr(id: string): Promise<OrgDeleteResponse> {
  return apiDelete(`/admin/org/contribution-qrs/${encodeURIComponent(id)}`);
}

export function upsertContributionForm(payload: OrgFormUpsertPayload): Promise<{
  message: string;
  form: ContributionForm;
}> {
  return apiPut("/admin/org/contribution-forms", payload);
}

export function deleteContributionForm(id: string): Promise<OrgDeleteResponse> {
  return apiDelete(`/admin/org/contribution-forms/${encodeURIComponent(id)}`);
}

// ==================== Cloudinary Save & Cleanup Orchestration ====================

/**
 * Tải file ảnh lên Cloudinary (nếu có chọn file mới), gọi API lưu bản ghi,
 * hoàn tác xóa ảnh mới upload nếu lưu thất bại, và xóa các ảnh cũ BE trả về khi sửa thành công.
 */
export async function saveOrgMediaEntity<
  TRes extends { removed_cloudinary_public_ids?: string[] },
>(params: {
  pendingFile: File | null;
  scope: CloudinaryFolderScope;
  currentUrl: string;
  currentPublicId: string | null;
  saveFn: (resolved: {
    url: string;
    cloudinary_public_id: string | null;
  }) => Promise<TRes>;
}): Promise<TRes & { cleanupFailedCount: number }> {
  let uploadedPublicId: string | null = null;
  let finalUrl = params.currentUrl.trim();
  let finalPublicId = params.currentPublicId;

  if (params.pendingFile) {
    const uploaded = await uploadSingleFileToCloudinary(
      params.pendingFile,
      params.scope
    );
    uploadedPublicId = uploaded.public_id;
    finalUrl = uploaded.url;
    finalPublicId = uploaded.public_id;
  } else if (!finalUrl) {
    finalPublicId = null;
  }

  try {
    const res = await params.saveFn({
      url: finalUrl,
      cloudinary_public_id: finalPublicId,
    });
    const cleanup = await cleanupReplacedOrDeletedCloudinaryAssets(
      res.removed_cloudinary_public_ids
    );
    return { ...res, cleanupFailedCount: cleanup.failedCount };
  } catch (err) {
    if (uploadedPublicId) {
      await cleanupReplacedOrDeletedCloudinaryAssets([uploadedPublicId]);
    }
    throw err;
  }
}

export async function deleteOrgEntityWithCleanup(
  deleteFn: () => Promise<OrgDeleteResponse>
): Promise<OrgDeleteResponse & { cleanupFailedCount: number }> {
  const res = await deleteFn();
  const cleanup = await cleanupReplacedOrDeletedCloudinaryAssets(
    res.deleted_cloudinary_public_ids
  );
  return { ...res, cleanupFailedCount: cleanup.failedCount };
}
