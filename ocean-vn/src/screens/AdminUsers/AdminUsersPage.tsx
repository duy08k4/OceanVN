"use client";

import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, RefreshCw, Search, UserCog } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { useResponsiveAdminPagination } from "@/src/lib/device";
import { formatDateTimeVi } from "@/src/lib/format";
import {
  hasAnyPermission,
  isFullAccessRole,
  ROLE_DEFINITIONS,
  USER_ROLE_ORDER,
} from "@/src/lib/permissions";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import {
  AccountStatusBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type {
  AccountStatus,
  AdminUser,
  AdminUserListItem,
  UserRole,
} from "@/src/types";
import CreateAccountModal from "./components/CreateAccountModal";
import UserDetailDrawer from "./components/UserDetailDrawer";
import { ADMIN_USERS_QUERY_KEYS, fetchAdminUsers } from "./service";

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const currentUserId = sessionQuery.data?.user.id ?? null;
  const isSuperadmin = isFullAccessRole(role);
  const canReadDetail = hasAnyPermission(role, permissions, [
    "users::account::read",
  ]);
  const canUpdateProfile = hasAnyPermission(role, permissions, [
    "users::profile::update",
  ]);
  const canUpdateStatus = hasAnyPermission(role, permissions, [
    "users::status::update",
  ]);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | AccountStatus>("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "name_asc">(
    "newest"
  );
  const { page, pageSize, setPage } = useResponsiveAdminPagination();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<
    AdminUserListItem | AdminUser | null
  >(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listParams = {
    page,
    limit: pageSize,
    search: debouncedSearch || undefined,
    role: roleFilter,
    status: statusFilter,
    sort: sortOrder,
  };

  const usersQuery = useQuery({
    queryKey: ADMIN_USERS_QUERY_KEYS.list(listParams),
    queryFn: () => fetchAdminUsers(listParams),
    placeholderData: (prev) => prev,
  });

  const users = usersQuery.data?.items ?? [];
  const total = usersQuery.data?.total ?? 0;
  const totalPages = usersQuery.data?.total_pages ?? 1;
  const currentPage = usersQuery.data?.page ?? page;

  useEffect(() => {
    if (usersQuery.isError && !usersQuery.isFetching) {
      toast.error(formatAdminErrorMessage(usersQuery.error), {
        id: "admin-users-load-error",
      });
    }
  }, [usersQuery.isError, usersQuery.isFetching, usersQuery.error]);

  async function handleAccountCreated() {
    setCreateOpen(false);
    setPage(1);
    await queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all });
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Người dùng & Tài khoản"
        description="Quản lý hồ sơ thành viên, trạng thái kích hoạt và vai trò truy cập."
        meta={`${total} tài khoản`}
        isUpdating={usersQuery.isFetching && !usersQuery.isPending}
        actions={
          isSuperadmin ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tạo tài khoản</span>
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
        <div className="relative sm:col-span-3 lg:flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo tên, email, số điện thoại..."
            className="h-9 w-full rounded-md border border-border-strong bg-background pr-3 pl-9 text-sm focus:border-foreground focus:outline-none"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as "all" | UserRole);
            setPage(1);
          }}
          aria-label="Lọc theo vai trò"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
        >
          <option value="all">Tất cả vai trò</option>
          {USER_ROLE_ORDER.map((roleOption) => (
            <option key={roleOption} value={roleOption}>
              {ROLE_DEFINITIONS[roleOption].label}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as "all" | AccountStatus);
            setPage(1);
          }}
          aria-label="Lọc theo trạng thái"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="active">Hoạt động</option>
          <option value="pending_verification">Chờ xác thực</option>
          <option value="blocked">Đã khóa</option>
        </select>

        <select
          value={sortOrder}
          onChange={(e) => {
            setSortOrder(
              e.target.value as "newest" | "oldest" | "name_asc"
            );
            setPage(1);
          }}
          aria-label="Sắp xếp"
          className="h-9 w-full min-w-0 rounded-md border border-border-strong bg-background px-3 text-xs font-medium lg:w-auto"
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="name_asc">Tên A–Z</option>
        </select>
      </div>

      {usersQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách tài khoản...</span>
        </div>
      ) : usersQuery.isError && users.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatAdminErrorMessage(usersQuery.error)}</span>
          <button
            type="button"
            onClick={() => void usersQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {usersQuery.isError && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-2.5 text-xs text-status-danger">
              <span>{formatAdminErrorMessage(usersQuery.error)}</span>
              <button
                type="button"
                onClick={() => void usersQuery.refetch()}
                className="inline-flex h-7 items-center gap-1 rounded-md border border-status-danger/30 bg-background px-2.5 font-medium text-foreground hover:bg-surface"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Thử lại</span>
              </button>
            </div>
          )}
          <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div
            className={cn(
              "divide-y divide-border transition-opacity duration-150 md:hidden",
              usersQuery.isFetching &&
                !usersQuery.isPending &&
                "pointer-events-none opacity-60"
            )}
          >
            {users.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Không tìm thấy tài khoản nào phù hợp.
              </p>
            ) : (
              users.map((user) => (
                <div key={user.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">
                        {user.name}
                      </p>
                      <p className="truncate font-mono text-xs text-foreground-muted">
                        {user.email ?? "Chưa có email"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedUser(user)}
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                    >
                      <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Chi tiết</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                    <RoleBadge role={user.role} />
                    <AccountStatusBadge status={user.account_status} />
                    {isFullAccessRole(user.role) ? (
                      <span className="text-foreground-muted">
                        Toàn quyền mặc định
                      </span>
                    ) : user.permission_group_name ? (
                      <span className="rounded border border-border bg-surface px-2 py-0.5 text-foreground-secondary">
                        {user.permission_group_name}
                      </span>
                    ) : null}
                  </div>

                  <p className="font-mono text-[11px] text-foreground-subtle">
                    Đăng nhập gần nhất:{" "}
                    {user.last_login_at
                      ? formatDateTimeVi(user.last_login_at)
                      : "Chưa đăng nhập"}
                  </p>
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[800px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="px-4 py-2.5">Người dùng</th>
                  <th className="px-3 py-2.5">Vai trò</th>
                  <th className="px-3 py-2.5">Trạng thái</th>
                  <th className="px-3 py-2.5">Nhóm quyền</th>
                  <th className="px-3 py-2.5">Đăng nhập gần nhất</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody
                className={cn(
                  "divide-y divide-border transition-opacity duration-150",
                  usersQuery.isFetching &&
                    !usersQuery.isPending &&
                    "pointer-events-none opacity-60"
                )}
              >
                {users.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Không tìm thấy tài khoản nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  users.map((user) => (
                    <tr key={user.id} className="hover:bg-surface/70">
                      <td className="px-4 py-3">
                        <p className="font-medium text-foreground">{user.name}</p>
                        <p className="font-mono text-xs text-foreground-muted">
                          {user.email ?? "Chưa có email"}
                        </p>
                      </td>
                      <td className="px-3 py-3">
                        <RoleBadge role={user.role} />
                      </td>
                      <td className="px-3 py-3">
                        <AccountStatusBadge status={user.account_status} />
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {isFullAccessRole(user.role) ? (
                          <span className="text-foreground-muted">
                            Toàn quyền mặc định
                          </span>
                        ) : user.permission_group_name ? (
                          <span className="inline-block rounded border border-border bg-surface px-2 py-0.5 text-foreground-secondary">
                            {user.permission_group_name}
                          </span>
                        ) : (
                          <span className="text-foreground-subtle">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-foreground-muted">
                        {user.last_login_at
                          ? formatDateTimeVi(user.last_login_at)
                          : "Chưa đăng nhập"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedUser(user)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                        >
                          <UserCog className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Chi tiết</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 || total > pageSize ? (
            <AdminPagination
              page={currentPage}
              pageSize={pageSize}
              total={total}
              itemLabel="tài khoản"
              onPageChange={setPage}
            />
          ) : null}
          </div>
        </div>
      )}

      {isSuperadmin && (
        <CreateAccountModal
          key={createOpen ? "create-open" : "create-closed"}
          open={createOpen}
          actorRole={role}
          onClose={() => setCreateOpen(false)}
          onCreate={() => void handleAccountCreated()}
        />
      )}

      <UserDetailDrawer
        open={Boolean(selectedUser)}
        initialUser={selectedUser}
        currentUserId={currentUserId}
        actorRole={role}
        isSuperadmin={isSuperadmin}
        canReadDetail={canReadDetail}
        canUpdateProfile={canUpdateProfile}
        canUpdateStatus={canUpdateStatus}
        onClose={() => setSelectedUser(null)}
        onUpdated={(updated) => setSelectedUser(updated)}
      />
    </div>
  );
}
