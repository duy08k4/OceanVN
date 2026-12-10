export interface AdminLoginFormValues {
  email: string;
  password: string;
  rememberMe: boolean;
}

export interface AdminLoginFieldErrors {
  email?: string;
  password?: string;
}
