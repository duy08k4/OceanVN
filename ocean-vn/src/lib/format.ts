/**
 * Định dạng ngày theo múi giờ Việt Nam (DD/MM/YYYY) ổn định giữa SSR và Client.
 */
export function formatDateVi(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

/**
 * Định dạng ngày giờ theo múi giờ Việt Nam (DD/MM/YYYY HH:mm).
 */
export function formatDateTimeVi(isoString: string | null): string {
  if (!isoString) return "";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

/**
 * Lấy hostname sạch (bỏ `www.`) từ URL nguồn bên ngoài.
 */
export function getExternalDomain(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

/**
 * Chuẩn hóa chuỗi tiếng Việt (bỏ dấu, chữ thường) phục vụ tìm kiếm trên UI.
 */
export function normalizeVietnameseText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}
