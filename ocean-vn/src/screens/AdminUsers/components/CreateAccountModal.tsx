"use client";

import React, { useState } from "react";
import { validateEmailFormat, validatePasswordStrength } from "@/src/lib/validation";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import type { AdminUser, CreateAdminAccountValues } from "@/src/types";

interface CreateAccountModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (newUser: AdminUser) => void;
}

const INITIAL_VALUES: CreateAdminAccountValues = {
  name: "",
  email: "",
  phone: "",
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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!values.name.trim()) {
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

    const now = new Date().toISOString();
    onCreate({
      id: `usr-${Date.now()}`,
      account_id: `acc-${Date.now()}`,
      name: values.name.trim(),
      email: values.email.trim(),
      phone: values.phone.trim() || null,
      address: null,
      sex: null,
      role: "operator",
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
  }

  return (
    <AdminModal
      open={open}
      onClose={onClose}
      title="Tạo tài khoản mới"
      description="Tài khoản được tạo ở trạng thái chờ xác thực email qua mã OTP 6 chữ số."
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="create-admin-account-form"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Tạo tài khoản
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
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Họ và tên <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            value={values.name}
            onChange={(e) => {
              setError(null);
              setValues((prev) => ({ ...prev, name: e.target.value }));
            }}
            placeholder="Nguyễn Văn A"
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Email <span className="text-brand-coral">*</span>
            </label>
            <input
              type="email"
              value={values.email}
              onChange={(e) => {
                setError(null);
                setValues((prev) => ({ ...prev, email: e.target.value }));
              }}
              placeholder="ctv@oceanvn.org"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Số điện thoại
            </label>
            <input
              type="tel"
              value={values.phone}
              onChange={(e) =>
                setValues((prev) => ({ ...prev, phone: e.target.value }))
              }
              placeholder="09xxxxxxxx"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm"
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
              value={values.password}
              onChange={(e) => {
                setError(null);
                setValues((prev) => ({ ...prev, password: e.target.value }));
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Xác nhận mật khẩu <span className="text-brand-coral">*</span>
            </label>
            <input
              type="password"
              value={values.confirmPassword}
              onChange={(e) => {
                setError(null);
                setValues((prev) => ({
                  ...prev,
                  confirmPassword: e.target.value,
                }));
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
            />
          </div>
        </div>

        <p className="text-[11px] text-foreground-muted">
          Mật khẩu 8–20 ký tự, gồm ít nhất 1 chữ in hoa, 1 chữ số và 1 ký tự đặc biệt.
        </p>
      </form>
    </AdminModal>
  );
}
