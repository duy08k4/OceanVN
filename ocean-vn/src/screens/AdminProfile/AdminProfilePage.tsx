"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
} from "lucide-react";
import { isFullAccessRole } from "@/src/lib/permissions";
import { validatePasswordStrength } from "@/src/lib/validation";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import {
  AccountStatusBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import {
  changeAccountPassword,
  formatAuthErrorMessage,
} from "@/src/screens/AdminAuth/service";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { AuthSessionState, UserSex } from "@/src/types";
import { updateMyProfile } from "./service";

interface AdminProfileContentProps {
  session: AuthSessionState;
}

function AdminProfileContent({ session }: AdminProfileContentProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, permissions } = session;

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const [sex, setSex] = useState<UserSex | "">(user.sex ?? "");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const profileMutation = useMutation({
    mutationFn: updateMyProfile,
    onSuccess: (res) => {
      queryClient.setQueryData<AuthSessionState>(["auth", "me"], (prev) =>
        prev
          ? { ...prev, user: res.user }
          : { must_change_password: false, user: res.user, permissions: [] }
      );
      setProfileError(null);
      setNotice("Đã cập nhật thông tin tài khoản.");
      toast.success("Đã cập nhật thông tin tài khoản.");
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setNotice(null);
      setProfileError(msg);
      toast.error(msg);
    },
  });

  const passwordMutation = useMutation({
    mutationFn: changeAccountPassword,
    onSuccess: () => {
      queryClient.clear();
      toast.success(
        "Đổi mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới."
      );
      router.replace("/admin/login?changed=1");
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setPasswordError(msg);
      toast.error(msg);
    },
  });

  function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);
    setNotice(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setProfileError("Họ và tên không được để trống.");
      return;
    }

    profileMutation.mutate({
      name: trimmedName,
      phone: phone.trim() || null,
      address: address.trim() || null,
      sex: sex || null,
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    const err = validatePasswordStrength(newPassword);
    if (err) {
      setPasswordError(err);
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp.");
      return;
    }

    passwordMutation.mutate({
      current_password: currentPassword,
      new_password: newPassword,
      confirm_password: confirmPassword,
    });
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Hồ sơ của tôi"
        description="Cập nhật thông tin cá nhân, mật khẩu đăng nhập và xem phạm vi quyền hiện tại."
      />

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-md border border-status-safe/30 bg-status-safe-soft px-3.5 py-2.5 text-xs font-medium text-status-safe"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleUpdateProfile}
          className="space-y-4 rounded-lg border border-border bg-background p-5 lg:col-span-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Thông tin tài khoản
              </h2>
              <p className="font-mono text-xs text-foreground-muted">
                {user.email ?? "Chưa cập nhật email"}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <RoleBadge role={user.role} />
              <AccountStatusBadge status="active" />
            </div>
          </div>

          {profileError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-status-danger/30 bg-status-danger-soft px-3 py-2 text-xs font-medium text-status-danger"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>{profileError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Họ và tên
              </label>
              <input
                type="text"
                disabled={profileMutation.isPending}
                value={name}
                onChange={(e) => {
                  setProfileError(null);
                  setName(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Số điện thoại
              </label>
              <input
                type="text"
                disabled={profileMutation.isPending}
                value={phone}
                onChange={(e) => {
                  setProfileError(null);
                  setPhone(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm disabled:opacity-60"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Giới tính
              </label>
              <select
                disabled={profileMutation.isPending}
                value={sex}
                onChange={(e) => setSex(e.target.value as UserSex | "")}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
              >
                <option value="">Chưa cập nhật</option>
                <option value="female">Nữ</option>
                <option value="male">Nam</option>
                <option value="other">Khác</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Địa chỉ
              </label>
              <input
                type="text"
                disabled={profileMutation.isPending}
                value={address}
                onChange={(e) => {
                  setProfileError(null);
                  setAddress(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={profileMutation.isPending}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
            >
              {profileMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Lưu thay đổi</span>
            </button>
          </div>
        </form>

        <div className="space-y-5 lg:col-span-5">
          <form
            onSubmit={handleChangePassword}
            className="space-y-3.5 rounded-lg border border-border bg-background p-5"
          >
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <KeyRound
                className="h-4 w-4 text-foreground-muted"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-foreground">
                Đổi mật khẩu
              </h2>
            </div>

            {passwordError && (
              <div
                role="alert"
                className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3 py-2 text-xs font-medium text-status-danger"
              >
                {passwordError}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Mật khẩu hiện tại
              </label>
              <input
                type="password"
                autoComplete="current-password"
                disabled={passwordMutation.isPending}
                value={currentPassword}
                onChange={(e) => {
                  setPasswordError(null);
                  setCurrentPassword(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Mật khẩu mới
              </label>
              <input
                type="password"
                autoComplete="new-password"
                disabled={passwordMutation.isPending}
                value={newPassword}
                onChange={(e) => {
                  setPasswordError(null);
                  setNewPassword(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Xác nhận mật khẩu mới
              </label>
              <input
                type="password"
                autoComplete="new-password"
                disabled={passwordMutation.isPending}
                value={confirmPassword}
                onChange={(e) => {
                  setPasswordError(null);
                  setConfirmPassword(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={passwordMutation.isPending}
              className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-border bg-surface px-4 text-xs font-semibold text-foreground hover:bg-surface-muted disabled:opacity-60"
            >
              {passwordMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>Cập nhật mật khẩu</span>
            </button>
          </form>

          <div className="space-y-2.5 rounded-lg border border-border bg-background p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 text-foreground-muted"
                aria-hidden="true"
              />
              <h2 className="text-sm font-semibold text-foreground">
                Quyền đang hiệu lực
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {isFullAccessRole(user.role) ? (
                <span className="rounded border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground">
                  * (Toàn quyền quản trị)
                </span>
              ) : permissions.length > 0 ? (
                permissions.map((p) => (
                  <span
                    key={p}
                    className="rounded border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground"
                  >
                    {p}
                  </span>
                ))
              ) : (
                <span className="text-xs text-foreground-muted">
                  Tài khoản chưa được gán quyền thao tác cụ thể.
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AdminProfilePage() {
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  if (!sessionQuery.data) {
    return (
      <div className="flex items-center gap-2 py-12 text-xs text-foreground-muted">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        <span>Đang tải hồ sơ tài khoản...</span>
      </div>
    );
  }

  return (
    <AdminProfileContent
      key={sessionQuery.data.user.id}
      session={sessionQuery.data}
    />
  );
}
