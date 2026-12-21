"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import {
  validateEmailFormat,
  validatePasswordStrength,
} from "@/src/lib/validation";
import AdminAuthShell from "./components/AdminAuthShell";
import OtpCodeInput from "./components/OtpCodeInput";
import {
  forgotPasswordRequestOtp,
  formatAuthErrorMessage,
  resetPasswordWithOtp,
} from "./service";

export default function AdminForgotPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"request" | "reset">("request");
  const [email, setEmail] = useState("");
  const [otpRequestedEmail, setOtpRequestedEmail] = useState<string | null>(
    null
  );
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canAccessResetStep =
    otpRequestedEmail !== null &&
    email.trim().toLowerCase() === otpRequestedEmail.toLowerCase();
  const isSameEmailCooldown = canAccessResetStep && cooldown > 0;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const sendOtpMutation = useMutation({
    mutationFn: forgotPasswordRequestOtp,
    onSuccess: (_res, vars) => {
      setError(null);
      setCooldown(60);
      if (
        otpRequestedEmail !== null &&
        otpRequestedEmail.toLowerCase() !== vars.email.toLowerCase()
      ) {
        setOtp("");
      }
      setOtpRequestedEmail(vars.email);
      setStep("reset");
      setNotice(
        "Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu 6 chữ số đã được gửi."
      );
      toast.success("Mã OTP đặt lại mật khẩu đã được gửi nếu email tồn tại.");
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setNotice(null);
      setError(msg);
      toast.error(msg);
    },
  });

  const resetMutation = useMutation({
    mutationFn: resetPasswordWithOtp,
    onSuccess: (_res, vars) => {
      setError(null);
      setNotice(
        "Mật khẩu đã được đặt lại. Đang chuyển về trang đăng nhập..."
      );
      toast.success("Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.");
      router.replace(
        `/admin/login?reset=1&email=${encodeURIComponent(vars.email)}`
      );
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setNotice(null);
      setError(msg);
      toast.error(msg);
    },
  });

  function handleSendOtp(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSameEmailCooldown) {
      return;
    }
    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setError(null);
    sendOtpMutation.mutate({ email: email.trim() });
  }

  function handleBackToRequestStep() {
    if (resetMutation.isPending) return;
    setStep("request");
    setError(null);
  }

  function handleResetPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (otp.length !== 6) {
      setError("Vui lòng nhập đủ 6 chữ số OTP.");
      return;
    }
    const passwordErr = validatePasswordStrength(newPassword);
    if (passwordErr) {
      setError(passwordErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận chưa trùng khớp.");
      return;
    }

    setError(null);
    resetMutation.mutate({
      email: email.trim(),
      otp,
      new_password: newPassword,
      confirm_password: confirmPassword,
    });
  }

  return (
    <AdminAuthShell
      title="Khôi phục mật khẩu"
      subtitle={
        step === "request"
          ? "Nhập email quản trị của bạn để nhận mã OTP đặt lại mật khẩu."
          : "Nhập mã OTP 6 chữ số vừa nhận cùng mật khẩu mới."
      }
      bannerSrc="/banners/banner4.jpg"
      bannerBadge="Giáo dục bảo tồn biển • SVBVN"
    >
      <div className="mb-5 flex items-center gap-1 rounded-md border border-border bg-surface p-1 text-xs font-medium">
        <button
          type="button"
          disabled={resetMutation.isPending}
          onClick={handleBackToRequestStep}
          className={cn(
            "flex-1 rounded px-3 py-1.5 transition-colors disabled:cursor-not-allowed disabled:opacity-60",
            step === "request"
              ? "bg-background font-semibold text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              : "text-foreground-muted hover:text-foreground"
          )}
        >
          1. Gửi mã OTP
        </button>
        <button
          type="button"
          disabled={!canAccessResetStep || sendOtpMutation.isPending}
          title={
            canAccessResetStep
              ? undefined
              : "Vui lòng hoàn thành bước 1 (Gửi mã OTP) trước"
          }
          onClick={() => {
            if (!canAccessResetStep) return;
            setStep("reset");
            setError(null);
          }}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 transition-colors",
            step === "reset"
              ? "bg-background font-semibold text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              : canAccessResetStep
                ? "text-foreground-muted hover:text-foreground"
                : "cursor-not-allowed text-foreground-subtle opacity-60"
          )}
        >
          {!canAccessResetStep && (
            <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
          )}
          <span>2. Đặt mật khẩu mới</span>
        </button>
      </div>

      {step === "request" ? (
        <form onSubmit={handleSendOtp} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="forgot-email-input"
              className="block text-xs font-medium text-foreground"
            >
              Email đăng nhập
            </label>
            <input
              id="forgot-email-input"
              type="email"
              disabled={sendOtpMutation.isPending}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              placeholder="admin@svbvn.org"
              className="h-10 w-full rounded-md border border-border-strong bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>

          {canAccessResetStep && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-status-safe/30 bg-status-safe-soft px-3 py-2 text-xs text-status-safe">
              <span className="truncate">
                Đã gửi OTP cho{" "}
                <span className="font-mono font-medium">
                  {otpRequestedEmail}
                </span>
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep("reset");
                  setError(null);
                }}
                className="shrink-0 font-semibold underline underline-offset-2 hover:text-foreground"
              >
                Sang bước 2
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={sendOtpMutation.isPending || isSameEmailCooldown}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-60"
          >
            {sendOtpMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {sendOtpMutation.isPending
                ? "Đang gửi mã..."
                : isSameEmailCooldown
                  ? `Gửi lại mã sau ${cooldown}s`
                  : "Gửi mã khôi phục"}
            </span>
          </button>
        </form>
      ) : (
        <form onSubmit={handleResetPassword} noValidate className="space-y-4">
          <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3 py-2 text-xs">
            <span className="truncate font-mono text-foreground-secondary">
              {email || "Chưa nhập email"}
            </span>
            <button
              type="button"
              disabled={cooldown > 0 || sendOtpMutation.isPending}
              onClick={() => {
                if (cooldown > 0 || sendOtpMutation.isPending) return;
                const emailErr = validateEmailFormat(email);
                if (emailErr) {
                  setError(emailErr);
                  return;
                }
                sendOtpMutation.mutate({ email: email.trim() });
              }}
              className={cn(
                "inline-flex shrink-0 items-center gap-1 font-medium",
                cooldown > 0 || sendOtpMutation.isPending
                  ? "cursor-not-allowed text-foreground-subtle"
                  : "text-brand-steel hover:text-foreground hover:underline"
              )}
            >
              <RefreshCw
                className={cn(
                  "h-3 w-3",
                  sendOtpMutation.isPending && "animate-spin"
                )}
                aria-hidden="true"
              />
              <span>{cooldown > 0 ? `${cooldown}s` : "Gửi lại"}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-foreground">
              Mã OTP 6 chữ số
            </span>
            <OtpCodeInput
              value={otp}
              onChange={(next) => {
                setOtp(next);
                setError(null);
              }}
              idPrefix="reset-otp"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-new-password"
              className="block text-xs font-medium text-foreground"
            >
              Mật khẩu mới
            </label>
            <div className="relative">
              <input
                id="reset-new-password"
                type={showPassword ? "text" : "password"}
                disabled={resetMutation.isPending}
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError(null);
                }}
                placeholder="8–20 ký tự, có chữ hoa, số, ký tự đặc biệt"
                className="h-10 w-full rounded-md border border-border-strong bg-background pr-10 pl-3 text-sm text-foreground focus:border-foreground focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-foreground-muted hover:bg-surface-muted"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-confirm-password"
              className="block text-xs font-medium text-foreground"
            >
              Xác nhận mật khẩu mới
            </label>
            <input
              id="reset-confirm-password"
              type={showPassword ? "text" : "password"}
              disabled={resetMutation.isPending}
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError(null);
              }}
              placeholder="Nhập lại mật khẩu mới"
              className="h-10 w-full rounded-md border border-border-strong bg-background px-3 text-sm text-foreground focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-md border border-status-safe/30 bg-status-safe-soft px-3.5 py-2.5 text-xs leading-relaxed text-status-safe"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              disabled={resetMutation.isPending}
              onClick={handleBackToRequestStep}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Quay lại bước 1</span>
            </button>

            <button
              type="submit"
              disabled={resetMutation.isPending}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {resetMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {resetMutation.isPending
                  ? "Đang đặt lại..."
                  : "Đặt lại mật khẩu"}
              </span>
            </button>
          </div>
        </form>
      )}

      <div className="mt-5 border-t border-border pt-4 text-center text-xs text-foreground-muted">
        <Link
          href="/admin/login"
          className="font-medium text-foreground hover:underline"
        >
          Quay lại đăng nhập
        </Link>
      </div>
    </AdminAuthShell>
  );
}
