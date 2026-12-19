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
}

export interface AdminNavItem {
  label: string;
  href: string;
  icon: AdminNavIconKey;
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
      { label: "Sinh vật biển", href: "/admin/species", icon: "species" },
      { label: "Import từ Excel", href: "/admin/species/import", icon: "import" },
      { label: "Bài viết & Hoạt động", href: "/admin/posts", icon: "posts" },
      { label: "Tài liệu khoa học", href: "/admin/documents", icon: "documents" },
      {
        label: "Tổ chức & Đóng góp",
        href: "/admin/org",
        icon: "org",
        children: [
          { label: "Thông tin tổ chức", href: "/admin/org" },
          { label: "Thành viên nhóm", href: "/admin/org/members" },
          { label: "Cá nhân đóng góp", href: "/admin/org/contributors" },
          { label: "Đơn vị đồng hành", href: "/admin/org/partners" },
          { label: "Mã QR ủng hộ", href: "/admin/org/qrs" },
          { label: "Biểu mẫu đóng góp", href: "/admin/org/forms" },
        ],
      },
    ],
  },
  {
    title: "Hệ thống",
    items: [
      { label: "Người dùng", href: "/admin/users", icon: "users" },
      {
        label: "Phân quyền",
        href: "/admin/permissions",
        icon: "permissions",
        children: [
          { label: "Nhóm quyền", href: "/admin/permissions/groups" },
          { label: "Gán quyền tài khoản", href: "/admin/permissions/assign" },
        ],
      },
      { label: "Nhật ký thao tác", href: "/admin/audit-logs", icon: "audit" },
    ],
  },
  {
    title: "Cá nhân",
    items: [{ label: "Hồ sơ của tôi", href: "/admin/profile", icon: "profile" }],
  },
];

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
