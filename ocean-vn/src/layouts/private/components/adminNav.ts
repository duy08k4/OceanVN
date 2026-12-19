import type { UserRole } from "@/src/types";

export type AdminNavIconKey =
  | "overview"
  | "species"
  | "import"
  | "posts"
  | "documents"
  | "org"
  | "users"
  | "permissions"
  | "audit"
  | "profile";

export interface AdminNavChildItem {
  label: string;
  href: string;
  superadminOnly?: boolean;
  requiredPermissions?: string[];
}

export interface AdminNavItem {
  label: string;
  href: string;
  icon: AdminNavIconKey;
  superadminOnly?: boolean;
  requiredPermissions?: string[];
  children?: AdminNavChildItem[];
}

export interface AdminNavGroup {
  title: string;
  items: AdminNavItem[];
}

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    title: "Tổng quan",
    items: [{ label: "Bảng điều khiển", href: "/admin", icon: "overview" }],
  },
  {
    title: "Nội dung & Dữ liệu",
    items: [
      {
        label: "Sinh vật biển",
        href: "/admin/species",
        icon: "species",
        requiredPermissions: [
          "species::record::create",
          "species::record::bulk_create",
          "species::record::update",
          "species::record::bulk_update",
          "species::record::delete",
          "species::record::bulk_delete",
        ],
      },
      {
        label: "Import từ Excel",
        href: "/admin/species/import",
        icon: "import",
        requiredPermissions: [
          "species::record::bulk_create",
          "species::record::create",
        ],
      },
      {
        label: "Bài viết & Hoạt động",
        href: "/admin/posts",
        icon: "posts",
        requiredPermissions: [
          "posts::record::list",
          "posts::record::read",
          "posts::record::create",
          "posts::record::update",
          "posts::record::delete",
        ],
      },
      {
        label: "Tài liệu khoa học",
        href: "/admin/documents",
        icon: "documents",
        requiredPermissions: [
          "documents::record::create",
          "documents::record::update",
          "documents::record::delete",
        ],
      },
      {
        label: "Tổ chức & Đóng góp",
        href: "/admin/org",
        icon: "org",
        children: [
          {
            label: "Thông tin tổ chức",
            href: "/admin/org",
            requiredPermissions: ["org::info::update"],
          },
          {
            label: "Thành viên nhóm",
            href: "/admin/org/members",
            requiredPermissions: [
              "org::member::create",
              "org::member::update",
              "org::member::delete",
            ],
          },
          {
            label: "Cá nhân đóng góp",
            href: "/admin/org/contributors",
            requiredPermissions: [
              "org::contributor::create",
              "org::contributor::update",
              "org::contributor::delete",
            ],
          },
          {
            label: "Đơn vị đồng hành",
            href: "/admin/org/partners",
            requiredPermissions: [
              "org::partner::create",
              "org::partner::update",
              "org::partner::delete",
            ],
          },
          {
            label: "Mã QR ủng hộ",
            href: "/admin/org/qrs",
            requiredPermissions: [
              "org::contribution::list",
              "org::qr::create",
              "org::qr::update",
              "org::qr::delete",
            ],
          },
          {
            label: "Biểu mẫu đóng góp",
            href: "/admin/org/forms",
            requiredPermissions: [
              "org::contribution::list",
              "org::form::upsert",
              "org::form::delete",
            ],
          },
        ],
      },
    ],
  },
  {
    title: "Hệ thống",
    items: [
      {
        label: "Người dùng",
        href: "/admin/users",
        icon: "users",
        requiredPermissions: [
          "users::account::list",
          "users::account::read",
          "users::profile::update",
          "users::status::update",
        ],
      },
      {
        label: "Phân quyền",
        href: "/admin/permissions",
        icon: "permissions",
        superadminOnly: true,
        children: [
          { label: "Nhóm quyền", href: "/admin/permissions/groups" },
          { label: "Gán quyền tài khoản", href: "/admin/permissions/assign" },
        ],
      },
      {
        label: "Nhật ký thao tác",
        href: "/admin/audit-logs",
        icon: "audit",
        requiredPermissions: ["audit::log::list", "audit::log::read"],
      },
    ],
  },
  {
    title: "Cá nhân",
    items: [{ label: "Hồ sơ của tôi", href: "/admin/profile", icon: "profile" }],
  },
];

