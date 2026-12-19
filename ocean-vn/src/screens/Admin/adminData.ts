import { DEFAULT_ABOUT_DATA } from "@/src/screens/About/aboutData";
import { DEFAULT_HOME_DATA } from "@/src/screens/Home/homeData";
import type {
  AdminUser,
  AuditLogEntry,
  OrganizationInfo,
  OrgPartnerItem,
  OrgPersonItem,
  PermissionDefinition,
  PermissionGroup,
  PermissionModuleGroup,
} from "@/src/types";

export const PERMISSION_GROUP_LABELS: Record<PermissionModuleGroup, string> = {
  org: "Tổ chức & Đóng góp",
  species: "Sinh vật biển",
  documents: "Tài liệu khoa học",
  posts: "Bài viết & Hoạt động",
  users: "Quản lý người dùng",
  audit: "Nhật ký thao tác",
  media: "Ảnh & Cloudinary",
};

export const ADMIN_PERMISSION_CATALOG: PermissionDefinition[] = [
  // Tổ chức & Đóng góp
  {
    code: "org::info::update",
    group: "org",
    description: "Cập nhật thông tin tổ chức, lời ngỏ và giới thiệu",
  },
  {
    code: "org::member::create",
    group: "org",
    description: "Thêm thành viên nhóm",
  },
  {
    code: "org::member::update",
    group: "org",
    description: "Cập nhật thông tin thành viên nhóm",
  },
  {
    code: "org::member::delete",
    group: "org",
    description: "Xóa thành viên nhóm",
  },
  {
    code: "org::contributor::create",
    group: "org",
    description: "Thêm cá nhân đóng góp",
  },
  {
    code: "org::contributor::update",
    group: "org",
    description: "Cập nhật cá nhân đóng góp",
  },
  {
    code: "org::contributor::delete",
    group: "org",
    description: "Xóa cá nhân đóng góp",
  },
  {
    code: "org::partner::create",
    group: "org",
    description: "Thêm đơn vị đồng hành",
  },
  {
    code: "org::partner::update",
    group: "org",
    description: "Cập nhật đơn vị đồng hành",
  },
  {
    code: "org::partner::delete",
    group: "org",
    description: "Xóa đơn vị đồng hành",
  },
  {
    code: "org::contribution::list",
    group: "org",
    description: "Xem toàn bộ mã QR và biểu mẫu đóng góp",
  },
  {
    code: "org::qr::create",
    group: "org",
    description: "Thêm mã QR ủng hộ",
  },
  {
    code: "org::qr::update",
    group: "org",
    description: "Cập nhật hoặc bật/tắt mã QR ủng hộ",
  },
  {
    code: "org::qr::delete",
    group: "org",
    description: "Xóa mã QR ủng hộ",
  },
  {
    code: "org::form::upsert",
    group: "org",
    description: "Tạo hoặc cập nhật biểu mẫu đóng góp",
  },
  {
    code: "org::form::delete",
    group: "org",
    description: "Xóa biểu mẫu đóng góp",
  },
  // Sinh vật biển
  {
    code: "species::record::create",
    group: "species",
    description: "Thêm hồ sơ loài mới",
  },
  {
    code: "species::record::bulk_create",
    group: "species",
    description: "Import hàng loạt hồ sơ loài",
  },
  {
    code: "species::record::update",
    group: "species",
    description: "Cập nhật hồ sơ loài và dữ liệu liên quan",
  },
  {
    code: "species::record::bulk_update",
    group: "species",
    description: "Cập nhật hàng loạt nhiều hồ sơ loài",
  },
  {
    code: "species::record::delete",
    group: "species",
    description: "Xóa một hồ sơ loài",
  },
  {
    code: "species::record::bulk_delete",
    group: "species",
    description: "Xóa hàng loạt hoặc thu hồi lô import loài",
  },
  // Tài liệu khoa học
  {
    code: "documents::record::create",
    group: "documents",
    description: "Thêm tài liệu khoa học",
  },
  {
    code: "documents::record::update",
    group: "documents",
    description: "Cập nhật thông tin tài liệu",
  },
  {
    code: "documents::record::delete",
    group: "documents",
    description: "Xóa tài liệu",
  },
  // Bài viết & Hoạt động
  {
    code: "posts::record::list",
    group: "posts",
    description: "Xem danh sách bài viết gồm bản nháp và lịch đăng",
  },
  {
    code: "posts::record::read",
    group: "posts",
    description: "Xem chi tiết bài viết gồm bản nháp",
  },
  {
    code: "posts::record::create",
    group: "posts",
    description: "Tạo bài viết mới kèm hình ảnh",
  },
  {
    code: "posts::record::update",
    group: "posts",
    description: "Chỉnh sửa bài viết và cập nhật hình ảnh",
  },
  {
    code: "posts::record::delete",
    group: "posts",
    description: "Xóa bài viết",
  },
  // Người dùng
  {
    code: "users::account::list",
    group: "users",
    description: "Xem danh sách tài khoản và người dùng",
  },
  {
    code: "users::account::read",
    group: "users",
    description: "Xem chi tiết tài khoản, trạng thái và quyền",
  },
  {
    code: "users::profile::update",
    group: "users",
    description: "Cập nhật thông tin cá nhân của người dùng",
  },
  {
    code: "users::status::update",
    group: "users",
    description: "Kích hoạt, mở khóa hoặc khóa tài khoản",
  },
  // Nhật ký thao tác
  {
    code: "audit::log::list",
    group: "audit",
    description: "Xem và lọc nhật ký thao tác hệ thống",
  },
  {
    code: "audit::log::read",
    group: "audit",
    description: "Xem chi tiết một bản ghi nhật ký",
  },
  // Ảnh & Cloudinary
  {
    code: "media::asset::sign",
    group: "media",
    description: "Xin chữ ký upload ảnh trực tiếp lên Cloudinary",
  },
  {
    code: "media::asset::delete",
    group: "media",
    description: "Xóa ảnh trên Cloudinary theo public_id",
  },
];

