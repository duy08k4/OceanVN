import React from "react";
import Link from "next/link";
import { ArrowRight, FileSpreadsheet, Plus } from "lucide-react";
import { formatDateTimeVi } from "@/src/lib/format";
import {
  MOCK_ADMIN_USERS,
  MOCK_AUDIT_LOGS,
  MOCK_PERMISSION_GROUPS,
} from "@/src/screens/Admin/adminData";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import {
  AccountStatusBadge,
  AuditActionBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import { MOCK_POSTS } from "@/src/screens/Activities/activitiesData";
import { BASE_MOCK_DOCUMENTS } from "@/src/screens/Document/documentData";
import { BASE_MOCK_SPECIES } from "@/src/screens/Species/speciesData";

const WORKSPACE_SHORTCUTS = [
  { label: "Hồ sơ sinh vật biển", href: "/admin/species", meta: "CRUD & bản đồ" },
  { label: "Import loài từ Excel", href: "/admin/species/import", meta: "Tải hàng loạt" },
  { label: "Bài viết & hoạt động", href: "/admin/posts", meta: "Tin tức, nháp" },
  { label: "Tài liệu khoa học", href: "/admin/documents", meta: "Thư mục tham khảo" },
  { label: "Tổ chức & đóng góp", href: "/admin/org", meta: "Nội dung công khai" },
  { label: "Phân quyền hệ thống", href: "/admin/permissions/groups", meta: `${MOCK_PERMISSION_GROUPS.length} nhóm` },
];

export default function AdminDashboardPage() {
  const draftCount = MOCK_POSTS.filter(
    (p) => p.post_type === "draft" || p.published_at === null
  ).length;
  const pendingUsers = MOCK_ADMIN_USERS.filter(
    (u) => u.account_status === "pending_verification"
  );
  const activeUsersCount = MOCK_ADMIN_USERS.filter(
    (u) => u.account_status === "active"
  ).length;

  const summaryItems = [
    {
      label: "Sinh vật biển",
      value: BASE_MOCK_SPECIES.length,
      detail: "Hồ sơ loài",
      href: "/admin/species",
    },
    {
      label: "Bài viết & nháp",
      value: MOCK_POSTS.length,
      detail: `${draftCount} bản nháp / chưa đăng`,
      href: "/admin/posts",
    },
    {
      label: "Tài liệu khoa học",
      value: BASE_MOCK_DOCUMENTS.length,
      detail: "Công trình lưu trữ",
      href: "/admin/documents",
    },
    {
      label: "Tài khoản",
      value: activeUsersCount,
      detail: `${pendingUsers.length} chờ xác thực`,
      href: "/admin/users",
    },
  ];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Bảng điều khiển"
        description="Theo dõi số liệu dữ liệu mở và các thay đổi gần nhất trên hệ thống."
        actions={
          <>
            <Link
              href="/admin/species/import"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
              <span>Import Excel</span>
            </Link>
            <Link
              href="/admin/posts"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Viết bài mới</span>
            </Link>
          </>
        }
      />

      {/* Thanh chỉ số kẻ vạch mảnh */}
      <section
        aria-label="Số liệu tổng quan"
        className="grid grid-cols-2 divide-y divide-border overflow-hidden rounded-lg border border-border bg-background sm:grid-cols-4 sm:divide-x sm:divide-y-0"
      >
        {summaryItems.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="group flex flex-col justify-between p-4 transition-colors hover:bg-surface"
          >
            <span className="text-xs font-medium text-foreground-muted">
              {item.label}
            </span>
            <div className="mt-2 flex items-baseline justify-between gap-2">
              <span className="font-mono text-2xl font-semibold tracking-tight text-foreground">
                {item.value}
              </span>
              <span className="text-[11px] text-foreground-subtle group-hover:text-foreground-muted">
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
            <Link
              href="/admin/audit-logs"
              className="text-xs font-medium text-brand-steel hover:text-foreground hover:underline"
            >
              Xem nhật ký
            </Link>
          </div>

          <ul className="divide-y divide-border">
            {MOCK_AUDIT_LOGS.slice(0, 6).map((log) => (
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
        </section>

        {/* Tài khoản & Truy cập nhanh */}
        <div className="space-y-6 lg:col-span-5">
          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Tài khoản quản trị
              </h2>
              <Link
                href="/admin/users"
                className="text-xs font-medium text-brand-steel hover:text-foreground hover:underline"
              >
                Tất cả ({MOCK_ADMIN_USERS.length})
              </Link>
            </div>

            <ul className="divide-y divide-border">
              {MOCK_ADMIN_USERS.slice(0, 4).map((user) => (
                <li
                  key={user.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {user.name}
                    </p>
                    <p className="truncate font-mono text-[11px] text-foreground-muted">
                      {user.email}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <RoleBadge role={user.role} />
                    <AccountStatusBadge status={user.account_status} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="overflow-hidden rounded-lg border border-border bg-background">
            <div className="border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Truy cập nhanh
              </h2>
            </div>
            <ul className="divide-y divide-border">
              {WORKSPACE_SHORTCUTS.map((item) => (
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
          </section>
        </div>
      </div>
    </div>
  );
}
