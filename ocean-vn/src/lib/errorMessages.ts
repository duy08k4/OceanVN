import { ApiError } from "./apiClient";

const VIETNAMESE_CHAR_REGEX =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;

const NETWORK_ERROR_PATTERNS = [
  "failed to fetch",
  "load failed",
  "networkerror",
  "network error",
  "fetch failed",
  "the internet connection appears to be offline",
  "err_network",
  "econnrefused",
  "enotfound",
  "etimedout",
];

const SERVER_ERROR_TRANSLATIONS: Record<string, string> = {
  // Hệ thống, phiên & phân quyền
  "Internal server error":
    "Hệ thống máy chủ đang gặp sự cố. Vui lòng thử lại sau ít phút.",
  "Missing or invalid Authorization header":
    "Phiên đăng nhập chưa có hoặc đã hết hạn. Vui lòng đăng nhập lại.",
  "Missing or invalid session":
    "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  "Invalid or expired token":
    "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
  "Too many requests. Please slow down and try again shortly.":
    "Bạn đang gửi yêu cầu quá nhanh. Vui lòng đợi ít giây rồi thử lại.",
  "Forbidden origin":
    "Yêu cầu không hợp lệ do sai nguồn truy cập. Vui lòng tải lại trang.",
  "Insufficient permissions":
    "Tài khoản không có đủ quyền thực hiện thao tác này.",
  "Insufficient role permissions":
    "Vai trò tài khoản không được phép thực hiện thao tác này.",
  "Password change required before accessing this resource":
    "Vui lòng đổi mật khẩu lần đầu trước khi sử dụng chức năng này.",
  "Password change required before updating profile":
    "Vui lòng đổi mật khẩu lần đầu trước khi cập nhật hồ sơ.",

  // Tài khoản & Nhóm quyền
  "Account is blocked": "Tài khoản đã bị khóa.",
  "Account is pending verification":
    "Tài khoản đang chờ xác thực email.",
  "User not found": "Không tìm thấy tài khoản người dùng.",
  "Target status must be active or blocked":
    "Trạng thái tài khoản chỉ có thể là hoạt động hoặc đã khóa.",
  "Permission group name already exists": "Tên nhóm quyền đã tồn tại.",
  "Permission group not found": "Không tìm thấy nhóm quyền.",
  "Group name is required": "Vui lòng nhập tên nhóm quyền.",
  "You cannot change your own role":
    "Không thể tự thay đổi vai trò của chính mình.",
  "You cannot block or change your own status":
    "Không thể tự khóa hoặc thay đổi trạng thái tài khoản của chính mình.",
  "Only superadmin can manage superadmin accounts":
    "Chỉ Lead Developer hoặc Superadmin mới được chỉnh sửa tài khoản Superadmin.",
  "Only superadmin can assign superadmin role":
    "Chỉ Lead Developer hoặc Superadmin mới được gán vai trò Superadmin.",
  "Only lead developer can modify a lead developer account":
    "Chỉ Lead Developer mới có quyền tác động lên tài khoản Lead Developer.",
  "Lead developer role cannot be assigned through the admin API":
    "Không thể gán vai trò Lead Developer từ giao diện quản trị.",
  "Only lead developer or superadmin can modify or assign a superadmin account":
    "Chỉ Lead Developer hoặc Superadmin mới được chỉnh sửa hoặc gán vai trò Superadmin.",
  "Cannot modify a user with a higher role":
    "Bạn không có quyền thao tác lên tài khoản có vai trò cao hơn.",
  "Cannot assign a role higher than your own":
    "Bạn không thể gán vai trò cao hơn vai trò hiện tại của mình.",
  "Cannot assign lead_developer role during registration":
    "Không thể tạo tài khoản Lead Developer từ giao diện quản trị.",
  "Cannot assign superadmin role during registration":
    "Chỉ Lead Developer mới được tạo trực tiếp tài khoản Superadmin.",

  // Sinh vật biển & IUCN
  "Species already exists":
    "Tên khoa học của loài này đã tồn tại trên hệ thống.",
  "Species scientific name is required":
    "Tên khoa học của loài là thông tin bắt buộc.",
  "Species not found": "Không tìm thấy hồ sơ loài sinh vật này.",
  "One or more species IDs were not found":
    "Một hoặc nhiều loài đã chọn không còn tồn tại trên hệ thống.",
  "Provide at least one species to update":
    "Vui lòng chọn ít nhất một loài để cập nhật.",
  "Provide at least one species id to delete":
    "Vui lòng chọn ít nhất một loài để xóa.",
  "Batch size must be at most 100 species per request":
    "Mỗi đợt xử lý tối đa 100 loài.",
  "Invalid threatened_symbol: code does not exist":
    "Mã mức độ đe dọa IUCN không tồn tại trong danh mục.",
  "Threatened level not found":
    "Không tìm thấy mức độ đe dọa IUCN này.",
  "Threatened code already exists":
    "Mã ký hiệu IUCN này đã tồn tại trong danh mục.",
  "Threatened code is required": "Vui lòng nhập mã ký hiệu IUCN.",
  "Threatened level label is required": "Vui lòng nhập nhãn mức độ IUCN.",
  "Threatened level order must be between 0 and 100":
    "Thứ tự bậc IUCN phải nằm trong khoảng từ 0 đến 100.",
  "Cannot delete threatened level in use by species":
    "Không thể xóa mức IUCN này vì vẫn còn hồ sơ loài đang sử dụng.",
  "Threatened code may only contain ASCII letters, digits, '-' or '_'":
    "Mã IUCN chỉ được chứa chữ không dấu, số, '-' hoặc '_'.",
  "Hex color must start with # and contain 6 hexadecimal digits (e.g. #FC7F3F)":
    "Mã màu phải bắt đầu bằng # và gồm 6 ký tự thập lục phân (ví dụ: #FC7F3F).",
  "Latitude must be between -90 and 90":
    "Vĩ độ phải nằm trong khoảng từ -90 đến 90.",
  "Longitude must be between -180 and 180":
    "Kinh độ phải nằm trong khoảng từ -180 đến 180.",
  "Common name is required": "Tên thường gọi không được để trống.",
  "Reference path is required": "Nguồn tài liệu tham khảo không được để trống.",
  "Thumbnail URL is required": "Đường dẫn ảnh minh họa không được để trống.",

  // Bài viết, Tài liệu, Tổ chức & Nhật ký
  "Post not found": "Không tìm thấy bài viết này.",
  "Title is required": "Vui lòng nhập tiêu đề bài viết.",
  "Post can have at most 50 assets": "Mỗi bài viết chỉ đính kèm tối đa 50 ảnh.",
  "Asset URL is required": "Đường dẫn ảnh đính kèm không được để trống.",
  "Document not found": "Không tìm thấy tài liệu này.",
  "Document name is required": "Vui lòng nhập tên tài liệu.",
  "Document path is required": "Vui lòng nhập đường dẫn tài liệu.",
  "Release year must be at most 10 characters":
    "Năm phát hành không được vượt quá 10 ký tự.",
  "Audit log entry not found": "Không tìm thấy bản ghi nhật ký thao tác này.",
  "Member not found": "Không tìm thấy thông tin thành viên.",
  "Contributor not found": "Không tìm thấy cá nhân đóng góp này.",
  "Partner not found": "Không tìm thấy đơn vị đồng hành này.",
  "Contribution QR not found": "Không tìm thấy mã QR ủng hộ này.",
  "Contribution form not found": "Không tìm thấy biểu mẫu đóng góp này.",
  "Name is required": "Họ tên không được để trống.",
  "Partner name is required": "Tên đơn vị không được để trống.",
  "Logo URL is required": "Logo đơn vị là thông tin bắt buộc.",
  "Website URL is required": "Địa chỉ website là thông tin bắt buộc.",
  "Representative is required": "Người đại diện tài khoản là thông tin bắt buộc.",
  "Account number is required": "Số tài khoản ngân hàng là thông tin bắt buộc.",
  "Bank name is required": "Tên ngân hàng là thông tin bắt buộc.",
  "Form URL is required": "Đường dẫn biểu mẫu là thông tin bắt buộc.",

  // Media / Cloudinary
  "Cloudinary is not configured":
    "Dịch vụ lưu trữ ảnh trên máy chủ chưa được cấu hình.",
  "Provide at least one image to delete":
    "Chưa có mã ảnh nào được chọn để xóa.",
  "File size too large": "Dung lượng ảnh vượt quá giới hạn cho phép.",
  "Invalid image file": "Tệp tải lên không phải là định dạng ảnh hợp lệ.",
};

