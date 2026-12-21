import {
  ApiError,
  apiDelete,
  apiGet,
  apiPost,
  apiPut,
  purgePublicCache,
} from "@/src/lib/apiClient";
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
  adminOrganization: ["org", "info", "admin"] as const,
  members: ["org", "members"] as const,
  adminMembers: ["org", "members", "admin"] as const,
  contributors: ["org", "contributors"] as const,
  adminContributors: ["org", "contributors", "admin"] as const,
  partners: ["org", "partners"] as const,
  adminPartners: ["org", "partners", "admin"] as const,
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

export async function fetchOrganizationInfo(options?: {
  auth?: boolean;
}): Promise<OrganizationInfo | null> {
  const res = await apiGet<{ organization: OrganizationInfo | null }>("/org", {
    auth: options?.auth ?? false,
  });
  return res.organization;
}

export async function fetchOrgMembers(options?: {
  auth?: boolean;
}): Promise<OrgPersonItem[]> {
  const isAuth = options?.auth ?? false;
  const res = await apiGet<{ members: OrgPersonItem[] }>(
    isAuth ? "/admin/org/members" : "/org/members",
    { auth: isAuth }
  );
  return res.members;
}

export async function fetchOrgContributors(options?: {
  auth?: boolean;
}): Promise<OrgPersonItem[]> {
  const isAuth = options?.auth ?? false;
  const res = await apiGet<{ contributors: OrgPersonItem[] }>(
    isAuth ? "/admin/org/contributors" : "/org/contributors",
    { auth: isAuth }
  );
  return res.contributors;
}

export async function fetchOrgPartners(options?: {
  auth?: boolean;
}): Promise<OrgPartnerItem[]> {
  const isAuth = options?.auth ?? false;
  const res = await apiGet<{ partners: OrgPartnerItem[] }>(
    isAuth ? "/admin/org/partners" : "/org/partners",
    { auth: isAuth }
  );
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

export async function saveOrganizationInfo(payload: {
  name: string;
  foreword: string | null;
  introduction: string | null;
}): Promise<{ message: string; organization: OrganizationInfo }> {
  const res = await apiPut<{
    message: string;
    organization: OrganizationInfo;
  }>("/admin/org", payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function createOrgMember(
  payload: OrgPersonMutationPayload
): Promise<{
  message: string;
  member: OrgPersonItem;
}> {
  const res = await apiPost<{
    message: string;
    member: OrgPersonItem;
  }>("/admin/org/members", payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function updateOrgMember(
  id: string,
  payload: OrgPersonMutationPayload
): Promise<{
  message: string;
  member: OrgPersonItem;
  removed_cloudinary_public_ids: string[];
}> {
  const res = await apiPut<{
    message: string;
    member: OrgPersonItem;
    removed_cloudinary_public_ids: string[];
  }>(`/admin/org/members/${encodeURIComponent(id)}`, payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function deleteOrgMember(id: string): Promise<OrgDeleteResponse> {
  const res = await apiDelete<OrgDeleteResponse>(
    `/admin/org/members/${encodeURIComponent(id)}`
  );
  await purgePublicCache(["org"]);
  return res;
}

export async function createOrgContributor(
  payload: OrgPersonMutationPayload
): Promise<{
  message: string;
  contributor: OrgPersonItem;
}> {
  const res = await apiPost<{
    message: string;
    contributor: OrgPersonItem;
  }>("/admin/org/contributors", payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function updateOrgContributor(
  id: string,
  payload: OrgPersonMutationPayload
): Promise<{
  message: string;
  contributor: OrgPersonItem;
  removed_cloudinary_public_ids: string[];
}> {
  const res = await apiPut<{
    message: string;
    contributor: OrgPersonItem;
    removed_cloudinary_public_ids: string[];
  }>(`/admin/org/contributors/${encodeURIComponent(id)}`, payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function deleteOrgContributor(
  id: string
): Promise<OrgDeleteResponse> {
  const res = await apiDelete<OrgDeleteResponse>(
    `/admin/org/contributors/${encodeURIComponent(id)}`
  );
  await purgePublicCache(["org"]);
  return res;
}

export async function createOrgPartner(
  payload: OrgPartnerMutationPayload
): Promise<{
  message: string;
  partner: OrgPartnerItem;
}> {
  const res = await apiPost<{
    message: string;
    partner: OrgPartnerItem;
  }>("/admin/org/partners", payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function updateOrgPartner(
  id: string,
  payload: OrgPartnerMutationPayload
): Promise<{
  message: string;
  partner: OrgPartnerItem;
  removed_cloudinary_public_ids: string[];
}> {
  const res = await apiPut<{
    message: string;
    partner: OrgPartnerItem;
    removed_cloudinary_public_ids: string[];
  }>(`/admin/org/partners/${encodeURIComponent(id)}`, payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function deleteOrgPartner(id: string): Promise<OrgDeleteResponse> {
  const res = await apiDelete<OrgDeleteResponse>(
    `/admin/org/partners/${encodeURIComponent(id)}`
  );
  await purgePublicCache(["org"]);
  return res;
}

export function fetchAdminContributions(): Promise<{
  qrs: ContributionQr[];
  forms: ContributionForm[];
}> {
  return apiGet<{ qrs: ContributionQr[]; forms: ContributionForm[] }>(
    "/admin/org/contributions"
  );
}

export async function createContributionQr(
  payload: OrgQrMutationPayload
): Promise<{
  message: string;
  qr: ContributionQr;
}> {
  const res = await apiPost<{
    message: string;
    qr: ContributionQr;
  }>("/admin/org/contribution-qrs", payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function updateContributionQr(
  id: string,
  payload: OrgQrMutationPayload
): Promise<{
  message: string;
  qr: ContributionQr;
  removed_cloudinary_public_ids: string[];
}> {
  const res = await apiPut<{
    message: string;
    qr: ContributionQr;
    removed_cloudinary_public_ids: string[];
  }>(`/admin/org/contribution-qrs/${encodeURIComponent(id)}`, payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function deleteContributionQr(
  id: string
): Promise<OrgDeleteResponse> {
  const res = await apiDelete<OrgDeleteResponse>(
    `/admin/org/contribution-qrs/${encodeURIComponent(id)}`
  );
  await purgePublicCache(["org"]);
  return res;
}

export async function upsertContributionForm(
  payload: OrgFormUpsertPayload
): Promise<{
  message: string;
  form: ContributionForm;
}> {
  const res = await apiPut<{
    message: string;
    form: ContributionForm;
  }>("/admin/org/contribution-forms", payload);
  await purgePublicCache(["org"]);
  return res;
}

export async function deleteContributionForm(
  id: string
): Promise<OrgDeleteResponse> {
  const res = await apiDelete<OrgDeleteResponse>(
    `/admin/org/contribution-forms/${encodeURIComponent(id)}`
  );
  await purgePublicCache(["org"]);
  return res;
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
