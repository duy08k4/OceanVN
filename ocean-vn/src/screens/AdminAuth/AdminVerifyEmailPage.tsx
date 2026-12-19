"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, MailCheck, RefreshCw } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { validateEmailFormat } from "@/src/lib/validation";
import AdminAuthShell from "./components/AdminAuthShell";
import OtpCodeInput from "./components/OtpCodeInput";

export default function AdminVerifyEmailPage() {
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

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
    setNotice(
      `Tài khoản ${email.trim()} đã được xác thực. Bạn có thể đăng nhập vào hệ thống.`
    );
  }

  function handleResend() {
    if (cooldown > 0) return;
    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    setError(null);
    setCooldown(60);
    setNotice("Đã gửi lại mã xác thực tới email của bạn.");
  }

  return (
    <AdminAuthShell
      title="Xác thực email tài khoản"
      subtitle="Nhập email đã được cấp và mã OTP 6 chữ số để kích hoạt tài khoản."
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
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
            placeholder="ten@oceanvn.org"
            className="h-10 w-full rounded-md border border-border-strong bg-background px-3 text-sm text-foreground placeholder:text-foreground-subtle focus:border-foreground focus:outline-none"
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
              disabled={cooldown > 0}
              className={cn(
                "inline-flex items-center gap-1.5 text-xs font-medium transition-colors",
                cooldown > 0
                  ? "cursor-not-allowed text-foreground-subtle"
                  : "text-brand-steel hover:text-foreground hover:underline"
              )}
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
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
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-foreground-secondary"
        >
          <MailCheck className="h-4 w-4" aria-hidden="true" />
          <span>Xác nhận kích hoạt</span>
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
