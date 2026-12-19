"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MailCheck,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { validateEmailFormat } from "@/src/lib/validation";
import { useClientSearchParams } from "@/src/lib/useClientSearchParams";
import AdminAuthShell from "./components/AdminAuthShell";
import OtpCodeInput from "./components/OtpCodeInput";
import {
  formatAuthErrorMessage,
  resendVerificationOtp,
  verifyEmailWithOtp,
} from "./service";

export default function AdminVerifyEmailPage() {
  const router = useRouter();
  const searchParams = useClientSearchParams();
  const prefilledEmail = searchParams.get("email")?.trim() ?? "";

  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const email = emailOverride ?? prefilledEmail;

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  const verifyMutation = useMutation({
    mutationFn: verifyEmailWithOtp,
    onSuccess: (_res, vars) => {
      setError(null);
      const msg = `Tài khoản ${vars.email} đã được xác thực. Đang chuyển về trang đăng nhập...`;
      setNotice(msg);
      toast.success(`Tài khoản ${vars.email} đã được xác thực.`);
      router.replace(
        `/admin/login?verified=1&email=${encodeURIComponent(vars.email)}`
      );
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setNotice(null);
      setError(msg);
      toast.error(msg);
    },
  });

  const resendMutation = useMutation({
    mutationFn: resendVerificationOtp,
    onSuccess: () => {
      setError(null);
      setCooldown(60);
      const msg =
        "Đã gửi lại mã xác thực tới email nếu tài khoản đang chờ kích hoạt.";
      setNotice(msg);
      toast.success(msg);
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setNotice(null);
      setError(msg);
      toast.error(msg);
    },
  });

  function handleVerify(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setError(emailErr);
      setNotice(null);
      return;
    }
    if (otp.length !== 6) {
      setError("Mã xác thực gồm đúng 6 chữ số.");
      setNotice(null);
      return;
    }

    setError(null);
    verifyMutation.mutate({ email: email.trim(), otp });
  }

  function handleResend() {
    if (cooldown > 0 || resendMutation.isPending) return;
    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setError(null);
    resendMutation.mutate({ email: email.trim() });
  }

  return (
    <AdminAuthShell
      title="Xác thực email tài khoản"
      subtitle="Nhập email đã được cấp và mã OTP 6 chữ số để kích hoạt tài khoản trước khi đăng nhập."
      bannerSrc="/banners/banner3.jpg"
      bannerBadge="Bảo tồn biển Vân Phong • OceanVN"
    >
      <form onSubmit={handleVerify} noValidate className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="verify-email-input"
            className="block text-xs font-medium text-foreground"
          >
            Email tài khoản
          </label>
          <input
            id="verify-email-input"
            type="email"
            disabled={verifyMutation.isPending}
            value={email}
            onChange={(e) => {
              setEmailOverride(e.target.value);
              setError(null);
            }}
            placeholder="ten@oceanvn.org"
            className="h-10 w-full rounded-md border border-border-strong bg-background px-3 text-sm text-foreground placeholder:text-foreground-subtle focus:border-foreground focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-foreground">
              Mã OTP 6 chữ số
            </span>
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || resendMutation.isPending}
              className={cn(
                "inline-flex items-center gap-1.5 text-xs font-medium transition-colors",
                cooldown > 0 || resendMutation.isPending
                  ? "cursor-not-allowed text-foreground-subtle"
                  : "text-brand-steel hover:text-foreground hover:underline"
              )}
            >
              <RefreshCw
                className={cn(
                  "h-3 w-3",
                  resendMutation.isPending && "animate-spin"
                )}
                aria-hidden="true"
              />
              <span>
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại mã"}
              </span>
            </button>
          </div>

          <OtpCodeInput
            value={otp}
            onChange={(next) => {
              setOtp(next);
              setError(null);
            }}
            hasError={Boolean(error)}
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

        <button
          type="submit"
          disabled={verifyMutation.isPending}
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {verifyMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <MailCheck className="h-4 w-4" aria-hidden="true" />
          )}
          <span>
            {verifyMutation.isPending ? "Đang xác thực..." : "Xác nhận kích hoạt"}
          </span>
        </button>

        <div className="border-t border-border pt-4 text-center text-xs text-foreground-muted">
          Đã kích hoạt tài khoản?{" "}
          <Link
            href="/admin/login"
            className="font-medium text-foreground hover:underline"
          >
            Đăng nhập ngay
          </Link>
        </div>
      </form>
    </AdminAuthShell>
  );
}
