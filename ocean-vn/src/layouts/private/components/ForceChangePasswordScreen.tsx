"use client";

import React, { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { validatePasswordStrength } from "@/src/lib/validation";
import {
  changeAccountPassword,
  formatAuthErrorMessage,
} from "@/src/screens/AdminAuth/service";
import type { ChangePasswordFormValues } from "@/src/types";

interface ForceChangePasswordScreenProps {
  userName: string;
  userEmail: string | null;
  onLogout: () => Promise<void> | void;
  loggingOut?: boolean;
}

export default function ForceChangePasswordScreen({
  userName,
  userEmail,
  onLogout,
  loggingOut = false,
}: ForceChangePasswordScreenProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [values, setValues] = useState<ChangePasswordFormValues>({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState<Partial<ChangePasswordFormValues>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const mutation = useMutation({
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
      setServerError(msg);
      toast.error(msg);
    },
  });

  function updateField<K extends keyof ChangePasswordFormValues>(
    field: K,
    value: string
  ) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setServerError(null);
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const nextErrors: Partial<ChangePasswordFormValues> = {};
    if (!values.currentPassword) {
      nextErrors.currentPassword = "Vui lòng nhập mật khẩu hiện tại.";
    }
    const strengthErr = validatePasswordStrength(values.newPassword);
    if (strengthErr) {
      nextErrors.newPassword = strengthErr;
    } else if (values.newPassword === values.currentPassword) {
      nextErrors.newPassword = "Mật khẩu mới phải khác mật khẩu hiện tại.";
    }
    if (!values.confirmPassword) {
      nextErrors.confirmPassword = "Vui lòng nhập lại mật khẩu mới.";
    } else if (values.confirmPassword !== values.newPassword) {
      nextErrors.confirmPassword = "Mật khẩu xác nhận không khớp.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    mutation.mutate({
      current_password: values.currentPassword,
      new_password: values.newPassword,
      confirm_password: values.confirmPassword,
    });
  }

  const isBusy = mutation.isPending || loggingOut;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10 text-foreground">
      <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-elevated sm:p-8">
        <div className="flex items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <Image
              src="/OceanVN.png"
              alt="Logo OceanVN"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 object-contain"
            />
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-tight text-foreground">
                OceanVN
              </p>
              <p className="text-[11px] text-foreground-muted">
                Cổng quản trị dữ liệu
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void onLogout()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground-secondary transition-colors hover:bg-surface hover:text-foreground disabled:opacity-60"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        </div>

        <div className="mt-5 rounded-md border border-status-warning/30 bg-status-warning-soft px-3.5 py-3 text-xs leading-relaxed text-foreground">
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-status-warning"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                Yêu cầu đổi mật khẩu lần đầu
              </p>
              <p className="text-foreground-secondary">
                Tài khoản <span className="font-medium text-foreground">{userName}</span>
                {userEmail ? (
                  <>
                    {" "}
                    (<span className="font-mono">{userEmail}</span>)
                  </>
                ) : null}{" "}
                đang sử dụng mật khẩu khởi tạo từ Superadmin. Vui lòng thiết lập
                mật khẩu mới trước khi truy cập trang quản trị.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </div>
          )}

          <PasswordInputField
            id="force-current-password"
            label="Mật khẩu hiện tại"
            autoComplete="current-password"
            value={values.currentPassword}
            error={errors.currentPassword}
            show={showCurrent}
            disabled={isBusy}
            onToggleShow={() => setShowCurrent((prev) => !prev)}
            onChange={(v) => updateField("currentPassword", v)}
          />

          <PasswordInputField
            id="force-new-password"
            label="Mật khẩu mới"
            autoComplete="new-password"
            value={values.newPassword}
            error={errors.newPassword}
            hint="8–20 ký tự, gồm ít nhất 1 chữ in hoa, 1 chữ số và 1 ký tự đặc biệt."
            show={showNew}
            disabled={isBusy}
            onToggleShow={() => setShowNew((prev) => !prev)}
            onChange={(v) => updateField("newPassword", v)}
          />

          <PasswordInputField
            id="force-confirm-password"
            label="Nhập lại mật khẩu mới"
            autoComplete="new-password"
            value={values.confirmPassword}
            error={errors.confirmPassword}
            show={showConfirm}
            disabled={isBusy}
            onToggleShow={() => setShowConfirm((prev) => !prev)}
            onChange={(v) => updateField("confirmPassword", v)}
          />

          <button
            type="submit"
            disabled={isBusy}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {mutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang cập nhật mật khẩu...</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Đổi mật khẩu và đăng nhập lại</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

interface PasswordInputFieldProps {
  id: string;
  label: string;
  autoComplete: string;
  value: string;
  error?: string;
  hint?: string;
  show: boolean;
  disabled: boolean;
  onToggleShow: () => void;
  onChange: (next: string) => void;
}

function PasswordInputField({
  id,
  label,
  autoComplete,
  value,
  error,
  hint,
  show,
  disabled,
  onToggleShow,
  onChange,
}: PasswordInputFieldProps) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs font-medium text-foreground">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="••••••••"
          aria-invalid={Boolean(error)}
          className={cn(
            "h-10 w-full rounded-md border bg-background pr-10 pl-3 text-sm text-foreground transition-colors placeholder:text-foreground-subtle focus:outline-none disabled:opacity-60",
            error
              ? "border-status-danger focus:border-status-danger"
              : "border-border-strong focus:border-foreground"
          )}
        />
        <button
          type="button"
          onClick={onToggleShow}
          aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-foreground-muted hover:bg-surface-muted hover:text-foreground"
        >
          {show ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {hint && !error && (
        <p className="text-[11px] text-foreground-muted">{hint}</p>
      )}
      {error && (
        <p
          role="alert"
          className="flex items-center gap-1.5 text-xs font-medium text-status-danger"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