export function hasVietnameseText(value: string): boolean {
  return VIETNAMESE_CHAR_REGEX.test(value);
}

export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return true;
  }
  if (err instanceof DOMException && err.name === "AbortError") {
    return false;
  }
  if (err instanceof Error) {
    const lower = err.message.toLowerCase();
    return (
      err.name === "TypeError" && NETWORK_ERROR_PATTERNS.some((p) => lower.includes(p))
    ) || NETWORK_ERROR_PATTERNS.some((p) => lower.includes(p));
  }
  return false;
}

function translateKnownPattern(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (SERVER_ERROR_TRANSLATIONS[trimmed]) {
    return SERVER_ERROR_TRANSLATIONS[trimmed];
  }

  const itemPrefixMatch = /^Item #(\d+):\s*(.+)$/i.exec(trimmed);
  if (itemPrefixMatch) {
    const [, idx, inner] = itemPrefixMatch;
    const translatedInner =
      translateKnownPattern(inner) ??
      (hasVietnameseText(inner)
        ? inner
        : "dữ liệu không hợp lệ. Vui lòng kiểm tra lại.");
    return `Mục #${idx}: ${translatedInner}`;
  }

  const maxCharsMatch = /^(.+?) must be at most (\d+) characters$/i.exec(
    trimmed
  );
  if (maxCharsMatch) {
    const [, field, limit] = maxCharsMatch;
    const fieldLabel =
      SERVER_ERROR_TRANSLATIONS[`${field} is required`]
        ?.replace(" không được để trống.", "")
        .replace("Vui lòng nhập ", "") ?? "Giá trị nhập";
    return `${fieldLabel} vượt quá giới hạn ${limit} ký tự.`;
  }

  const requiredMatch = /^(.+?) is required$/i.exec(trimmed);
  if (requiredMatch) {
    const [, field] = requiredMatch;
    if (hasVietnameseText(field)) return `${field} là thông tin bắt buộc.`;
    return "Vui lòng điền đầy đủ các trường thông tin bắt buộc.";
  }

  if (/must be a valid http:\/\/ or https:\/\/ url/i.test(trimmed)) {
    return "Đường dẫn phải là URL hợp lệ bắt đầu bằng http:// hoặc https://.";
  }

  return null;
}

