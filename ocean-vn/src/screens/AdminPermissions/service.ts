import { apiGet, apiPost } from "@/src/lib/apiClient";
import type { PermissionDefinition, PermissionGroup } from "@/src/types";

export interface UserPermissionsDetail {
  user_id: string;
  group_id: string | null;
  group_name: string | null;
  group_permissions: string[];
  user_permissions: string[];
  effective_permissions: string[];
}

export const ADMIN_PERM_QUERY_KEYS = {
  groups: ["admin", "perm", "groups"] as const,
  available: ["admin", "perm", "available"] as const,
  user: (userId: string) => ["admin", "perm", "user", userId] as const,
};

export async function fetchPermissionGroups(): Promise<PermissionGroup[]> {
  const res = await apiGet<{ groups: PermissionGroup[] }>("/admin/perm/groups");
  return res.groups;
}

export async function fetchAvailablePermissions(): Promise<
  PermissionDefinition[]
> {
  const res = await apiGet<{ permissions: PermissionDefinition[] }>(
    "/admin/perm/available"
  );
  return res.permissions;
}

export function upsertPermissionGroup(payload: {
  id?: string;
  group_name: string;
  description: string | null;
  permissions: string[];
}): Promise<{ message: string; group: PermissionGroup }> {
  return apiPost<{ message: string; group: PermissionGroup }>(
    "/admin/perm/update-group",
    payload
  );
}

export function removePermissionGroup(
  id: string
): Promise<{ message: string; id: string }> {
  return apiPost<{ message: string; id: string }>("/admin/perm/remove-group", {
    id,
  });
}

export function fetchUserPermissions(
  userId: string
): Promise<UserPermissionsDetail> {
  return apiGet<UserPermissionsDetail>(
    `/admin/perm/user/${encodeURIComponent(userId)}`
  );
}

export function assignUserPermissions(payload: {
  user_id: string;
  group_id?: string | null;
  permissions?: string[];
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/admin/perm/assign", payload);
}

export function unassignUserPermissions(payload: {
  user_id: string;
  remove_group: boolean;
  permissions?: string[];
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/admin/perm/unassign", payload);
}

/**
 * Đồng bộ khác biệt nhóm quyền & danh sách quyền lẻ của một user với cặp API
 * `/admin/perm/unassign` (gỡ phần thừa/bỏ nhóm) và `/admin/perm/assign` (gắn phần mới/đổi nhóm).
 */
export async function syncUserPermissions(params: {
  userId: string;
  initialGroupId: string | null;
  draftGroupId: string | null;
  initialDirectPermissions: string[];
  draftDirectPermissions: string[];
}): Promise<void> {
  const initialSet = new Set(params.initialDirectPermissions);
  const draftSet = new Set(params.draftDirectPermissions);

  const removedPermissions = params.initialDirectPermissions.filter(
    (code) => !draftSet.has(code)
  );
  const addedPermissions = params.draftDirectPermissions.filter(
    (code) => !initialSet.has(code)
  );

  const shouldRemoveGroup =
    params.initialGroupId !== null && params.draftGroupId === null;
  const groupToAssign =
    params.draftGroupId !== null &&
    params.draftGroupId !== params.initialGroupId
      ? params.draftGroupId
      : undefined;

  if (shouldRemoveGroup || removedPermissions.length > 0) {
    await unassignUserPermissions({
      user_id: params.userId,
      remove_group: shouldRemoveGroup,
      permissions: removedPermissions.length > 0 ? removedPermissions : undefined,
    });
  }

  if (groupToAssign !== undefined || addedPermissions.length > 0) {
    await assignUserPermissions({
      user_id: params.userId,
      group_id: groupToAssign,
      permissions: addedPermissions.length > 0 ? addedPermissions : undefined,
    });
  }
}
