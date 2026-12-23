import { apiPost, clearAccessToken } from "@/src/lib/apiClient";
import { formatAdminErrorMessage } from "@/src/lib/errorMessages";

const AUTH_ERROR_TRANSLATIONS: Record<string, string> = {
  "Invalid email or password": "Email hoặc mật khẩu chưa chính xác.",
  "Account is pending verification":
    "Tài khoản đang chờ xác thực email. Vui lòng nhập mã OTP để kích hoạt trước khi đăng nhập.",
  "Account is blocked": "Tài khoản đã bị khóa. Vui lòng liên hệ Superadmin.",
  "Account is temporarily locked. Try again later":
    "Tài khoản tạm khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau.",
  "Invalid or expired verification code":
    "Mã OTP xác thực không đúng hoặc đã hết hạn.",
  "Email is already verified": "Email này đã được xác thực trước đó.",
  "Invalid or expired reset code":
    "Mã OTP đặt lại mật khẩu không đúng hoặc đã hết hạn.",
  "Please wait 60 seconds before requesting a new code":
    "Vui lòng đợi 60 giây trước khi yêu cầu mã mới.",
  "Current password is incorrect": "Mật khẩu hiện tại chưa chính xác.",
  "New password must be different from current password":
    "Mật khẩu mới phải khác mật khẩu hiện tại.",
  "Weak password or passwords do not match":
    "Mật khẩu chưa đạt yêu cầu bảo mật hoặc xác nhận chưa khớp.",
  "Weak password": "Mật khẩu chưa đạt yêu cầu bảo mật hoặc xác nhận chưa khớp.",
  "Email already exists": "Email này đã tồn tại trên hệ thống.",
  "Email or phone already exists": "Email hoặc số điện thoại đã tồn tại.",
  "Cannot assign lead_developer role during registration":
    "Không thể tạo tài khoản Lead Developer từ giao diện quản trị.",
  "Cannot assign superadmin role during registration":
    "Chỉ Lead Developer mới được tạo trực tiếp tài khoản Superadmin.",
  "Password change required before accessing this resource":
    "Vui lòng đổi mật khẩu lần đầu trước khi tiếp tục sử dụng hệ thống.",
  "Password change required before updating profile":
    "Vui lòng đổi mật khẩu lần đầu trước khi cập nhật hồ sơ.",
};

export function formatAuthErrorMessage(err: unknown): string {
  return formatAdminErrorMessage(err, {
    translations: AUTH_ERROR_TRANSLATIONS,
    fallback: "Không thể xác thực tài khoản lúc này. Vui lòng thử lại.",
  });
}

export function verifyEmailWithOtp(payload: {
  email: string;
  otp: string;
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/auth/verify-email", payload, {
    auth: false,
  });
}

export function resendVerificationOtp(payload: {
  email: string;
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/auth/resend-verification", payload, {
    auth: false,
  });
}

export function forgotPasswordRequestOtp(payload: {
  email: string;
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/auth/forgot-password", payload, {
    auth: false,
  });
}

export function resetPasswordWithOtp(payload: {
  email: string;
  otp: string;
  new_password: string;
  confirm_password: string;
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/auth/reset-password", payload, {
    auth: false,
  });
}

export async function changeAccountPassword(payload: {
  current_password: string;
  new_password: string;
  confirm_password: string;
}): Promise<{ message: string }> {
  const res = await apiPost<{ message: string }>(
    "/auth/change-password",
    payload
  );
  clearAccessToken();
  return res;
}