/**
 * Chuẩn hóa thông báo lỗi cho người dùng phổ thông (Public pages).
 * Tuyệt đối không hiển thị mã HTTP, lỗi tiếng Anh thô hay thuật ngữ kỹ thuật.
 */
export function formatPublicErrorMessage(
  err: unknown,
  subject = "dữ liệu"
): string {
  if (isNetworkError(err)) {
    return "Kết nối mạng đang gián đoạn hoặc không thể liên lạc tới máy chủ. Vui lòng kiểm tra Internet và thử lại.";
  }

  if (err instanceof ApiError) {
    if (err.status === 404) {
      return `Không tìm thấy ${subject} bạn đang tìm.`;
    }
    if (err.status === 429) {
      return "Bạn thao tác hơi nhanh. Vui lòng đợi vài giây rồi thử lại.";
    }
    return `Không thể tải ${subject} lúc này do hệ thống đang bận. Vui lòng thử lại sau ít phút.`;
  }

  return `Không thể tải ${subject} lúc này. Vui lòng thử lại sau ít phút.`;
}

/**
 * Chuẩn hóa thông báo lỗi cho trang Quản trị / Xác thực.
 * Luôn trả về câu tiếng Việt tự nhiên, không quăng nguyên lỗi tiếng Anh hay stack vào UI/toast.
 */
export function formatAdminErrorMessage(
  err: unknown,
  options?: {
    fallback?: string;
    translations?: Record<string, string>;
  }
): string {
  const defaultFallback =
    options?.fallback ??
    "Không thể hoàn tất thao tác lúc này. Vui lòng kiểm tra lại dữ liệu hoặc thử lại sau.";

  if (isNetworkError(err)) {
    return "Không thể kết nối tới máy chủ. Vui lòng kiểm tra đường truyền mạng và thử lại.";
  }

  if (err instanceof ApiError) {
    const custom = options?.translations?.[err.message];
    if (custom) return custom;

    const translated = translateKnownPattern(err.message);
    if (translated) return translated;

    if (err.status === 401) {
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    }
    if (err.status === 403) {
      return hasVietnameseText(err.message)
        ? err.message
        : "Tài khoản không có quyền thực hiện thao tác này.";
    }
    if (err.status === 404) {
      return "Không tìm thấy dữ liệu yêu cầu (có thể bản ghi đã bị xóa trước đó).";
    }
    if (err.status === 413) {
      return "Dữ liệu hoặc tệp tải lên vượt quá dung lượng cho phép.";
    }
    if (err.status === 429) {
      return "Thao tác quá nhanh. Vui lòng đợi vài giây rồi thử lại.";
    }
    if (err.status >= 500) {
      return "Hệ thống máy chủ đang gặp sự cố tạm thời. Vui lòng thử lại sau ít phút.";
    }

    if (hasVietnameseText(err.message)) {
      return err.message;
    }
    return defaultFallback;
  }

  if (err instanceof Error) {
    const custom = options?.translations?.[err.message];
    if (custom) return custom;

    const translated = translateKnownPattern(err.message);
    if (translated) return translated;

    if (hasVietnameseText(err.message)) {
      return err.message;
    }
    return defaultFallback;
  }

  return defaultFallback;
}
