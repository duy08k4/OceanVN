"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import type { AdminLoginFieldErrors, AdminLoginFormValues } from "@/src/types";

function validateLoginForm(
  values: AdminLoginFormValues
): AdminLoginFieldErrors {
  const errors: AdminLoginFieldErrors = {};
  const trimmedEmail = values.email.trim();

  if (!trimmedEmail) {
    errors.email = "Vui lòng nhập email đăng nhập.";
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    errors.email = "Email chưa đúng định dạng.";
  }

  if (!values.password) {
    errors.password = "Vui lòng nhập mật khẩu.";
  } else if (values.password.length < 6) {
    errors.password = "Mật khẩu cần tối thiểu 6 ký tự.";
  }

  return errors;
}

export default function AdminLoginPage() {
  const currentYear = new Date().getFullYear();

  const [values, setValues] = useState<AdminLoginFormValues>({
    email: "",
    password: "",
    rememberMe: true,
  });
  const [errors, setErrors] = useState<AdminLoginFieldErrors>({});
  const [showPassword, setShowPassword] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  function handleFieldChange<K extends keyof AdminLoginFormValues>(
    field: K,
    nextValue: AdminLoginFormValues[K]
  ) {
    setValues((prev) => ({ ...prev, [field]: nextValue }));
    if (field === "email" || field === "password") {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
    setSubmittedNotice(null);
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validationErrors = validateLoginForm(values);

    if (validationErrors.email || validationErrors.password) {
      setErrors(validationErrors);
      setSubmittedNotice(null);
      return;
    }

    setErrors({});
    setSubmittedNotice(
      "Thông tin hợp lệ. Giao diện đã sẵn sàng kết nối API xác thực của ocean-server."
    );
  }

  return (
    <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
      {/* Cột trái (Desktop): Ảnh thực địa tràn khung sạch, không che phủ chữ thừa */}
      <div className="relative hidden overflow-hidden bg-surface-muted lg:col-span-6 lg:block xl:col-span-7">
        <Image
          src="/banners/banner2.jpg"
          alt="Hoạt động bảo tồn và trồng phục hồi san hô OceanVN"
          fill
          priority
          sizes="(min-width: 1280px) 58vw, (min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
        <span className="glass-badge absolute bottom-5 left-5 font-mono text-[11px] font-medium">
          Trồng phục hồi san hô • OceanVN
        </span>
      </div>

      {/* Cột phải: Vùng đăng nhập tối giản trên nền trắng thuần */}
      <div className="flex min-h-screen flex-col justify-between bg-background px-6 py-6 sm:px-10 sm:py-8 lg:col-span-6 xl:col-span-5">
        {/* Thanh điều hướng quay lại trang công khai */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Về trang chủ</span>
          </Link>

          <span className="font-mono text-[11px] text-foreground-subtle">
            OceanVN Admin
          </span>
        </div>

        {/* Khối form căn giữa gọn gàng */}
        <div className="mx-auto my-auto w-full max-w-[380px] py-10">
          <Link href="/" className="inline-flex items-center gap-3">
            <Image
              src="/OceanVN.png"
              alt="Logo OceanVN"
              width={40}
              height={40}
              priority
              className="h-10 w-10 shrink-0 object-contain"
            />
            <div className="flex flex-col">
              <span className="text-sm font-bold tracking-tight text-foreground">
                Sinh vật biển Việt Nam
              </span>
              <span className="text-xs font-medium text-brand-steel">
                Cổng quản trị dữ liệu mở
              </span>
            </div>
          </Link>

          <div className="mt-8">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Đăng nhập
            </h1>
            <p className="mt-1.5 text-sm text-foreground-muted">
              Dành cho ban biên tập và quản trị viên hệ thống.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-7 space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-login-email"
                className="block text-sm font-medium text-foreground"
              >
                Email
              </label>
              <input
                id="admin-login-email"
                name="email"
                type="email"
                autoComplete="username"
                value={values.email}
                onChange={(e) => handleFieldChange("email", e.target.value)}
                placeholder="admin@oceanvn.org"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={
                  errors.email ? "admin-login-email-error" : undefined
                }
                className={cn(
                  "h-11 w-full rounded-lg border bg-background px-3.5 text-sm text-foreground transition-colors placeholder:text-foreground-subtle focus:outline-none focus:ring-2",
                  errors.email
                    ? "border-status-danger focus:border-status-danger focus:ring-status-danger/20"
                    : "border-border-strong focus:border-brand-sky focus:ring-brand-sky/20"
                )}
              />
              {errors.email && (
                <p
                  id="admin-login-email-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-status-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.email}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-login-password"
                className="block text-sm font-medium text-foreground"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="admin-login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={values.password}
                  onChange={(e) =>
                    handleFieldChange("password", e.target.value)
                  }
                  placeholder="••••••••"
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? "admin-login-password-error" : undefined
                  }
                  className={cn(
                    "h-11 w-full rounded-lg border bg-background pr-11 pl-3.5 text-sm text-foreground transition-colors placeholder:text-foreground-subtle focus:outline-none focus:ring-2",
                    errors.password
                      ? "border-status-danger focus:border-status-danger focus:ring-status-danger/20"
                      : "border-border-strong focus:border-brand-sky focus:ring-brand-sky/20"
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p
                  id="admin-login-password-error"
                  role="alert"
                  className="flex items-center gap-1.5 text-xs font-medium text-status-danger"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{errors.password}</span>
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-foreground-secondary">
                <input
                  type="checkbox"
                  checked={values.rememberMe}
                  onChange={(e) =>
                    handleFieldChange("rememberMe", e.target.checked)
                  }
                  className="h-4 w-4 rounded border-border-strong accent-foreground"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>
            </div>

            {submittedNotice && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-lg border border-status-safe/30 bg-status-safe-soft px-3.5 py-2.5 text-xs leading-relaxed text-status-safe"
              >
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>{submittedNotice}</span>
              </div>
            )}

            <button
              type="submit"
              className="h-11 w-full rounded-lg bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-brand-sky-dark focus:outline-none focus:ring-2 focus:ring-brand-sky/30"
            >
              Đăng nhập
            </button>
          </form>
        </div>

        {/* Ghi chú chân trang tối giản */}
        <p className="text-center text-xs text-foreground-subtle lg:text-left">
          © {currentYear} OceanVN • Chỉ dành cho tài khoản được cấp quyền
        </p>
      </div>
    </div>
  );
}
