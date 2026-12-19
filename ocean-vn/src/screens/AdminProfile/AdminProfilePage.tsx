"use client";

import React, { useState } from "react";
import { CheckCircle2, KeyRound, Save, ShieldCheck } from "lucide-react";
import { validatePasswordStrength } from "@/src/lib/validation";
import { MOCK_CURRENT_ADMIN } from "@/src/screens/Admin/adminData";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import {
  AccountStatusBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import type { UserSex } from "@/src/types";

export default function AdminProfilePage() {
  const [name, setName] = useState(MOCK_CURRENT_ADMIN.name);
  const [phone, setPhone] = useState(MOCK_CURRENT_ADMIN.phone ?? "");
  const [address, setAddress] = useState(MOCK_CURRENT_ADMIN.address ?? "");
  const [sex, setSex] = useState<UserSex>(MOCK_CURRENT_ADMIN.sex ?? "female");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setNotice("Họ và tên không được để trống.");
      return;
    }
    setNotice("Đã cập nhật thông tin tài khoản.");
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (!currentPassword) {
      setPasswordError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    const err = validatePasswordStrength(newPassword);
    if (err) {
      setPasswordError(err);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setPasswordError(null);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setNotice("Đã đổi mật khẩu tài khoản.");
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Hồ sơ của tôi"
        description="Cập nhật thông tin cá nhân, mật khẩu đăng nhập và xem phạm vi quyền hiện tại."
      />

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-status-safe/30 bg-status-safe-soft px-3.5 py-2.5 text-xs font-medium text-status-safe">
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
                {MOCK_CURRENT_ADMIN.email}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <RoleBadge role={MOCK_CURRENT_ADMIN.role} />
              <AccountStatusBadge status={MOCK_CURRENT_ADMIN.account_status} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Họ và tên
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Số điện thoại
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-foreground">
                Giới tính
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as UserSex)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              >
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
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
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
              <KeyRound className="h-4 w-4 text-foreground-muted" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">
                Đổi mật khẩu
              </h2>
            </div>

            {passwordError && (
              <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3 py-2 text-xs font-medium text-status-danger">
                {passwordError}
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Mật khẩu hiện tại
              </label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => {
                  setPasswordError(null);
                  setCurrentPassword(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Mật khẩu mới
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => {
                  setPasswordError(null);
                  setNewPassword(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground">
                Xác nhận mật khẩu mới
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setPasswordError(null);
                  setConfirmPassword(e.target.value);
                }}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              />
            </div>

            <button
              type="submit"
              className="h-9 w-full rounded-md border border-border bg-surface px-4 text-xs font-semibold text-foreground hover:bg-surface-muted"
            >
              Cập nhật mật khẩu
            </button>
          </form>

          <div className="space-y-2.5 rounded-lg border border-border bg-background p-5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-foreground-muted" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">
                Quyền đang hiệu lực
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MOCK_CURRENT_ADMIN.role === "superadmin" ? (
                <span className="rounded border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground">
                  * (Toàn quyền quản trị)
                </span>
              ) : (
                MOCK_CURRENT_ADMIN.direct_permissions.map((p) => (
                  <span
                    key={p}
                    className="rounded border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground"
                  >
                    {p}
                  </span>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