export const MOCK_PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: "550e8400-e29b-41d4-a716-446655440101",
    group_name: "Bien tap vien Loai",
    description:
      "Thêm, sửa và import hàng loạt dữ liệu sinh vật biển kèm ảnh thực địa.",
    permissions: [
      "species::record::create",
      "species::record::bulk_create",
      "species::record::update",
      "species::record::bulk_update",
      "species::record::bulk_delete",
    ],
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440102",
    group_name: "Bien tap Bai viet va Tai lieu",
    description:
      "Quản lý bản nháp, bài viết hoạt động và danh mục tài liệu khoa học.",
    permissions: ["posts::*", "documents::*"],
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440103",
    group_name: "Quan tri To chuc va Dong gop",
    description:
      "Cập nhật thông tin tổ chức, thành viên, đơn vị đồng hành, QR và biểu mẫu.",
    permissions: ["org::*"],
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440104",
    group_name: "Dieu phoi Tai khoan va Nhat ky",
    description: "Theo dõi tài khoản cộng tác viên và rà soát nhật ký thay đổi.",
    permissions: [
      "users::account::list",
      "users::account::read",
      "users::status::update",
      "audit::log::list",
      "audit::log::read",
    ],
  },
];

export const MOCK_ADMIN_USERS: AdminUser[] = [
  {
    id: "550e8400-e29b-41d4-a716-446655440001",
    account_id: "550e8400-e29b-41d4-a716-446655441001",
    name: "Nguyễn Minh Anh",
    email: "minhanh@oceanvn.org",
    phone: "0912345678",
    address: "Nha Trang, Khánh Hòa",
    sex: "female",
    role: "superadmin",
    account_status: "active",
    permission_group_id: null,
    permission_group_name: null,
    direct_permissions: ["*"],
    last_login_at: "2026-12-19T14:55:00Z",
    failed_login_attempts: 0,
    created_at: "2026-11-01T08:00:00Z",
    updated_at: "2026-12-19T14:55:00Z",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440002",
    account_id: "550e8400-e29b-41d4-a716-446655441002",
    name: "Trần Quốc Bảo",
    email: "quocbao@oceanvn.org",
    phone: "0987654321",
    address: "Quận 5, TP. Hồ Chí Minh",
    sex: "male",
    role: "operator",
    account_status: "active",
    permission_group_id: "550e8400-e29b-41d4-a716-446655440101",
    permission_group_name: "Bien tap vien Loai",
    direct_permissions: ["documents::record::create"],
    last_login_at: "2026-12-19T10:20:00Z",
    failed_login_attempts: 0,
    created_at: "2026-11-05T09:15:00Z",
    updated_at: "2026-12-18T17:30:00Z",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440003",
    account_id: "550e8400-e29b-41d4-a716-446655441003",
    name: "Lê Thu Hà",
    email: "thuha@oceanvn.org",
    phone: "0905112233",
    address: "Sơn Trà, Đà Nẵng",
    sex: "female",
    role: "operator",
    account_status: "active",
    permission_group_id: "550e8400-e29b-41d4-a716-446655440102",
    permission_group_name: "Bien tap Bai viet va Tai lieu",
    direct_permissions: ["org::info::update"],
    last_login_at: "2026-12-18T21:10:00Z",
    failed_login_attempts: 0,
    created_at: "2026-11-12T14:00:00Z",
    updated_at: "2026-12-18T21:10:00Z",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440004",
    account_id: "550e8400-e29b-41d4-a716-446655441004",
    name: "Phạm Gia Huy",
    email: "giahuy@oceanvn.org",
    phone: "0934998877",
    address: "Phú Quốc, Kiên Giang",
    sex: "male",
    role: "operator",
    account_status: "pending_verification",
    permission_group_id: "550e8400-e29b-41d4-a716-446655440101",
    permission_group_name: "Bien tap vien Loai",
    direct_permissions: [],
    last_login_at: null,
    failed_login_attempts: 0,
    created_at: "2026-12-19T09:05:00Z",
    updated_at: "2026-12-19T09:05:00Z",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440005",
    account_id: "550e8400-e29b-41d4-a716-446655441005",
    name: "Đặng Hoàng Nam",
    email: "hoangnam@oceanvn.org",
    phone: "0977556644",
    address: "Vũng Tàu, Bà Rịa - Vũng Tàu",
    sex: "male",
    role: "operator",
    account_status: "blocked",
    permission_group_id: "550e8400-e29b-41d4-a716-446655440101",
    permission_group_name: "Bien tap vien Loai",
    direct_permissions: [],
    last_login_at: "2026-12-10T18:40:00Z",
    failed_login_attempts: 5,
    created_at: "2026-11-18T11:20:00Z",
    updated_at: "2026-12-15T08:45:00Z",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440006",
    account_id: "550e8400-e29b-41d4-a716-446655441006",
    name: "Bùi Khánh Linh",
    email: "khanhlinh@oceanvn.org",
    phone: null,
    address: "Cầu Giấy, Hà Nội",
    sex: "female",
    role: "operator",
    account_status: "active",
    permission_group_id: "550e8400-e29b-41d4-a716-446655440104",
    permission_group_name: "Dieu phoi Tai khoan va Nhat ky",
    direct_permissions: ["posts::record::list", "posts::record::read"],
    last_login_at: "2026-12-19T08:15:00Z",
    failed_login_attempts: 0,
    created_at: "2026-11-22T15:10:00Z",
    updated_at: "2026-12-19T08:15:00Z",
  },
  {
    id: "550e8400-e29b-41d4-a716-446655440007",
    account_id: "550e8400-e29b-41d4-a716-446655441007",
    name: "Nguyễn Văn Tùng",
    email: "tung.ctv@gmail.com",
    phone: "0918445566",
    address: "Quy Nhơn, Bình Định",
    sex: "male",
    role: "user",
    account_status: "active",
    permission_group_id: null,
    permission_group_name: null,
    direct_permissions: [],
    last_login_at: "2026-12-14T19:00:00Z",
    failed_login_attempts: 0,
    created_at: "2026-12-01T10:30:00Z",
    updated_at: "2026-12-14T19:00:00Z",
  },
];

