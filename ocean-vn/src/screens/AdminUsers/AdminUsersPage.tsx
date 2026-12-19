"use client";

import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Search, UserCog } from "lucide-react";
import { formatDateTimeVi, normalizeVietnameseText } from "@/src/lib/format";
import { MOCK_ADMIN_USERS } from "@/src/screens/Admin/adminData";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import AdminPagination from "@/src/screens/Admin/components/AdminPagination";
import {
  AccountStatusBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { AccountStatus, AdminUser, UserRole } from "@/src/types";
import CreateAccountModal from "./components/CreateAccountModal";
import UserDetailDrawer from "./components/UserDetailDrawer";

const PAGE_SIZE = 10;

export default function AdminUsersPage() {
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });
  const isSuperadmin = sessionQuery.data?.user.role === "superadmin";

  const [users, setUsers] = useState<AdminUser[]>(MOCK_ADMIN_USERS);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | UserRole>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | AccountStatus>("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "name_asc">(
    "newest"
  );
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const filtered = useMemo(() => {
    const q = normalizeVietnameseText(search);
    const list = users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter !== "all" && u.account_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return [
        u.name,
        u.email ?? "",
        u.phone ?? "",
        u.permission_group_name ?? "",
      ].some((f) => normalizeVietnameseText(f).includes(q));
    });

    return [...list].sort((a, b) => {
      if (sortOrder === "name_asc") return a.name.localeCompare(b.name, "vi");
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return sortOrder === "newest" ? tb - ta : ta - tb;
    });
  }, [users, search, roleFilter, statusFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedUsers = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  function handleCreateUser(newUser: AdminUser) {
    setUsers((prev) => [newUser, ...prev]);
    setCreateOpen(false);
    setPage(1);
    setNotice(
      `Đã tạo tài khoản cho ${newUser.email}. Tài khoản đang chờ xác thực email qua mã OTP 6 chữ số và sẽ bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên.`
    );
  }

  function handleSaveProfile(userId: string, patch: Partial<AdminUser>) {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, ...patch, updated_at: new Date().toISOString() }
          : u
      )
    );
    const msg = "Đã cập nhật thông tin người dùng.";
    setNotice(msg);
    toast.success(msg);
  }

  function handleChangeStatus(userId: string, status: AccountStatus) {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, account_status: status, updated_at: new Date().toISOString() }
          : u
      )
    );
    const msg =
      status === "blocked"
        ? "Đã khóa tài khoản và thu hồi các phiên đăng nhập hiện có."
        : "Đã kích hoạt tài khoản.";
    setNotice(msg);
    toast.success(msg);
  }

  function handleChangeRole(userId: string, role: UserRole) {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? { ...u, role, updated_at: new Date().toISOString() }
          : u
      )
    );
    const msg = `Đã chuyển vai trò tài khoản sang ${role}.`;
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Người dùng & Tài khoản"
        description="Quản lý hồ sơ thành viên, trạng thái kích hoạt và vai trò truy cập."
        meta={`${filtered.length} tài khoản`}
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

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs text-foreground">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-medium text-foreground-muted hover:text-foreground"
          >
            Đóng
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm theo tên, email, số điện thoại, nhóm quyền..."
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
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
        >
          <option value="all">Tất cả vai trò</option>
          <option value="superadmin">Superadmin</option>
          <option value="operator">Operator</option>
          <option value="user">User</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as "all" | AccountStatus);
            setPage(1);
          }}
          aria-label="Lọc theo trạng thái"
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="active">Hoạt động</option>
          <option value="pending_verification">Chờ xác thực</option>
          <option value="blocked">Đã khóa</option>
        </select>

        <select
          value={sortOrder}
          onChange={(e) =>
            setSortOrder(
              e.target.value as "newest" | "oldest" | "name_asc"
            )
          }
          aria-label="Sắp xếp"
          className="h-9 rounded-md border border-border-strong bg-background px-3 text-xs font-medium"
        >
          <option value="newest">Mới nhất</option>
          <option value="oldest">Cũ nhất</option>
          <option value="name_asc">Tên A–Z</option>
        </select>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="overflow-x-auto">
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
            <tbody className="divide-y divide-border">
              {paginatedUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-foreground-muted"
                  >
                    Không tìm thấy tài khoản nào phù hợp.
                  </td>
                </tr>
              ) : (
                paginatedUsers.map((user) => (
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
                      {user.role === "superadmin" ? (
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
                        onClick={() => setSelectedUserId(user.id)}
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

        <AdminPagination
          page={currentPage}
          pageSize={PAGE_SIZE}
          total={filtered.length}
          itemLabel="tài khoản"
          onPageChange={setPage}
        />
      </div>

      {isSuperadmin && (
        <CreateAccountModal
          key={createOpen ? "create-open" : "create-closed"}
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreateUser}
        />
      )}

      <UserDetailDrawer
        open={Boolean(selectedUser)}
        user={selectedUser}
        onClose={() => setSelectedUserId(null)}
        onSaveProfile={handleSaveProfile}
        onChangeStatus={handleChangeStatus}
        onChangeRole={handleChangeRole}
      />
    </div>
  );
}
