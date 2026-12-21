import { apiGet } from "@/src/lib/apiClient";
import { fetchAuditLogs } from "@/src/screens/AdminAuditLogs/service";
import { fetchAdminDocuments } from "@/src/screens/AdminDocuments/service";
import { fetchPermissionGroups } from "@/src/screens/AdminPermissions/service";
import {
  fetchAdminPosts,
  type PaginatedAdminPostsResponse,
} from "@/src/screens/AdminPosts/service";
import { fetchPublicSpeciesSummary } from "@/src/screens/Species/service";
import { fetchAdminUsers } from "@/src/screens/AdminUsers/service";

export const ADMIN_DASHBOARD_QUERY_KEYS = {
  speciesSummary: ["admin", "dashboard", "species"] as const,
  documentsSummary: ["admin", "dashboard", "documents"] as const,
  postsSummary: (canListAdminPosts: boolean) =>
    ["admin", "dashboard", "posts", canListAdminPosts] as const,
  usersSummary: ["admin", "dashboard", "users"] as const,
  auditRecent: ["admin", "dashboard", "audit"] as const,
  permissionGroupsCount: ["admin", "dashboard", "perm-groups"] as const,
};

export async function fetchDashboardSpeciesCount(): Promise<number> {
  const res = await fetchPublicSpeciesSummary({ auth: true });
  return res.species_total;
}

export async function fetchDashboardDocumentsCount(): Promise<number> {
  const res = await fetchAdminDocuments({ page: 1, limit: 1 });
  return res.total;
}

export async function fetchDashboardPostsSummary(
  canListAdminPosts: boolean
): Promise<{
  total: number;
  unpublishedCount: number | null;
}> {
  if (canListAdminPosts) {
    const [allRes, unpublishedRes] = await Promise.all([
      fetchAdminPosts({ page: 1, limit: 1 }),
      fetchAdminPosts({ page: 1, limit: 1, published_status: "unpublished" }),
    ]);
    return {
      total: allRes.total,
      unpublishedCount: unpublishedRes.total,
    };
  }

  const publicRes = await apiGet<PaginatedAdminPostsResponse>(
    "/posts?page=1&limit=1"
  );
  return {
    total: publicRes.total,
    unpublishedCount: null,
  };
}

export async function fetchDashboardUsersSummary() {
  const [recentRes, activeRes, pendingRes] = await Promise.all([
    fetchAdminUsers({ page: 1, limit: 4, sort: "newest" }),
    fetchAdminUsers({ page: 1, limit: 1, status: "active" }),
    fetchAdminUsers({ page: 1, limit: 1, status: "pending_verification" }),
  ]);
  return {
    total: recentRes.total,
    activeCount: activeRes.total,
    pendingCount: pendingRes.total,
    recentUsers: recentRes.items,
  };
}

export async function fetchDashboardRecentAuditLogs() {
  const res = await fetchAuditLogs({ page: 1, limit: 6, sort: "desc" });
  return res.items;
}

export async function fetchDashboardPermissionGroupsCount(): Promise<number> {
  const groups = await fetchPermissionGroups();
  return groups.length;
}
