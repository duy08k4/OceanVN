"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  ExternalLink,
  Loader2,
  LogOut,
  Menu,
  UserCircle2,
} from "lucide-react";
import ThemeToggle from "@/src/components/ThemeToggle";
import type { UserRole } from "@/src/types";
import { getAdminBreadcrumbs } from "./adminNav";

interface AdminTopbarProps {
  userName: string;
  userRole: UserRole | null;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
  loggingOut?: boolean;
}

const ROLE_BADGE_LABELS: Record<UserRole, string> = {
  superadmin: "Superadmin",
  operator: "Operator",
  user: "User",
};

export default function AdminTopbar({
  userName,
  userRole,
  onOpenMobileMenu,
  onLogout,
  loggingOut = false,
}: AdminTopbarProps) {
  const pathname = usePathname();
  const crumbs = getAdminBreadcrumbs(pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background">
      <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu quản trị"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground transition-colors hover:bg-surface-muted lg:hidden"
          >
            <Menu className="h-4 w-4" aria-hidden="true" />
          </button>

          <nav
            aria-label="Vị trí hiện tại"
            className="flex min-w-0 items-center gap-1.5 text-[13px]"
          >
            <Link
              href="/admin"
              className="hidden text-foreground-muted transition-colors hover:text-foreground sm:inline"
            >
              Quản trị
            </Link>
            {crumbs.map((segment, index) => {
              const isLast = index === crumbs.length - 1;
              return (
                <React.Fragment key={`${index}-${segment}`}>
                  <ChevronRight
                    className="hidden h-3.5 w-3.5 shrink-0 text-foreground-subtle sm:inline"
                    aria-hidden="true"
                  />
                  <span
                    className={
                      isLast
                        ? "truncate font-semibold text-foreground"
                        : "hidden truncate text-foreground-muted md:inline"
                    }
                  >
                    {segment}
                  </span>
                </React.Fragment>
              );
            })}
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle showLabel />

          <Link
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground-secondary transition-colors hover:bg-surface hover:text-foreground sm:inline-flex"
          >
            <span>Trang công khai</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <Link
            href="/admin/profile"
            className="inline-flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface"
          >
            <UserCircle2
              className="h-3.5 w-3.5 shrink-0 text-foreground-muted"
              aria-hidden="true"
            />
            <span className="hidden max-w-[140px] truncate md:inline">
              {userName}
            </span>
            {userRole && (
              <span className="hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-foreground-muted lg:inline">
                {ROLE_BADGE_LABELS[userRole]}
              </span>
            )}
          </Link>

          <button
            type="button"
            disabled={loggingOut}
            onClick={onLogout}
            title="Đăng xuất"
            aria-label="Đăng xuất"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted transition-colors hover:bg-surface hover:text-foreground disabled:opacity-60"
          >
            {loggingOut ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
