"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeartHandshake, Menu, X } from "lucide-react";
import ThemeToggle from "@/src/components/ThemeToggle";
import { cn } from "@/src/lib/cn";

export interface NavItem {
  label: string;
  href: string;
  isAccent?: boolean;
}

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { label: "Trang chủ", href: "/" },
  { label: "Về chúng tôi", href: "/about" },
  { label: "Hoạt động", href: "/activities" },
  { label: "Dữ liệu sinh vật", href: "/species" },
  { label: "Tài liệu", href: "/document" },
  { label: "Liên hệ", href: "/contact" },
  { label: "Đóng góp", href: "/contribution", isAccent: true },
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export default function PublicHeader() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 glass-panel border-x-0 border-t-0">
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-[linear-gradient(90deg,var(--brand-sky)_0%,var(--brand-steel)_92%,var(--brand-coral)_100%)]"
      />
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[72px] lg:px-8">
        {/* Phần 1: Logo SVBVN + Tên tổ chức */}
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-3 rounded-lg py-1 pr-2 transition-opacity hover:opacity-90"
          onClick={() => setMobileMenuOpen(false)}
        >
          <Image
            src="/OceanVN.png"
            alt="Logo SVBVN - Sinh vật biển Việt Nam"
            width={44}
            height={44}
            priority
            className="h-10 w-10 shrink-0 object-contain sm:h-11 sm:w-11"
          />
          <div className="flex flex-col">
            <span className="text-xs font-bold tracking-wide text-foreground uppercase sm:text-sm">
              Sinh vật biển Việt Nam
            </span>
            <span className="text-[11px] font-medium tracking-wide text-brand-steel">
              SVBVN • Dữ liệu Mở
            </span>
          </div>
        </Link>

        {/* Phần 2: Navigation Desktop */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center gap-1 lg:flex"
        >
          {PUBLIC_NAV_ITEMS.map((item) => {
            const active = isRouteActive(pathname, item.href);

            if (item.isAccent) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "motion-btn ml-2 inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-semibold whitespace-nowrap",
                    active
                      ? "bg-brand-coral text-white shadow-xs"
                      : "bg-brand-coral-soft text-brand-coral hover:bg-brand-coral hover:text-white"
                  )}
                >
                  <HeartHandshake className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </Link>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                data-active={active ? "true" : "false"}
                className={cn(
                  "motion-nav-link motion-btn rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap",
                  active
                    ? "bg-brand-sky-soft font-semibold text-brand-sky-dark"
                    : "text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Chuyển giao diện Sáng/Tối + Nút mở menu trên Mobile / Tablet */}
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle className="motion-btn h-9 w-9 sm:h-10 sm:w-10" />

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="public-mobile-nav"
            aria-label={mobileMenuOpen ? "Đóng menu" : "Mở menu"}
            className="motion-btn inline-flex h-10 w-10 items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-surface-muted lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Menu Mobile / Tablet */}
      {mobileMenuOpen && (
        <nav
          id="public-mobile-nav"
          aria-label="Điều hướng di động"
          className="motion-panel-drop border-t border-border bg-background/95 px-4 py-3 backdrop-blur-md lg:hidden"
        >
          <ul className="mx-auto flex max-w-7xl flex-col gap-1">
            {PUBLIC_NAV_ITEMS.map((item) => {
              const active = isRouteActive(pathname, item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
                      item.isAccent
                        ? active
                          ? "bg-brand-coral font-semibold text-white"
                          : "bg-brand-coral-soft font-semibold text-brand-coral hover:bg-brand-coral hover:text-white"
                        : active
                          ? "bg-brand-sky-soft font-semibold text-brand-sky-dark"
                          : "text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
                    )}
                  >
                    <span>{item.label}</span>
                    {item.isAccent && (
                      <HeartHandshake className="h-4 w-4 shrink-0" aria-hidden="true" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}
