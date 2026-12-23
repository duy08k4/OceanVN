import { apiGet, apiPatch, apiPost } from "@/src/lib/apiClient";
import { buildQueryString } from "@/src/screens/Admin/adminConfig";
import type {
  AccountStatus,
  AdminUser,
  AdminUserListItem,
  CreatableUserRole,
  UserRole,
  UserSex,
} from "@/src/types";

export interface AdminUserListParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: "all" | UserRole;
  status?: "all" | AccountStatus;
  sort?: "newest" | "oldest" | "name_asc";
}

export interface PaginatedAdminUsersResponse {
  items: AdminUserListItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export const ADMIN_USERS_QUERY_KEYS = {
  all: ["admin", "users"] as const,
  list: (params: AdminUserListParams) => ["admin", "users", "list", params] as const,
  detail: (userId: string) => ["admin", "users", "detail", userId] as const,
};

export function registerManagedAccount(payload: {
  name: string;
  email: string;
  phone?: string;
  role: CreatableUserRole;
  password: string;
  confirm_password: string;
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/auth/admin/register", payload);
}

export function fetchAdminUsers(
  params: AdminUserListParams = {}
): Promise<PaginatedAdminUsersResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    search: params.search,
    role: params.role,
    status: params.status,
    sort: params.sort,
  });
  return apiGet<PaginatedAdminUsersResponse>(`/admin/users${qs}`);
}

export async function fetchAdminUserDetail(userId: string): Promise<AdminUser> {
  const res = await apiGet<{ user: AdminUser }>(
    `/admin/users/${encodeURIComponent(userId)}`
  );
  return res.user;
}

export function updateAdminUserProfile(
  userId: string,
  payload: {
    name?: string;
    phone?: string | null;
    address?: string | null;
    sex?: UserSex | null;
  }
): Promise<{ message: string; user: AdminUser }> {
  return apiPatch<{ message: string; user: AdminUser }>(
    `/admin/users/${encodeURIComponent(userId)}`,
    payload
  );
}

export function updateAdminUserStatus(
  userId: string,
  status: AccountStatus
): Promise<{ message: string; user: AdminUser }> {
  return apiPatch<{ message: string; user: AdminUser }>(
    `/admin/users/${encodeURIComponent(userId)}/status`,
    { status }
  );
}

export function updateAdminUserRole(
  userId: string,
  role: UserRole
): Promise<{ message: string; user: AdminUser }> {
  return apiPatch<{ message: string; user: AdminUser }>(
    `/admin/users/${encodeURIComponent(userId)}/role`,
    { role }
  );
}
