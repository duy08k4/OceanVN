"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Building2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Fish,
  LayoutDashboard,
  Newspaper,
  ShieldAlert,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { useIsMobileDevice } from "@/src/lib/device";
import {
  ADMIN_NAV_GROUPS,
  filterAdminNavGroups,
  type AdminNavIconKey,
  type AdminNavItem,
} from "./adminNav";
import type { UserRole } from "@/src/types";

interface AdminSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userRole: UserRole | null;
  permissions: string[];
}

const NAV_ICONS: Record<
  AdminNavIconKey,
  React.ComponentType<{ className?: string }>
> = {
  overview: LayoutDashboard,
  species: Fish,
  iucn: ShieldAlert,
  posts: Newspaper,
  documents: BookOpen,
  org: Building2,
  users: Users,
  permissions: ShieldCheck,
  audit: ClipboardList,
  profile: UserCircle2,
};

function isExactOrSubroute(pathname: string, href: string): boolean {
  if (href === "/admin") return pathname === "/admin";
  if (href === "/admin/species") return pathname === "/admin/species";
  if (href === "/admin/org") return pathname === "/admin/org";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function hasActiveChild(pathname: string, item: AdminNavItem): boolean {
  if (!item.children?.length) return false;
  return item.children.some((child) => isExactOrSubroute(pathname, child.href));
}

function SidebarContent({
  pathname,
  userRole,
  permissions,
  onNavigate,
}: {
  pathname: string;
  userRole: UserRole | null;
  permissions: string[];
  onNavigate?: () => void;
}) {
  const isMobileDevice = useIsMobileDevice();
  const navGroups = useMemo(
    () => filterAdminNavGroups(userRole, permissions),
    [userRole, permissions]
  );

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const group of ADMIN_NAV_GROUPS) {
      for (const item of group.items) {
        if (item.children?.length) {
          initial[item.href] =
            item.href === "/admin/species" ||
            item.href === "/admin/org" ||
            hasActiveChild(pathname, item);
        }
      }
    }
    return initial;
  });

  function toggleGroupItem(href: string) {
    setExpanded((prev) => ({ ...prev, [href]: !prev[href] }));
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
        <Link
          href="/admin"
          onClick={onNavigate}
          className="flex items-center gap-2.5"
        >
          <Image
            src="/OceanVN.png"
            alt="Logo SVBVN"
            width={28}
            height={28}
            className="h-7 w-7 shrink-0 object-contain"
          />
          <div className="flex flex-col leading-tight">
            <span className="text-[13px] font-semibold tracking-tight text-foreground">
              SVBVN
            </span>
            <span className="text-[11px] text-foreground-muted">
              Quản trị dữ liệu
            </span>
          </div>
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Đóng thanh điều hướng"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-foreground lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav
        aria-label="Điều hướng quản trị"
        className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="px-2.5 pb-1.5 text-[11px] font-medium text-foreground-subtle">
              {group.title}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = NAV_ICONS[item.icon];
                const children = item.children;

                if (children?.length) {
                  const childActive = hasActiveChild(pathname, item);
                  const isOpen = expanded[item.href] || childActive;

                  return (
                    <li key={item.href}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => toggleGroupItem(item.href)}
                        className={cn(
                          "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                          childActive
                            ? "font-semibold text-foreground"
                            : "font-medium text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              childActive
                                ? "text-foreground"
                                : "text-foreground-subtle"
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {isOpen ? (
                          <ChevronDown
                            className="h-3.5 w-3.5 shrink-0 text-foreground-subtle"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0 text-foreground-subtle"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {isOpen && (
                        <ul className="mt-0.5 ml-[19px] space-y-0.5 border-l border-border pl-3">
                          {children.map((child) => {
                            const active = isExactOrSubroute(
                              pathname,
                              child.href
                            );
                            return (
                              <li key={child.href}>
                                <Link
                                  href={child.href}
                                  onClick={onNavigate}
                                  className={cn(
                                    "-ml-[13px] flex items-center justify-between gap-2 border-l py-1.5 pl-3 text-[13px] transition-colors",
                                    active
                                      ? "border-foreground font-semibold text-foreground"
                                      : "border-transparent font-normal text-foreground-muted hover:border-border-strong hover:text-foreground"
                                  )}
                                >
                                  <span className="truncate">{child.label}</span>
                                  {isMobileDevice &&
                                    child.href === "/admin/species/import" && (
                                      <span className="shrink-0 rounded border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground-subtle">
                                        Chỉ PC
                                      </span>
                                    )}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </li>
                  );
                }

                const active = isExactOrSubroute(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                        active
                          ? "border border-border bg-background font-semibold text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
                          : "border border-transparent font-medium text-foreground-secondary hover:bg-surface-muted hover:text-foreground"
                      )}
                    >
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0",
                          active ? "text-foreground" : "text-foreground-subtle"
                        )}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-border px-4 py-3 text-[11px] text-foreground-subtle">
        Sinh vật biển Việt Nam • Cổng nội bộ
      </div>
    </div>
  );
}

export default function AdminSidebar({
  mobileOpen,
  onCloseMobile,
  userRole,
  permissions,
}: AdminSidebarProps) {
  const pathname = usePathname();

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-border bg-surface lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent
            pathname={pathname}
            userRole={userRole}
            permissions={permissions}
          />
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-foreground/25 lg:hidden"
          onClick={onCloseMobile}
        >
          <aside
            className="h-full w-68 max-w-[85vw] border-r border-border bg-surface shadow-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <SidebarContent
              pathname={pathname}
              userRole={userRole}
              permissions={permissions}
              onNavigate={onCloseMobile}
            />
          </aside>
        </div>
      )}
    </>
  );
}
