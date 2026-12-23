export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 20;
export const MAX_GROUP_NAME_CHARS = 100;
export const MAX_GROUP_DESCRIPTION_CHARS = 300;

export function validateEmailFormat(email: string): string | null {
  const trimmed = email.trim();
  if (!trimmed) return "Vui lòng nhập địa chỉ email.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return "Email chưa đúng định dạng.";
  }
  return null;
}

/**
 * Khớp kiểm tra mật khẩu trên ocean-server:
 * 8-20 ký tự, tối thiểu 1 chữ hoa, 1 chữ số và 1 ký tự đặc biệt.
 */
export function validatePasswordStrength(password: string): string | null {
  if (!password) return "Vui lòng nhập mật khẩu.";
  const chars = Array.from(password);
  if (chars.length < MIN_PASSWORD_LENGTH || chars.length > MAX_PASSWORD_LENGTH) {
    return `Mật khẩu cần dài từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự.`;
  }

  let hasUppercase = false;
  let hasDigit = false;
  let hasSpecial = false;

  for (const ch of chars) {
    if (ch !== ch.toLowerCase() && ch === ch.toUpperCase()) {
      hasUppercase = true;
    } else if (/^[0-9]$/.test(ch)) {
      hasDigit = true;
    } else if (/^[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]$/.test(ch)) {
      hasSpecial = true;
    }
  }

  if (!hasUppercase || !hasDigit || !hasSpecial) {
    return "Mật khẩu phải gồm ít nhất 1 chữ in hoa, 1 chữ số và 1 ký tự đặc biệt.";
  }

  return null;
}

const PASSWORD_UPPERCASE = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const PASSWORD_LOWERCASE = "abcdefghijkmnopqrstuvwxyz";
const PASSWORD_DIGITS = "23456789";
const PASSWORD_SPECIALS = "!@#$%^&*-_+=?";
const PASSWORD_POOL =
  PASSWORD_UPPERCASE + PASSWORD_LOWERCASE + PASSWORD_DIGITS + PASSWORD_SPECIALS;

function randomIndex(maxExclusive: number): number {
  if (typeof globalThis.crypto?.getRandomValues === "function") {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

/**
 * Sinh mật khẩu khởi tạo ngẫu nhiên đáp ứng `validatePasswordStrength` (12 ký tự).
 */
export function generateStrongInitialPassword(length = 12): string {
  const safeLength = Math.min(
    MAX_PASSWORD_LENGTH,
    Math.max(MIN_PASSWORD_LENGTH, length)
  );
  const chars = [
    PASSWORD_UPPERCASE[randomIndex(PASSWORD_UPPERCASE.length)],
    PASSWORD_LOWERCASE[randomIndex(PASSWORD_LOWERCASE.length)],
    PASSWORD_DIGITS[randomIndex(PASSWORD_DIGITS.length)],
    PASSWORD_SPECIALS[randomIndex(PASSWORD_SPECIALS.length)],
  ];

  while (chars.length < safeLength) {
    chars.push(PASSWORD_POOL[randomIndex(PASSWORD_POOL.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

/**
 * Khớp validate_group_name & validate_description của perm/service.rs:
 * tên nhóm tối đa 100 ký tự, chỉ chữ/số/khoảng trắng; mô tả tối đa 300 ký tự.
 */
export function validatePermissionGroupInput(
  groupName: string,
  description: string | null
): string | null {
  const trimmedName = groupName.trim();
  if (!trimmedName) return "Tên nhóm quyền không được để trống.";
  if (Array.from(trimmedName).length > MAX_GROUP_NAME_CHARS) {
    return `Tên nhóm quyền tối đa ${MAX_GROUP_NAME_CHARS} ký tự.`;
  }
  if (!/^[\p{L}\p{N}\s]+$/u.test(trimmedName)) {
    return "Tên nhóm quyền không được chứa ký tự đặc biệt.";
  }
  if (description && Array.from(description.trim()).length > MAX_GROUP_DESCRIPTION_CHARS) {
    return `Mô tả nhóm tối đa ${MAX_GROUP_DESCRIPTION_CHARS} ký tự.`;
  }
  return null;
}

export function mergeEffectivePermissions(
  groupPermissions: string[],
  directPermissions: string[]
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const perm of [...groupPermissions, ...directPermissions]) {
    const trimmed = perm.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }

  return result;
}
