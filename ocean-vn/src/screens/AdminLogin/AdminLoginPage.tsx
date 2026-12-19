"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { validateEmailFormat } from "@/src/lib/validation";
import { useClientSearchParams } from "@/src/lib/useClientSearchParams";
import { formatAuthErrorMessage } from "@/src/screens/AdminAuth/service";
import type { AdminLoginFieldErrors, AdminLoginFormValues } from "@/src/types";
import { loginAdmin } from "./service";

function validateLoginForm(
  values: AdminLoginFormValues
): AdminLoginFieldErrors {
  const errors: AdminLoginFieldErrors = {};
  const emailErr = validateEmailFormat(values.email);
  if (emailErr) errors.email = emailErr;

  if (!values.password) {
    errors.password = "Vui lòng nhập mật khẩu.";
  }

  return errors;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentYear = new Date().getFullYear();
  const searchParams = useClientSearchParams();

  const prefilledEmail = searchParams.get("email")?.trim() ?? "";
  const queryNotice = useMemo(() => {
    if (searchParams.get("verified") === "1") {
      return "Tài khoản đã được xác thực. Vui lòng đăng nhập để tiếp tục.";
    }
    if (searchParams.get("changed") === "1") {
      return "Đổi mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.";
    }
    if (searchParams.get("reset") === "1") {
      return "Đặt lại mật khẩu thành công. Vui lòng đăng nhập bằng mật khẩu mới.";
    }
    return null;
  }, [searchParams]);

  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [formRest, setFormRest] = useState({
    password: "",
    rememberMe: true,
  });
  const [errors, setErrors] = useState<AdminLoginFieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPendingVerification, setIsPendingVerification] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const values: AdminLoginFormValues = {
    email: emailOverride ?? prefilledEmail,
    password: formRest.password,
    rememberMe: formRest.rememberMe,
  };
  const notice = noticeDismissed ? null : queryNotice;

  const loginMutation = useMutation({
    mutationFn: loginAdmin,
    onSuccess: (response) => {
      queryClient.setQueryData(["auth", "me"], {
        must_change_password: response.must_change_password,
        user: response.user,
        permissions: response.permissions,
      });
      if (response.must_change_password) {
        toast.warning("Vui lòng đổi mật khẩu lần đầu trước khi tiếp tục.");
      } else {
        toast.success(`Chào mừng ${response.user.name} quay trở lại.`);
      }
      router.replace("/admin");
    },
    onError: (err) => {
      const msg = formatAuthErrorMessage(err);
      setServerError(msg);
      toast.error(msg);
      setIsPendingVerification(
        err instanceof Error &&
          err.message === "Account is pending verification"
      );
    },
  });

  function handleFieldChange<K extends keyof AdminLoginFormValues>(
    field: K,
    nextValue: AdminLoginFormValues[K]
  ) {
    if (field === "email") {
      setEmailOverride(nextValue as string);
    } else {
      setFormRest((prev) => ({ ...prev, [field]: nextValue }));
    }
    setServerError(null);
    setIsPendingVerification(false);
    if (field === "email" || field === "password") {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validationErrors = validateLoginForm(values);

    if (validationErrors.email || validationErrors.password) {
      setErrors(validationErrors);
      return;
    }

    setErrors({});
    setServerError(null);
    setNoticeDismissed(true);
    setIsPendingVerification(false);

    loginMutation.mutate({
      email: values.email.trim(),
      password: values.password,
    });
  }

  return (
    <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
      <div className="relative hidden overflow-hidden bg-surface-muted lg:col-span-6 lg:block xl:col-span-7">
        <Image
          src="/banners/banner2.jpg"
          alt="Hoạt động bảo tồn và trồng phục hồi san hô OceanVN"
          fill
          priority
          sizes="(min-width: 1280px) 58vw, (min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
      </div>

      <div className="flex min-h-screen flex-col justify-between bg-background px-6 py-6 sm:px-10 sm:py-8 lg:col-span-6 xl:col-span-5">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Về trang chủ</span>
          </Link>
        </div>

        <div className="mx-auto my-auto w-full max-w-[380px] py-10">
          <Link href="/" className="inline-flex items-center gap-3">
            <Image
              src="/OceanVN.png"
              alt="Logo OceanVN"
              width={36}
              height={36}
              priority
              className="h-9 w-9 shrink-0 object-contain"
            />
            <div className="flex flex-col">
              <span className="text-sm font-semibold tracking-tight text-foreground">
                Sinh vật biển Việt Nam
              </span>
              <span className="text-xs text-foreground-muted">
                Cổng quản trị dữ liệu
              </span>
            </div>
          </Link>

          <div className="mt-8">
            <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
              Đăng nhập
            </h1>
            <p className="mt-1 text-sm text-foreground-muted">
              Dành cho ban biên tập và quản trị viên hệ thống.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
            {notice && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-md border border-status-safe/30 bg-status-safe-soft px-3.5 py-2.5 text-xs leading-relaxed text-status-safe"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {serverError && (
              <div
                role="alert"
                className="space-y-1.5 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{serverError}</span>
                </div>
                {isPendingVerification && (
                  <p className="pl-6">
                    <Link
                      href={`/admin/verify-email${values.email.trim() ? `?email=${encodeURIComponent(values.email.trim())}` : ""}`}
                      className="font-semibold underline hover:opacity-80"
                    >
                      Đi tới trang xác thực OTP ngay
                    </Link>
                  </p>
                )}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="admin-login-email"
                className="block text-xs font-medium text-foreground"
              >
                Email
              </label>
              <input
                id="admin-login-email"
                name="email"
                type="email"
                autoComplete="username"
                disabled={loginMutation.isPending}
                value={values.email}
                onChange={(e) => handleFieldChange("email", e.target.value)}
                placeholder="admin@oceanvn.org"
                aria-invalid={Boolean(errors.email)}
                className={cn(
                  "h-10 w-full rounded-md border bg-background px-3 text-sm text-foreground transition-colors placeholder:text-foreground-subtle focus:outline-none disabled:opacity-60",
                  errors.email
                    ? "border-status-danger focus:border-status-danger"
                    : "border-border-strong focus:border-foreground"
                )}
              />
              {errors.email && (
                <p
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
                className="block text-xs font-medium text-foreground"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <input
                  id="admin-login-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  disabled={loginMutation.isPending}
                  value={values.password}
                  onChange={(e) =>
                    handleFieldChange("password", e.target.value)
                  }
                  placeholder="••••••••"
                  aria-invalid={Boolean(errors.password)}
                  className={cn(
                    "h-10 w-full rounded-md border bg-background pr-10 pl-3 text-sm text-foreground transition-colors placeholder:text-foreground-subtle focus:outline-none disabled:opacity-60",
                    errors.password
                      ? "border-status-danger focus:border-status-danger"
                      : "border-border-strong focus:border-foreground"
                  )}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-foreground-muted hover:bg-surface-muted hover:text-foreground"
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
                  className="h-3.5 w-3.5 accent-foreground"
                />
                <span>Ghi nhớ đăng nhập</span>
              </label>

              <Link
                href="/admin/forgot-password"
                className="text-xs font-medium text-brand-steel hover:text-foreground hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loginMutation.isPending}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-foreground px-4 text-sm font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loginMutation.isPending && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{loginMutation.isPending ? "Đang đăng nhập..." : "Đăng nhập"}</span>
            </button>

            <div className="border-t border-border pt-4 text-center text-xs text-foreground-muted">
              Tài khoản mới chưa kích hoạt?{" "}
              <Link
                href="/admin/verify-email"
                className="font-medium text-foreground hover:underline"
              >
                Xác thực bằng mã OTP
              </Link>
            </div>
          </form>
        </div>

        <p className="text-center text-xs text-foreground-subtle lg:text-left">
          © {currentYear} OceanVN
        </p>
      </div>
    </div>
  );
}