function permissionMatches(granted: string, required: string): boolean {
  if (granted === "*" || granted === required) return true;
  if (granted.endsWith(":*") || granted.endsWith(".*")) {
    return required.startsWith(granted.slice(0, -1));
  }
  return false;
}

function canAccessItem(
  role: UserRole | null,
  permissions: string[],
  superadminOnly?: boolean,
  requiredPermissions?: string[]
): boolean {
  if (role === "superadmin") return true;
  if (superadminOnly) return false;
  if (!requiredPermissions || requiredPermissions.length === 0) return true;
  return requiredPermissions.some((req) =>
    permissions.some((granted) => permissionMatches(granted, req))
  );
}

export function filterAdminNavGroups(
  role: UserRole | null,
  permissions: string[]
): AdminNavGroup[] {
  return ADMIN_NAV_GROUPS.map((group) => {
    const items = group.items
      .map<AdminNavItem | null>((item) => {
        if (
          !canAccessItem(
            role,
            permissions,
            item.superadminOnly,
            item.requiredPermissions
          )
        ) {
          return null;
        }

        if (item.children?.length) {
          const visibleChildren = item.children.filter((child) =>
            canAccessItem(
              role,
              permissions,
              child.superadminOnly,
              child.requiredPermissions
            )
          );
          if (visibleChildren.length === 0) return null;
          return { ...item, children: visibleChildren };
        }

        return item;
      })
      .filter((item): item is AdminNavItem => item !== null);

    return { ...group, items };
  }).filter((group) => group.items.length > 0);
}

const ROUTE_BREADCRUMBS: Record<string, string[]> = {
  "/admin": ["Bảng điều khiển"],
  "/admin/species": ["Sinh vật biển"],
  "/admin/species/import": ["Sinh vật biển", "Import từ Excel"],
  "/admin/posts": ["Bài viết & Hoạt động"],
  "/admin/documents": ["Tài liệu khoa học"],
  "/admin/org": ["Tổ chức & Đóng góp", "Thông tin tổ chức"],
  "/admin/org/members": ["Tổ chức & Đóng góp", "Thành viên nhóm"],
  "/admin/org/contributors": ["Tổ chức & Đóng góp", "Cá nhân đóng góp"],
  "/admin/org/partners": ["Tổ chức & Đóng góp", "Đơn vị đồng hành"],
  "/admin/org/qrs": ["Tổ chức & Đóng góp", "Mã QR ủng hộ"],
  "/admin/org/forms": ["Tổ chức & Đóng góp", "Biểu mẫu đóng góp"],
  "/admin/users": ["Người dùng"],
  "/admin/permissions": ["Phân quyền", "Nhóm quyền"],
  "/admin/permissions/groups": ["Phân quyền", "Nhóm quyền"],
  "/admin/permissions/assign": ["Phân quyền", "Gán quyền tài khoản"],
  "/admin/audit-logs": ["Nhật ký thao tác"],
  "/admin/profile": ["Hồ sơ của tôi"],
};

export function getAdminBreadcrumbs(pathname: string): string[] {
  if (ROUTE_BREADCRUMBS[pathname]) return ROUTE_BREADCRUMBS[pathname];
  const matched = Object.keys(ROUTE_BREADCRUMBS)
    .filter((key) => key !== "/admin" && pathname.startsWith(`${key}/`))
    .sort((a, b) => b.length - a.length)[0];
  return matched ? ROUTE_BREADCRUMBS[matched] : ["Quản trị"];
}
