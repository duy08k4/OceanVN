import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ThemeToggle from "@/src/components/ThemeToggle";

interface AdminAuthShellProps {
  title: string;
  subtitle: string;
  backHref?: string;
  backLabel?: string;
  bannerSrc?: string;
  bannerBadge?: string;
  children: React.ReactNode;
}

export default function AdminAuthShell({
  title,
  subtitle,
  backHref = "/admin/login",
  backLabel = "Quay lại đăng nhập",
  bannerSrc = "/banners/banner1.jpg",
  bannerBadge = "Khảo sát đa dạng sinh học • SVBVN",
  children,
}: AdminAuthShellProps) {
  const currentYear = new Date().getFullYear();

  return (
    <div className="grid min-h-screen w-full grid-cols-1 lg:grid-cols-12">
      <div className="relative hidden overflow-hidden bg-surface-muted lg:col-span-6 lg:block xl:col-span-7">
        <Image
          src={bannerSrc}
          alt={bannerBadge}
          fill
          priority
          sizes="(min-width: 1280px) 58vw, (min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
        <span className="glass-badge absolute bottom-5 left-5 font-mono text-[11px] font-medium">
          {bannerBadge}
        </span>
      </div>

      <div className="flex min-h-screen flex-col justify-between bg-background px-6 py-6 sm:px-10 sm:py-8 lg:col-span-6 xl:col-span-5">
        <div className="flex items-center justify-between">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted transition-colors hover:text-foreground sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{backLabel}</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] text-foreground-subtle">
              SVBVN Admin
            </span>
            <ThemeToggle className="h-8 w-8" />
          </div>
        </div>

        <div className="mx-auto my-auto w-full max-w-[400px] py-10">
          <Link href="/" className="inline-flex items-center gap-3">
            <Image
              src="/OceanVN.png"
              alt="Logo SVBVN"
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
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-foreground-muted">
              {subtitle}
            </p>
          </div>

          <div className="mt-7">{children}</div>
        </div>

        <p className="text-center text-xs text-foreground-subtle lg:text-left">
          © {currentYear} SVBVN • Chỉ dành cho tài khoản được cấp quyền
        </p>
      </div>
    </div>
  );
}
