"use client";

import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  Loader2,
  RefreshCw,
  Shuffle,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import {
  getCreatableRoles,
  ROLE_DEFINITIONS,
} from "@/src/lib/permissions";
import {
  generateStrongInitialPassword,
  validateEmailFormat,
  validatePasswordStrength,
} from "@/src/lib/validation";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import { formatAuthErrorMessage } from "@/src/screens/AdminAuth/service";
import type {
  AdminUser,
  CreatableUserRole,
  CreateAdminAccountValues,
  UserRole,
} from "@/src/types";
import { registerManagedAccount } from "../service";

interface CreateAccountModalProps {
  open: boolean;
  actorRole: UserRole | null;
  onClose: () => void;
  onCreate: (newUser: AdminUser) => void;
}

type PasswordInputMode = "manual" | "random";

interface RoleTooltipState {
  role: CreatableUserRole;
  top: number;
  left: number;
  placement: "top" | "bottom";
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
  actorRole,
  onClose,
  onCreate,
}: CreateAccountModalProps) {
  const [values, setValues] = useState<CreateAdminAccountValues>(INITIAL_VALUES);
  const [passwordMode, setPasswordMode] = useState<PasswordInputMode>("manual");
  const [showPassword, setShowPassword] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [tooltip, setTooltip] = useState<RoleTooltipState | null>(null);
  const [error, setError] = useState<string | null>(null);

  const creatableRoles = getCreatableRoles(actorRole);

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
      setPasswordMode("manual");
      setShowPassword(false);
      setCopiedPassword(false);
      setTooltip(null);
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

  function showRoleTooltip(
    roleOption: CreatableUserRole,
    anchor: HTMLElement
  ) {
    const rect = anchor.getBoundingClientRect();
    const tooltipWidth = 280;
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : 1024;
    const centeredLeft = rect.left + rect.width / 2 - tooltipWidth / 2;
    const clampedLeft = Math.max(
      12,
      Math.min(centeredLeft, viewportWidth - tooltipWidth - 12)
    );
    const placeBelow = rect.top < 150;

    setTooltip({
      role: roleOption,
      left: clampedLeft,
      top: placeBelow ? rect.bottom + 8 : rect.top - 8,
      placement: placeBelow ? "bottom" : "top",
    });
  }

  function switchPasswordMode(mode: PasswordInputMode) {
    setError(null);
    setCopiedPassword(false);
    setPasswordMode(mode);

    if (mode === "random") {
      const generated = generateStrongInitialPassword();
      setShowPassword(true);
      setValues((prev) => ({
        ...prev,
        password: generated,
        confirmPassword: generated,
      }));
    } else {
      setShowPassword(false);
      setValues((prev) => ({
        ...prev,
        password: "",
        confirmPassword: "",
      }));
    }
  }

  function handleGenerateRandomPassword() {
    const generated = generateStrongInitialPassword();
    setError(null);
    setCopiedPassword(false);
    setPasswordMode("random");
    setShowPassword(true);
    setValues((prev) => ({
      ...prev,
      password: generated,
      confirmPassword: generated,
    }));
  }

  async function handleCopyGeneratedPassword() {
    if (!values.password) return;
    try {
      await navigator.clipboard.writeText(values.password);
      setCopiedPassword(true);
      toast.success("Đã sao chép mật khẩu khởi tạo.");
      window.setTimeout(() => setCopiedPassword(false), 1800);
    } catch {
      toast.error("Không thể sao chép tự động, vui lòng bôi đen để sao chép.");
    }
  }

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

  const tooltipDef = tooltip ? ROLE_DEFINITIONS[tooltip.role] : null;

  return (
    <AdminModal
      open={open}
      maxWidthClassName="max-w-xl"
      onBodyScroll={() => setTooltip(null)}
      onClose={registerMutation.isPending ? () => {} : onClose}
      title="Tạo tài khoản mới"
      description="Chỉ Lead Developer và Superadmin có quyền cấp tài khoản. Tài khoản mới ở trạng thái chờ xác thực OTP 6 chữ số và bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên."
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
              placeholder="ctv@svbvn.org"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            />
          </div>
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

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="block text-xs font-medium text-foreground">
              Vai trò <span className="text-brand-coral">*</span>
            </label>
            <span className="text-[11px] text-foreground-muted">
              Di chuột vào dấu <span className="font-semibold">?</span> để xem mô tả quyền
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Chọn vai trò tài khoản"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {creatableRoles.map((roleOption) => {
              const def = ROLE_DEFINITIONS[roleOption];
              const isSelected = values.role === roleOption;

              return (
                <div
                  key={roleOption}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-md border px-3 py-2 transition-colors",
                    isSelected
                      ? "border-foreground bg-surface"
                      : "border-border bg-background hover:bg-surface/60"
                  )}
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={registerMutation.isPending}
                    onClick={() =>
                      setValues((prev) => ({ ...prev, role: roleOption }))
                    }
                    className="flex min-w-0 flex-1 items-center gap-2 text-left disabled:opacity-60"
                  >
                    <span
                      className={cn(
                        "flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border",
                        isSelected
                          ? "border-foreground bg-foreground"
                          : "border-border-strong bg-background"
                      )}
                      aria-hidden="true"
                    >
                      {isSelected && (
                        <span className="h-1.5 w-1.5 rounded-full bg-background" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            "h-1.5 w-1.5 shrink-0 rounded-full",
                            def.dotClassName
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-medium text-foreground">
                          {def.label}
                        </span>
                      </div>
                      <span className="mt-0.5 block text-[10px] text-foreground-muted">
                        {def.adminAccess
                          ? "Có quyền vào /admin"
                          : "Chỉ trang công khai"}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-label={`Mô tả vai trò ${def.label}`}
                    onMouseEnter={(e) =>
                      showRoleTooltip(roleOption, e.currentTarget)
                    }
                    onMouseLeave={() =>
                      setTooltip((prev) =>
                        prev?.role === roleOption ? null : prev
                      )
                    }
                    onFocus={(e) =>
                      showRoleTooltip(roleOption, e.currentTarget)
                    }
                    onBlur={() =>
                      setTooltip((prev) =>
                        prev?.role === roleOption ? null : prev
                      )
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (tooltip?.role === roleOption) {
                        setTooltip(null);
                      } else {
                        showRoleTooltip(roleOption, e.currentTarget);
                      }
                    }}
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-foreground-muted transition-colors hover:border-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground"
                  >
                    <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 rounded-md border border-border bg-surface/50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground">
              Mật khẩu khởi tạo <span className="text-brand-coral">*</span>
            </span>

            <div
              role="group"
              aria-label="Cách tạo mật khẩu khởi tạo"
              className="inline-flex rounded-md border border-border bg-background p-0.5"
            >
              <button
                type="button"
                disabled={registerMutation.isPending}
                onClick={() => switchPasswordMode("manual")}
                className={cn(
                  "rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                  passwordMode === "manual"
                    ? "bg-foreground text-background"
                    : "text-foreground-muted hover:text-foreground"
                )}
              >
                Nhập thủ công
              </button>
              <button
                type="button"
                disabled={registerMutation.isPending}
                onClick={() => switchPasswordMode("random")}
                className={cn(
                  "inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-medium transition-colors",
                  passwordMode === "random"
                    ? "bg-foreground text-background"
                    : "text-foreground-muted hover:text-foreground"
                )}
              >
                <Shuffle className="h-3 w-3" aria-hidden="true" />
                <span>Tạo ngẫu nhiên</span>
              </button>
            </div>
          </div>

          {passwordMode === "random" ? (
            <div className="space-y-2">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <input
                    type={showPassword ? "text" : "password"}
                    readOnly
                    value={values.password}
                    aria-label="Mật khẩu khởi tạo ngẫu nhiên"
                    className="h-9 w-full rounded-md border border-border-strong bg-background pr-9 pl-3 font-mono text-sm text-foreground"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-foreground-muted hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={registerMutation.isPending}
                    onClick={handleGenerateRandomPassword}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-60"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tạo lại</span>
                  </button>
                  <button
                    type="button"
                    disabled={!values.password || registerMutation.isPending}
                    onClick={() => void handleCopyGeneratedPassword()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border-strong bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-60"
                  >
                    {copiedPassword ? (
                      <Check
                        className="h-3.5 w-3.5 text-status-safe"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedPassword ? "Đã chép" : "Sao chép"}</span>
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-foreground-muted">
                Hệ thống đã tự điền khớp ô xác nhận mật khẩu. Hãy sao chép mật
                khẩu này để gửi cho chủ tài khoản trước khi nhấn Tạo tài khoản.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Mật khẩu <span className="text-brand-coral">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    disabled={registerMutation.isPending}
                    value={values.password}
                    onChange={(e) => {
                      setError(null);
                      setValues((prev) => ({
                        ...prev,
                        password: e.target.value,
                      }));
                    }}
                    className="h-9 w-full rounded-md border border-border-strong bg-background pr-9 pl-3 text-sm disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-foreground-muted hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-foreground">
                  Xác nhận mật khẩu <span className="text-brand-coral">*</span>
                </label>
                <input
                  type={showPassword ? "text" : "password"}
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
          )}

          <p className="text-[11px] text-foreground-muted">
            Mật khẩu khởi tạo dài 8–20 ký tự, gồm ít nhất 1 chữ in hoa, 1 chữ số
            và 1 ký tự đặc biệt. Sau khi xác thực OTP qua email, người dùng sẽ
            được yêu cầu đổi mật khẩu mới ngay khi đăng nhập.
          </p>
        </div>
      </form>

      {tooltip && tooltipDef && (
        <div
          role="tooltip"
          style={{
            left: `${tooltip.left}px`,
            top: `${tooltip.top}px`,
            transform:
              tooltip.placement === "top" ? "translateY(-100%)" : undefined,
          }}
          className="pointer-events-none fixed z-[80] w-[280px] rounded-md border border-border-strong bg-background p-3 shadow-elevated"
        >
          <div className="flex items-center gap-1.5">
            <span
              className={cn(
                "h-2 w-2 shrink-0 rounded-full",
                tooltipDef.dotClassName
              )}
              aria-hidden="true"
            />
            <p className="text-xs font-semibold text-foreground">
              {tooltipDef.label}
            </p>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-foreground-secondary">
            {tooltipDef.description}
          </p>
        </div>
      )}
    </AdminModal>
  );
}
