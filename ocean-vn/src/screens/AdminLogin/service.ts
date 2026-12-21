import {
  apiGet,
  apiPost,
  clearAccessToken,
  setAccessToken,
} from "@/src/lib/apiClient";
import type { AdminLoginResponse, AuthSessionState } from "@/src/types";

export async function loginAdmin(payload: {
  email: string;
  password: string;
}): Promise<AdminLoginResponse> {
  const response = await apiPost<AdminLoginResponse>(
    "/auth/admin/login",
    payload,
    { auth: false, credentials: "include" }
  );
  setAccessToken(response.access_token);
  return response;
}

export function fetchCurrentSession(): Promise<AuthSessionState> {
  return apiGet<AuthSessionState>("/auth/me");
}

export async function logoutAdmin(): Promise<void> {
  try {
    await apiPost<{ message: string }>("/auth/logout", undefined, {
      auth: false,
      credentials: "include",
    });
  } finally {
    clearAccessToken();
  }
}
