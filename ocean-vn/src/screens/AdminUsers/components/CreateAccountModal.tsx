"use client";

import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import {
  validateEmailFormat,
  validatePasswordStrength,
} from "@/src/lib/validation";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import { formatAuthErrorMessage } from "@/src/screens/AdminAuth/service";
import type { AdminUser, CreateAdminAccountValues } from "@/src/types";
import { registerManagedAccount } from "../service";

interface CreateAccountModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (newUser: AdminUser) => void;
}

const INITIAL_VALUES: CreateAdminAccountValues = {
  name: "",
  email: "",
  phone: "",
  role: "operator",
  password: "",
  confirmPassword: "",
};

export default function CreateAccountModal({
  open,
  onClose,
  onCreate,
}: CreateAccountModalProps) {
  const [values, setValues] = useState<CreateAdminAccountValues>(INITIAL_VALUES);
  const [error, setError] = useState<string | null>(null);

  const registerMutation = useMutation({
    mutationFn: registerManagedAccount,
    onSuccess: (_res, submitted) => {
      const now = new Date().toISOString();
      onCreate({
        id: `usr-${Date.now()}`,
        account_id: `acc-${Date.now()}`,
        name: submitted.name,
        email: submitted.email,
        phone: submitted.phone ?? null,
        address: null,
        sex: null,
        role: submitted.role,
        account_status: "pending_verification",
        permission_group_id: null,
        permission_group_name: null,
        direct_permissions: [],
        last_login_at: null,
        created_at: now,
        updated_at: now,
      });
      setValues(INITIAL_VALUES);
      setError(null);
      toast.success(
        `Đã tạo tài khoản cho ${submitted.email}. Tài khoản cần xác thực OTP qua email.`
      );
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setError(msg);
      toast.error(msg);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = values.name.trim();
    if (!trimmedName) {
      setError("Vui lòng nhập họ và tên.");
      return;
    }
    const emailErr = validateEmailFormat(values.email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    const passwordErr = validatePasswordStrength(values.password);
    if (passwordErr) {
      setError(passwordErr);
      return;
    }
    if (values.password !== values.confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    registerMutation.mutate({
      name: trimmedName,
      email: values.email.trim(),
      phone: values.phone.trim() || undefined,
      role: values.role,
      password: values.password,
      confirm_password: values.confirmPassword,
    });
  }

  return (
    <AdminModal
      open={open}
      onClose={registerMutation.isPending ? () => {} : onClose}
      title="Tạo tài khoản mới"
      description="Chỉ Superadmin có quyền cấp tài khoản. Tài khoản mới ở trạng thái chờ xác thực OTP 6 chữ số và bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên."
      footer={
        <>
          <button
            type="button"
            disabled={registerMutation.isPending}
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="create-admin-account-form"
            disabled={registerMutation.isPending}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {registerMutation.isPending && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>Tạo tài khoản</span>
          </button>
        </>
      }
    >
      <form
        id="create-admin-account-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {error && (
          <div
            role="alert"
            className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
          >
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Họ và tên <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              disabled={registerMutation.isPending}
              value={values.name}
              onChange={(e) => {
                setError(null);
                setValues((prev) => ({ ...prev, name: e.target.value }));
              }}
              placeholder="Nguyễn Văn A"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Vai trò <span className="text-brand-coral">*</span>
            </label>
            <select
              disabled={registerMutation.isPending}
              value={values.role}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  role: e.target.value as CreateAdminAccountValues["role"],
                }))
              }
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            >
              <option value="operator">Operator (Quản lý)</option>
              <option value="user">User (Thành viên)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Email <span className="text-brand-coral">*</span>
            </label>
            <input
              type="email"
              disabled={registerMutation.isPending}
              value={values.email}
              onChange={(e) => {
                setError(null);
                setValues((prev) => ({ ...prev, email: e.target.value }));
              }}
              placeholder="ctv@oceanvn.org"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Số điện thoại
            </label>
            <input
              type="tel"
              disabled={registerMutation.isPending}
              value={values.phone}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, phone: e.target.value }))
              }
              placeholder="09xxxxxxxx"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Mật khẩu khởi tạo <span className="text-brand-coral">*</span>
            </label>
            <input
              type="password"
              autoComplete="new-password"
              disabled={registerMutation.isPending}
              value={values.password}
              onChange={(e) => {
                setError(null);
                setValues((prev) => ({ ...prev, password: e.target.value }));
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Xác nhận mật khẩu <span className="text-brand-coral">*</span>
            </label>
            <input
              type="password"
              autoComplete="new-password"
              disabled={registerMutation.isPending}
              value={values.confirmPassword}
              onChange={(e) => {
                setError(null);
                setValues((prev) => ({
                  ...prev,
                  confirmPassword: e.target.value,
                }));
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <p className="text-[11px] text-foreground-muted">
          Mật khẩu khởi tạo dài 8–20 ký tự, gồm ít nhất 1 chữ in hoa, 1 chữ số
          và 1 ký tự đặc biệt. Sau khi xác thực OTP qua email, người dùng sẽ được
          yêu cầu đổi mật khẩu mới ngay khi đăng nhập.
        </p>
      </form>
    </AdminModal>
  );
}
