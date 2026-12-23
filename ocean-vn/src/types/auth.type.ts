import type { CreatableUserRole, UserRole, UserSex } from "./admin.type";

export interface AuthUserProfile {
  id: string;
  account_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  sex: UserSex | null;
  role: UserRole | null;
  avatar_media_id: string | null;
}

export interface AuthSessionState {
  must_change_password: boolean;
  user: AuthUserProfile;
  permissions: string[];
}

export interface AdminLoginResponse extends AuthSessionState {
  message: string;
  access_token: string;
}

export interface AdminLoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface AdminLoginFieldErrors {
  email?: string;
  password?: string;
}

export interface VerifyEmailFormValues {
  email: string;
  otp: string;
}

export interface ForgotPasswordFormValues {
  email: string;
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface CreateAdminAccountValues {
  name: string;
  email: string;
  phone: string;
  role: CreatableUserRole;
  password: string;
  confirmPassword: string;
}