export const MOCK_CURRENT_ADMIN: AdminUser = MOCK_ADMIN_USERS[0];

export const MOCK_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: "aud-01",
    account_id: "550e8400-e29b-41d4-a716-446655441002",
    user_id: "550e8400-e29b-41d4-a716-446655440002",
    actor_name: "Trần Quốc Bảo",
    actor_email: "quocbao@oceanvn.org",
    action: "species.bulk_create",
    target_table: "species",
    target_id: "batch-20261219-01",
    ip_address: "113.161.78.42",
    user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
    before_state: null,
    after_state: {
      inserted_count: 30,
      group: "San hô cứng",
      species_ids: ["sp-isopora-palifera", "sp-acropora-millepora"],
    },
    created_at: "2026-12-19T14:40:00Z",
  },
  {
    id: "aud-02",
    account_id: "550e8400-e29b-41d4-a716-446655441001",
    user_id: "550e8400-e29b-41d4-a716-446655440001",
    actor_name: "Nguyễn Minh Anh",
    actor_email: "minhanh@oceanvn.org",
    action: "users.status.update",
    target_table: "accounts",
    target_id: "550e8400-e29b-41d4-a716-446655441005",
    ip_address: "14.232.190.15",
    user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1",
    before_state: { status: "active", active_sessions: 2 },
    after_state: { status: "blocked", active_sessions: 0, revoked_tokens: true },
    created_at: "2026-12-19T11:25:00Z",
  },
  {
    id: "aud-03",
    account_id: "550e8400-e29b-41d4-a716-446655441003",
    user_id: "550e8400-e29b-41d4-a716-446655440003",
    actor_name: "Lê Thu Hà",
    actor_email: "thuha@oceanvn.org",
    action: "posts.update",
    target_table: "posts",
    target_id: "post-01",
    ip_address: "171.244.18.90",
    user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/133.0",
    before_state: {
      post_type: "draft",
      published_at: null,
      assets_count: 2,
    },
    after_state: {
      post_type: "activity",
      published_at: "2026-12-01T08:30:00Z",
      assets_count: 4,
    },
    created_at: "2026-12-18T19:12:00Z",
  },
  {
    id: "aud-04",
    account_id: "550e8400-e29b-41d4-a716-446655441002",
    user_id: "550e8400-e29b-41d4-a716-446655440002",
    actor_name: "Trần Quốc Bảo",
    actor_email: "quocbao@oceanvn.org",
    action: "species.update",
    target_table: "species",
    target_id: "sp-hippocampus-kuda",
    ip_address: "113.161.78.42",
    user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0",
    before_state: {
      threatened_symbol: "DD",
      habitat: null,
      vietnam_distribution: null,
    },
    after_state: {
      threatened_symbol: "VU",
      habitat: "Thảm cỏ biển, rừng ngập mặn và rạn nông ven bờ 1-20 m.",
      vietnam_distribution: "Quảng Ninh đến Kiên Giang (Nha Trang, Phú Quốc).",
    },
    created_at: "2026-12-18T16:05:00Z",
  },
  {
    id: "aud-05",
    account_id: "550e8400-e29b-41d4-a716-446655441001",
    user_id: "550e8400-e29b-41d4-a716-446655440001",
    actor_name: "Nguyễn Minh Anh",
    actor_email: "minhanh@oceanvn.org",
    action: "perm.user.assign",
    target_table: "user_permissions",
    target_id: "550e8400-e29b-41d4-a716-446655440006",
    ip_address: "14.232.190.15",
    user_agent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1",
    before_state: { group_id: null, permissions: [] },
    after_state: {
      group_id: "550e8400-e29b-41d4-a716-446655440104",
      permissions: ["posts::record::list", "posts::record::read"],
    },
    created_at: "2026-12-18T11:08:00Z",
  },
  {
    id: "aud-06",
    account_id: "550e8400-e29b-41d4-a716-446655441003",
    user_id: "550e8400-e29b-41d4-a716-446655440003",
    actor_name: "Lê Thu Hà",
    actor_email: "thuha@oceanvn.org",
    action: "documents.create",
    target_table: "documents",
    target_id: "doc-01",
    ip_address: "171.244.18.90",
    user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/133.0",
    before_state: null,
    after_state: {
      name: "Đa dạng thành phần loài cá rạn san hô vùng biển Vịnh Nha Trang",
      release_year: "2025",
      locality: "Vịnh Nha Trang",
    },
    created_at: "2026-12-17T15:30:00Z",
  },
  {
    id: "aud-07",
    account_id: "550e8400-e29b-41d4-a716-446655441003",
    user_id: "550e8400-e29b-41d4-a716-446655440003",
    actor_name: "Lê Thu Hà",
    actor_email: "thuha@oceanvn.org",
    action: "org.qr.delete",
    target_table: "contribution_qrs",
    target_id: "qr-legacy-01",
    ip_address: "171.244.18.90",
    user_agent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Firefox/133.0",
    before_state: {
      bank_name: "Techcombank",
      account_number: "1900112233",
      is_active: false,
    },
    after_state: null,
    created_at: "2026-12-16T10:15:00Z",
  },
];

