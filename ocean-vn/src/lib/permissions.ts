import type { CreatableUserRole, UserRole } from "@/src/types";

export interface RoleDefinition {
  label: string;
  shortLabel: string;
  description: string;
  rank: number;
  dotClassName: string;
  textClassName: string;
  fullAccess: boolean;
  adminAccess: boolean;
}

export const USER_ROLE_ORDER: readonly UserRole[] = [
  "lead_developer",
  "superadmin",
  "developer",
  "operator",
  "member",
  "user",
];

export const ASSIGNABLE_USER_ROLES: readonly CreatableUserRole[] = [
  "superadmin",
  "developer",
  "operator",
  "member",
  "user",
];

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  lead_developer: {
    label: "Lead Developer (Dev chính)",
    shortLabel: "Lead Dev",
    description:
      "Vai trò kỹ thuật cao nhất, có toàn quyền hệ thống và quản lý cả Superadmin. Không thể tạo mới, khóa hoặc hạ quyền từ tài khoản cấp dưới.",
    rank: 5,
    dotClassName: "bg-brand-coral",
    textClassName: "text-foreground",
    fullAccess: true,
    adminAccess: true,
  },
  superadmin: {
    label: "Superadmin (Quản trị viên)",
    shortLabel: "Superadmin",
    description:
      "Toàn quyền vận hành hệ thống, tạo tài khoản, gán quyền và quản lý Developer, Operator, Member, User. Không thể chỉnh sửa hay khóa Lead Developer.",
    rank: 4,
    dotClassName: "bg-status-warning",
    textClassName: "text-foreground",
    fullAccess: true,
    adminAccess: true,
  },
  developer: {
    label: "Developer (Lập trình viên)",
    shortLabel: "Developer",
    description:
      "Truy cập được cổng /admin theo nhóm quyền hoặc mã quyền do Lead Developer / Superadmin cấp. Không tự phân quyền hay tác động lên Superadmin.",
    rank: 3,
    dotClassName: "bg-status-safe",
    textClassName: "text-foreground",
    fullAccess: false,
    adminAccess: true,
  },
  operator: {
    label: "Operator (Quản lý)",
    shortLabel: "Operator",
    description:
      "Quản lý và điều phối dữ liệu nghiệp vụ trên cổng quản trị theo đúng phạm vi nhóm quyền được phân công.",
    rank: 2,
    dotClassName: "bg-brand-sky",
    textClassName: "text-foreground",
    fullAccess: false,
    adminAccess: true,
  },
  member: {
    label: "Member (Thành viên)",
    shortLabel: "Member",
    description:
      "Thành viên nội bộ SVBVN. Được phép vào cổng /admin nhưng chỉ xem và thao tác những mục đã được gán quyền cụ thể.",
    rank: 1,
    dotClassName: "bg-brand-steel",
    textClassName: "text-foreground-secondary",
    fullAccess: false,
    adminAccess: true,
  },
  user: {
    label: "User (Người dùng)",
    shortLabel: "User",
    description:
      "Tài khoản người dùng cộng đồng ở trang công khai, không có quyền đăng nhập vào cổng quản trị /admin.",
    rank: 0,
    dotClassName: "bg-foreground-subtle",
    textClassName: "text-foreground-muted",
    fullAccess: false,
    adminAccess: false,
  },
};

export function isFullAccessRole(role: UserRole | null): boolean {
  return role !== null && ROLE_DEFINITIONS[role].fullAccess;
}

export function canAccessAdminPortal(role: UserRole | null): boolean {
  return role !== null && ROLE_DEFINITIONS[role].adminAccess;
}

export function getRoleRank(role: UserRole | null): number {
  return role ? ROLE_DEFINITIONS[role].rank : -1;
}

export function canManageTargetAccount(
  actorRole: UserRole | null,
  targetRole: UserRole | null
): boolean {
  if (!actorRole) return false;
  if (targetRole === "lead_developer") {
    return actorRole === "lead_developer";
  }
  if (targetRole === "superadmin") {
    return isFullAccessRole(actorRole);
  }
  if (isFullAccessRole(actorRole)) {
    return true;
  }
  return getRoleRank(actorRole) >= getRoleRank(targetRole);
}

export function getCreatableRoles(actorRole: UserRole | null): CreatableUserRole[] {
  if (actorRole === "lead_developer") {
    return ["superadmin", "developer", "operator", "member", "user"];
  }
  if (actorRole === "superadmin") {
    return ["developer", "operator", "member", "user"];
  }
  return [];
}

export function permissionMatches(granted: string, required: string): boolean {
  if (granted === "*" || granted === required) return true;
  if (granted.endsWith(":*") || granted.endsWith(".*")) {
    return required.startsWith(granted.slice(0, -1));
  }
  return false;
}

export function hasAnyPermission(
  role: UserRole | null,
  permissions: string[],
  requiredPermissions?: string[],
  superadminOnly?: boolean
): boolean {
  if (isFullAccessRole(role)) return true;
  if (superadminOnly) return false;
  if (!requiredPermissions || requiredPermissions.length === 0) return true;
  return requiredPermissions.some((req) =>
    permissions.some((granted) => permissionMatches(granted, req))
  );
}
