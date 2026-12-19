import type { UserRole } from "@/src/types";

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
  if (role === "superadmin") return true;
  if (superadminOnly) return false;
  if (!requiredPermissions || requiredPermissions.length === 0) return true;
  return requiredPermissions.some((req) =>
    permissions.some((granted) => permissionMatches(granted, req))
  );
}
