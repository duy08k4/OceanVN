import { apiPost } from "@/src/lib/apiClient";

export function registerManagedAccount(payload: {
  name: string;
  email: string;
  phone?: string;
  role: "operator" | "user";
  password: string;
  confirm_password: string;
}): Promise<{ message: string }> {
  return apiPost<{ message: string }>("/auth/admin/register", payload);
}