export const MOCK_ORGANIZATION_INFO: OrganizationInfo = {
  id: "org-01",
  name: DEFAULT_ABOUT_DATA.subtitle,
  foreword: DEFAULT_HOME_DATA.foreword.paragraphs.join("\n\n"),
  introduction: DEFAULT_ABOUT_DATA.introParagraphs.join("\n\n"),
};

export const MOCK_ORG_MEMBERS: OrgPersonItem[] = DEFAULT_ABOUT_DATA.members.map(
  (m) => ({
    id: m.id,
    name: m.name,
    thumbnail: m.avatarUrl ?? null,
    affiliation: m.affiliation,
    description: null,
  })
);

export const MOCK_ORG_CONTRIBUTORS: OrgPersonItem[] = [
  {
    id: "contrib-01",
    name: "TS. Hoàng Xuân Bền",
    thumbnail: null,
    affiliation: "Viện Hải dương học Nha Trang",
    description: "Cố vấn định danh nhóm san hô cứng (Scleractinia).",
  },
  {
    id: "contrib-02",
    name: "Nguyễn Hải Đăng",
    thumbnail: null,
    affiliation: "Nhiếp ảnh gia dưới nước",
    description: "Đóng góp hơn 140 ảnh thực địa vùng biển Ninh Thuận và Côn Đảo.",
  },
  {
    id: "contrib-03",
    name: "CLB Sinh học Biển KHTN",
    thumbnail: null,
    affiliation: "Đại học Khoa học Tự nhiên TP.HCM",
    description: "Hỗ trợ chuẩn hóa danh pháp tiếng Việt và tọa độ khảo sát.",
  },
];

export const MOCK_ORG_PARTNERS: OrgPartnerItem[] = DEFAULT_HOME_DATA.partners.map(
  (p) => ({
    id: p.id,
    name: p.name,
    logo_url: p.logoUrl ?? "/OceanVN.png",
    website_url: p.websiteUrl,
  })
);
