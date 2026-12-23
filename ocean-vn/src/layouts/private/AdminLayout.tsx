"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, LogOut, ShieldAlert } from "lucide-react";
import { clearAccessToken } from "@/src/lib/apiClient";
import { canAccessAdminPortal } from "@/src/lib/permissions";
import {
  fetchCurrentSession,
  logoutAdmin,
} from "@/src/screens/AdminLogin/service";
import AdminSidebar from "./components/AdminSidebar";
import AdminTopbar from "./components/AdminTopbar";
import ForceChangePasswordScreen from "./components/ForceChangePasswordScreen";

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const logoutMutation = useMutation({
    mutationFn: logoutAdmin,
    onSettled: () => {
      clearAccessToken();
      queryClient.clear();
      toast.info("Đã đăng xuất khỏi hệ thống.");
      router.replace("/admin/login");
    },
  });

  useEffect(() => {
    if (sessionQuery.isError) {
      clearAccessToken();
      queryClient.removeQueries({ queryKey: ["auth", "me"] });
      router.replace("/admin/login");
    }
  }, [sessionQuery.isError, queryClient, router]);

  function handleLogout() {
    if (logoutMutation.isPending) return;
    logoutMutation.mutate();
  }

  if (sessionQuery.isPending) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="flex items-center gap-2.5 text-sm text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang xác thực phiên quản trị...</span>
        </div>
      </div>
    );
  }

  if (sessionQuery.isError || !sessionQuery.data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="flex items-center gap-2.5 text-sm text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang chuyển hướng tới trang đăng nhập...</span>
        </div>
      </div>
    );
  }

  const session = sessionQuery.data;

  if (!canAccessAdminPortal(session.user.role)) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10 text-foreground">
        <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-elevated sm:p-8">
          <div className="flex items-start gap-3">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-status-danger"
              aria-hidden="true"
            />
            <div className="space-y-1.5">
              <h1 className="text-base font-semibold text-foreground">
                Không có quyền truy cập cổng quản trị
              </h1>
              <p className="text-xs leading-relaxed text-foreground-muted">
                Tài khoản{" "}
                <span className="font-mono text-foreground">
                  {session.user.email ?? session.user.name}
                </span>{" "}
                không thuộc nhóm vai trò được phép truy cập cổng quản trị (Lead
                Developer / Superadmin / Developer / Operator / Member).
              </p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2">
            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground-secondary hover:bg-surface hover:text-foreground"
            >
              Về trang chủ
            </Link>
            <button
              type="button"
              disabled={logoutMutation.isPending}
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (session.must_change_password) {
    return (
      <ForceChangePasswordScreen
        userName={session.user.name}
        userEmail={session.user.email}
        onLogout={handleLogout}
        loggingOut={logoutMutation.isPending}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userRole={session.user.role}
        permissions={session.permissions}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopbar
          userName={session.user.name}
          userRole={session.user.role}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onLogout={handleLogout}
          loggingOut={logoutMutation.isPending}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
