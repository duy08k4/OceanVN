"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  FileSpreadsheet,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";
import { formatDateTimeVi } from "@/src/lib/format";
import { useIsMobileDevice } from "@/src/lib/device";
import { hasAnyPermission, isFullAccessRole } from "@/src/lib/permissions";
import {
  AUDIT_ACTION_LABELS,
  formatAdminErrorMessage,
} from "@/src/screens/Admin/adminConfig";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import {
  AccountStatusBadge,
  AuditActionBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import {
  ADMIN_DASHBOARD_QUERY_KEYS,
  fetchDashboardDocumentsCount,
  fetchDashboardPermissionGroupsCount,
  fetchDashboardPostsSummary,
  fetchDashboardRecentAuditLogs,
  fetchDashboardSpeciesCount,
  fetchDashboardUsersSummary,
} from "./service";

interface ShortcutItem {
  label: string;
  href: string;
  meta: string;
  requiredPermissions?: string[];
  superadminOnly?: boolean;
}

export default function AdminDashboardPage() {
  const isMobileDevice = useIsMobileDevice();
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const isSuperadmin = isFullAccessRole(role);
  const hasSession = Boolean(sessionQuery.data);

  const canImportSpecies = hasAnyPermission(role, permissions, [
    "species::record::bulk_create",
  ]);
  const canCreatePost = hasAnyPermission(role, permissions, [
    "posts::record::create",
  ]);
  const canListAdminPosts = hasAnyPermission(role, permissions, [
    "posts::record::list",
  ]);
  const canListUsers = hasAnyPermission(role, permissions, [
    "users::account::list",
  ]);
  const canListAudit = hasAnyPermission(role, permissions, [
    "audit::log::list",
  ]);

  const speciesCountQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.speciesSummary,
    queryFn: fetchDashboardSpeciesCount,
    enabled: hasSession,
  });

  const documentsCountQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.documentsSummary,
    queryFn: fetchDashboardDocumentsCount,
    enabled: hasSession,
  });

  const postsSummaryQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.postsSummary(canListAdminPosts),
    queryFn: () => fetchDashboardPostsSummary(canListAdminPosts),
    enabled: hasSession,
  });

  const usersSummaryQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.usersSummary,
    queryFn: fetchDashboardUsersSummary,
    enabled: hasSession && canListUsers,
  });

  const auditLogsQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.auditRecent,
    queryFn: fetchDashboardRecentAuditLogs,
    enabled: hasSession && canListAudit,
  });

  const permGroupsCountQuery = useQuery({
    queryKey: ADMIN_DASHBOARD_QUERY_KEYS.permissionGroupsCount,
    queryFn: fetchDashboardPermissionGroupsCount,
    enabled: hasSession && isSuperadmin,
  });

  const summaryItems = [
    {
      label: "Sinh vật biển",
      value: speciesCountQuery.isPending
        ? "..."
        : speciesCountQuery.isError
          ? "—"
          : (speciesCountQuery.data ?? 0),
      detail: "Hồ sơ loài",
      href: "/admin/species",
    },
    {
      label: canListAdminPosts ? "Bài viết & nháp" : "Bài viết công khai",
      value: postsSummaryQuery.isPending
        ? "..."
        : postsSummaryQuery.isError
          ? "—"
          : (postsSummaryQuery.data?.total ?? 0),
      detail:
        postsSummaryQuery.data?.unpublishedCount !== null &&
        postsSummaryQuery.data?.unpublishedCount !== undefined
          ? `${postsSummaryQuery.data.unpublishedCount} chưa xuất bản`
          : "Đã xuất bản",
      href: "/admin/posts",
    },
    {
      label: "Tài liệu khoa học",
      value: documentsCountQuery.isPending
        ? "..."
        : documentsCountQuery.isError
          ? "—"
          : (documentsCountQuery.data ?? 0),
      detail: "Công trình lưu trữ",
      href: "/admin/documents",
    },
    {
      label: "Tài khoản",
      value: !canListUsers
        ? "—"
        : usersSummaryQuery.isPending
          ? "..."
          : usersSummaryQuery.isError
            ? "—"
            : (usersSummaryQuery.data?.activeCount ?? 0),
      detail: !canListUsers
        ? "Cần quyền xem người dùng"
        : usersSummaryQuery.data
          ? `${usersSummaryQuery.data.pendingCount} chờ xác thực`
          : "Đang hoạt động",
      href: "/admin/users",
    },
  ];

  const shortcuts: ShortcutItem[] = [
    {
      label: "Hồ sơ sinh vật biển",
      href: "/admin/species",
      meta: "CRUD & bản đồ",
      requiredPermissions: [
        "species::record::create",
        "species::record::bulk_create",
        "species::record::update",
        "species::record::bulk_update",
        "species::record::delete",
        "species::record::bulk_delete",
      ],
    },
    {
      label: "Thêm nhiều loài",
      href: "/admin/species/import",
      meta: "Excel & thư mục ảnh",
      requiredPermissions: [
        "species::record::bulk_create",
        "species::record::create",
      ],
    },
    {
      label: "Bài viết & hoạt động",
      href: "/admin/posts",
      meta: "Tin tức, nháp",
      requiredPermissions: [
        "posts::record::list",
        "posts::record::read",
        "posts::record::create",
        "posts::record::update",
        "posts::record::delete",
      ],
    },
    {
      label: "Tài liệu khoa học",
      href: "/admin/documents",
      meta: "Thư mục tham khảo",
      requiredPermissions: [
        "documents::record::create",
        "documents::record::update",
        "documents::record::delete",
      ],
    },
    {
      label: "Tổ chức & đóng góp",
      href: "/admin/org",
      meta: "Nội dung công khai",
      requiredPermissions: ["org::info::update"],
    },
    {
      label: "Phân quyền hệ thống",
      href: "/admin/permissions/groups",
      meta: permGroupsCountQuery.data !== undefined
        ? `${permGroupsCountQuery.data} nhóm`
        : "Nhóm quyền",
      superadminOnly: true,
    },
  ].filter((item) => {
    if (isMobileDevice && item.href === "/admin/species/import") {
      return false;
    }
    return hasAnyPermission(
      role,
      permissions,
      item.requiredPermissions,
      item.superadminOnly
    );
  });

  const recentLogs = auditLogsQuery.data ?? [];
  const recentUsers = usersSummaryQuery.data?.recentUsers ?? [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Bảng điều khiển"
        description="Theo dõi số liệu dữ liệu mở và các thay đổi gần nhất trên hệ thống."
        actions={
          <>
            {canImportSpecies && !isMobileDevice && (
              <Link
                href="/admin/species/import"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
              >
                <FileSpreadsheet
                  className="h-3.5 w-3.5 text-foreground-muted"
                  aria-hidden="true"
                />
                <span>Import Excel</span>
              </Link>
            )}
            {canCreatePost && (
              <Link
                href="/admin/posts"
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Viết bài mới</span>
              </Link>
            )}
          </>
        }
      />

      {/* Thanh chỉ số kẻ vạch mảnh */}
      <section
        aria-label="Số liệu tổng quan"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-4"
      >
        {summaryItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="group flex flex-col justify-between bg-background p-3.5 transition-colors hover:bg-surface sm:p-4"
          >
            <span className="text-xs font-medium text-foreground-muted">
              {item.label}
            </span>
            <div className="mt-2 flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-2 sm:gap-y-0.5">
              <span className="font-mono text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {item.value}
              </span>
              <span className="text-[11px] leading-snug text-foreground-subtle group-hover:text-foreground-muted">
                {item.detail}
              </span>
            </div>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Thay đổi gần đây */}
        <section className="overflow-hidden rounded-lg border border-border bg-background lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">
              Thay đổi gần đây
            </h2>
            {canListAudit && (
              <Link
                href="/admin/audit-logs"
                className="text-xs font-medium text-brand-steel hover:text-foreground hover:underline"
              >
                Xem nhật ký
              </Link>
            )}
          </div>

          {!canListAudit ? (
            <div className="px-4 py-8 text-xs text-foreground-muted">
              Tài khoản hiện tại không có quyền xem nhật ký hệ thống (
              <code>audit::log::list</code>).
            </div>
          ) : auditLogsQuery.isPending ? (
            <div className="flex items-center gap-2 px-4 py-8 text-xs text-foreground-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Đang tải nhật ký gần đây...</span>
            </div>
          ) : auditLogsQuery.isError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-6 text-xs text-status-danger">
              <span>{formatAdminErrorMessage(auditLogsQuery.error)}</span>
              <button
                type="button"
                onClick={() => void auditLogsQuery.refetch()}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 font-medium text-foreground hover:bg-surface"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          ) : recentLogs.length === 0 ? (
            <div className="px-4 py-8 text-xs text-foreground-muted">
              Chưa có bản ghi nhật ký thao tác nào.
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {recentLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <AuditActionBadge action={log.action} />
                      <span className="font-mono text-xs text-foreground">
                        {log.target_table}
                      </span>
                      <span className="truncate font-mono text-[11px] text-foreground-subtle">
                        #{log.target_id}
                      </span>
                    </div>
                    <p className="truncate text-xs text-foreground-muted">
                      {AUDIT_ACTION_LABELS[log.action]
                        ? `${AUDIT_ACTION_LABELS[log.action]} • `
                        : ""}
                      {log.actor_name ?? "Hệ thống"}
                      {log.ip_address ? ` • ${log.ip_address}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-foreground-subtle">
                    {formatDateTimeVi(log.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Tài khoản & Truy cập nhanh */}
        <div className="space-y-6 lg:col-span-5">
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Tài khoản quản trị
              </h2>
              {canListUsers && (
                <Link
                  href="/admin/users"
                  className="text-xs font-medium text-brand-steel hover:text-foreground hover:underline"
                >
                  Tất cả ({usersSummaryQuery.data?.total ?? 0})
                </Link>
              )}
            </div>

            {!canListUsers ? (
              <div className="px-4 py-6 text-xs text-foreground-muted">
                Tài khoản hiện tại không có quyền xem danh sách người dùng (
                <code>users::account::list</code>).
              </div>
            ) : usersSummaryQuery.isPending ? (
              <div className="flex items-center gap-2 px-4 py-6 text-xs text-foreground-muted">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang tải danh sách tài khoản...</span>
              </div>
            ) : usersSummaryQuery.isError ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-status-danger">
                <span>{formatAdminErrorMessage(usersSummaryQuery.error)}</span>
                <button
                  type="button"
                  onClick={() => void usersSummaryQuery.refetch()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-3 font-medium text-foreground hover:bg-surface"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Thử lại</span>
                </button>
              </div>
            ) : recentUsers.length === 0 ? (
              <div className="px-4 py-6 text-xs text-foreground-muted">
                Chưa có tài khoản nào trong hệ thống.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {recentUsers.map((user) => (
                  <li
                    key={user.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {user.name}
                      </p>
                      <p className="truncate font-mono text-[11px] text-foreground-muted">
                        {user.email ?? "Chưa có email"}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <RoleBadge role={user.role} />
                      <AccountStatusBadge status={user.account_status} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Truy cập nhanh
              </h2>
            </div>
            {shortcuts.length === 0 ? (
              <div className="px-4 py-6 text-xs text-foreground-muted">
                Chưa có lối tắt khả dụng theo quyền hiện tại.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {shortcuts.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="group flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-surface"
                    >
                      <span className="font-medium text-foreground">
                        {item.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs text-foreground-subtle group-hover:text-foreground">
                        <span>{item.meta}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
