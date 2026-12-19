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
  password: string;
  confirmPassword: string;
}
