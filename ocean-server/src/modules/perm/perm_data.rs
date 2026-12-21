use serde::Serialize;
use utoipa::ToSchema;

#[derive(Debug, Clone, Copy, Serialize, ToSchema)]
pub struct PermissionDefinition {
    pub code: &'static str,
    pub group: &'static str,
    pub description: &'static str,
}

/// Master catalog of assignable system permissions for `Operator` accounts and permission groups.
/// `Superadmin`-only routes (`/auth/admin/register`, `/admin/perm/*`, `/admin/users/{user_id}/role`)
/// bypass permission checks automatically and are intentionally omitted here.
/// Wildcards (`*`, `<module>::*`, `<module>::<entity>::*`) are also supported by `middleware.rs`.
pub const PERMISSION_CATALOG: &[PermissionDefinition] = &[
    // Organization & Contributions
    PermissionDefinition {
        code: "org::info::update",
        group: "org",
        description: "Cập nhật thông tin tổ chức, lời ngỏ và giới thiệu",
    },
    PermissionDefinition {
        code: "org::member::create",
        group: "org",
        description: "Thêm thành viên nhóm",
    },
    PermissionDefinition {
        code: "org::member::update",
        group: "org",
        description: "Cập nhật thông tin thành viên nhóm",
    },
    PermissionDefinition {
        code: "org::member::delete",
        group: "org",
        description: "Xóa thành viên nhóm",
    },
    PermissionDefinition {
        code: "org::contributor::create",
        group: "org",
        description: "Thêm cá nhân đóng góp",
    },
    PermissionDefinition {
        code: "org::contributor::update",
        group: "org",
        description: "Cập nhật cá nhân đóng góp",
    },
    PermissionDefinition {
        code: "org::contributor::delete",
        group: "org",
        description: "Xóa cá nhân đóng góp",
    },
    PermissionDefinition {
        code: "org::partner::create",
        group: "org",
        description: "Thêm đơn vị đồng hành",
    },
    PermissionDefinition {
        code: "org::partner::update",
        group: "org",
        description: "Cập nhật đơn vị đồng hành",
    },
    PermissionDefinition {
        code: "org::partner::delete",
        group: "org",
        description: "Xóa đơn vị đồng hành",
    },
    PermissionDefinition {
        code: "org::contribution::list",
        group: "org",
        description: "Xem toàn bộ QR và form đóng góp (gồm cả bản ẩn)",
    },
    PermissionDefinition {
        code: "org::qr::create",
        group: "org",
        description: "Thêm mã QR ủng hộ",
    },
    PermissionDefinition {
        code: "org::qr::update",
        group: "org",
        description: "Cập nhật / bật tắt mã QR ủng hộ",
    },
    PermissionDefinition {
        code: "org::qr::delete",
        group: "org",
        description: "Xóa mã QR ủng hộ",
    },
    PermissionDefinition {
        code: "org::form::upsert",
        group: "org",
        description: "Tạo hoặc cập nhật form đóng góp theo loại",
    },
    PermissionDefinition {
        code: "org::form::delete",
        group: "org",
        description: "Xóa form đóng góp",
    },
    // Species
    PermissionDefinition {
        code: "species::record::create",
        group: "species",
        description: "Thêm một hồ sơ loài mới",
    },
    PermissionDefinition {
        code: "species::record::bulk_create",
        group: "species",
        description: "Thêm hàng loạt hồ sơ loài (import)",
    },
    PermissionDefinition {
        code: "species::record::update",
        group: "species",
        description: "Cập nhật một hồ sơ loài và dữ liệu con",
    },
    PermissionDefinition {
        code: "species::record::bulk_update",
        group: "species",
        description: "Cập nhật hàng loạt nhiều hồ sơ loài",
    },
    PermissionDefinition {
        code: "species::record::delete",
        group: "species",
        description: "Xóa một hồ sơ loài",
    },
    PermissionDefinition {
        code: "species::record::bulk_delete",
        group: "species",
        description: "Xóa hàng loạt hoặc thu hồi rollback hồ sơ loài",
    },
    PermissionDefinition {
        code: "species::threatened_level::create",
        group: "species",
        description: "Thêm mức độ đe dọa IUCN mới",
    },
    PermissionDefinition {
        code: "species::threatened_level::update",
        group: "species",
        description: "Cập nhật thông tin và mã màu mức đe dọa IUCN",
    },
    PermissionDefinition {
        code: "species::threatened_level::delete",
        group: "species",
        description: "Xóa mức độ đe dọa IUCN",
    },
    // Documents
    PermissionDefinition {
        code: "documents::record::create",
        group: "documents",
        description: "Thêm tài liệu tham khảo mới",
    },
    PermissionDefinition {
        code: "documents::record::update",
        group: "documents",
        description: "Cập nhật thông tin tài liệu tham khảo",
    },
    PermissionDefinition {
        code: "documents::record::delete",
        group: "documents",
        description: "Xóa tài liệu tham khảo",
    },
    // Posts / Activities
    PermissionDefinition {
        code: "posts::record::list",
        group: "posts",
        description: "Xem danh sách bài viết quản trị (gồm bản nháp và chưa xuất bản)",
    },
    PermissionDefinition {
        code: "posts::record::read",
        group: "posts",
        description: "Xem chi tiết bài viết quản trị (gồm bản nháp)",
    },
    PermissionDefinition {
        code: "posts::record::create",
        group: "posts",
        description: "Tạo bài viết mới kèm hình ảnh",
    },
    PermissionDefinition {
        code: "posts::record::update",
        group: "posts",
        description: "Chỉnh sửa bài viết và cập nhật hình ảnh",
    },
    PermissionDefinition {
        code: "posts::record::delete",
        group: "posts",
        description: "Xóa bài viết",
    },
    // Users Management
    PermissionDefinition {
        code: "users::account::list",
        group: "users",
        description: "Xem danh sách tài khoản và người dùng",
    },
    PermissionDefinition {
        code: "users::account::read",
        group: "users",
        description: "Xem chi tiết tài khoản, trạng thái và quyền người dùng",
    },
    PermissionDefinition {
        code: "users::profile::update",
        group: "users",
        description: "Cập nhật thông tin cơ bản của người dùng",
    },
    PermissionDefinition {
        code: "users::status::update",
        group: "users",
        description: "Duyệt kích hoạt, mở khóa hoặc khóa tài khoản người dùng",
    },
    // Audit Logs
    PermissionDefinition {
        code: "audit::log::list",
        group: "audit",
        description: "Xem và lọc danh sách nhật ký thao tác hệ thống",
    },
    PermissionDefinition {
        code: "audit::log::read",
        group: "audit",
        description: "Xem chi tiết một bản ghi nhật ký thao tác hệ thống",
    },
    // Media (Cloudinary Signed Upload / Delete)
    PermissionDefinition {
        code: "media::asset::sign",
        group: "media",
        description: "Xin chữ ký upload ảnh trực tiếp lên Cloudinary",
    },
    PermissionDefinition {
        code: "media::asset::delete",
        group: "media",
        description: "Xóa ảnh trên Cloudinary theo public_id",
    },
];
