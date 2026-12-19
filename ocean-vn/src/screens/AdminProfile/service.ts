import { apiPatch } from "@/src/lib/apiClient";
import type { AuthUserProfile, UserSex } from "@/src/types";

export function updateMyProfile(payload: {
  name?: string;
  phone?: string | null;
  address?: string | null;
  sex?: UserSex | null;
}): Promise<{ message: string; user: AuthUserProfile }> {
  return apiPatch<{ message: string; user: AuthUserProfile }>(
    "/auth/me",
    payload
  );
}
