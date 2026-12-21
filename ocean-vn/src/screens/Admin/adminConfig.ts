import { buildQueryString } from "@/src/lib/apiClient";
import { formatAdminErrorMessage } from "@/src/lib/errorMessages";
import type { PermissionModuleGroup } from "@/src/types";

export { buildQueryString, formatAdminErrorMessage };

export const PERMISSION_GROUP_LABELS: Record<PermissionModuleGroup, string> = {
  org: "Tổ chức & Đóng góp",
  species: "Sinh vật biển",
  documents: "Tài liệu khoa học",
  posts: "Bài viết & Hoạt động",
  users: "Quản lý người dùng",
  audit: "Nhật ký thao tác",
  media: "Ảnh & Cloudinary",
};

export const PERMISSION_MODULE_ORDER: PermissionModuleGroup[] = [
  "species",
  "posts",
  "documents",
  "org",
  "users",
  "audit",
  "media",
];

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "auth.login": "Đăng nhập",
  "auth.register": "Tạo tài khoản",
  "auth.verify_email": "Xác thực email",
  "auth.password.change": "Đổi mật khẩu",
  "auth.password.reset": "Đặt lại mật khẩu",
  "users.profile.update": "Cập nhật hồ sơ user",
  "users.status.update": "Đổi trạng thái tài khoản",
  "users.role.update": "Đổi vai trò tài khoản",
  "perm.group.create": "Tạo nhóm quyền",
  "perm.group.update": "Cập nhật nhóm quyền",
  "perm.group.delete": "Xóa nhóm quyền",
  "perm.user.assign": "Gán quyền cho tài khoản",
  "perm.user.unassign": "Gỡ quyền khỏi tài khoản",
  "species.create": "Thêm hồ sơ loài",
  "species.bulk_create": "Import hàng loạt loài",
  "species.update": "Cập nhật hồ sơ loài",
  "species.bulk_update": "Cập nhật hàng loạt loài",
  "species.delete": "Xóa hồ sơ loài",
  "species.bulk_delete": "Xóa hàng loạt loài",
  "species.threatened_level.create": "Thêm mức IUCN",
  "species.threatened_level.update": "Cập nhật mức IUCN",
  "species.threatened_level.delete": "Xóa mức IUCN",
  "documents.create": "Thêm tài liệu",
  "documents.update": "Cập nhật tài liệu",
  "documents.delete": "Xóa tài liệu",
  "posts.create": "Tạo bài viết",
  "posts.update": "Cập nhật bài viết",
  "posts.delete": "Xóa bài viết",
  "org.info.upsert": "Cập nhật thông tin tổ chức",
  "org.member.create": "Thêm thành viên nhóm",
  "org.member.update": "Cập nhật thành viên nhóm",
  "org.member.delete": "Xóa thành viên nhóm",
  "org.contributor.create": "Thêm cá nhân đóng góp",
  "org.contributor.update": "Cập nhật cá nhân đóng góp",
  "org.contributor.delete": "Xóa cá nhân đóng góp",
  "org.partner.create": "Thêm đơn vị đồng hành",
  "org.partner.update": "Cập nhật đơn vị đồng hành",
  "org.partner.delete": "Xóa đơn vị đồng hành",
  "org.qr.create": "Thêm mã QR đóng góp",
  "org.qr.update": "Cập nhật mã QR đóng góp",
  "org.qr.delete": "Xóa mã QR đóng góp",
  "org.form.upsert": "Cập nhật biểu mẫu đóng góp",
  "org.form.delete": "Xóa biểu mẫu đóng góp",
};
