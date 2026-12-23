"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { formatDateTimeVi } from "@/src/lib/format";
import {
  ASSIGNABLE_USER_ROLES,
  canManageTargetAccount,
  isFullAccessRole,
  ROLE_DEFINITIONS,
} from "@/src/lib/permissions";
import { formatAdminErrorMessage } from "@/src/screens/Admin/adminConfig";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import {
  AccountStatusBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import type {
  AccountStatus,
  AdminUser,
  AdminUserListItem,
  UserRole,
  UserSex,
} from "@/src/types";
import {
  ADMIN_USERS_QUERY_KEYS,
  fetchAdminUserDetail,
  updateAdminUserProfile,
  updateAdminUserRole,
  updateAdminUserStatus,
} from "../service";

interface UserDetailDrawerProps {
  open: boolean;
  initialUser: AdminUserListItem | AdminUser | null;
  currentUserId: string | null;
  actorRole: UserRole | null;
  isSuperadmin: boolean;
  canReadDetail: boolean;
  canUpdateProfile: boolean;
  canUpdateStatus: boolean;
  onClose: () => void;
  onUpdated: (next: AdminUser) => void;
}

function UserProfileFields({
  user,
  canEdit,
  isSaving,
  onSave,
}: {
  user: AdminUser;
  canEdit: boolean;
  isSaving: boolean;
  onSave: (payload: {
    name?: string;
    phone?: string | null;
    address?: string | null;
    sex?: UserSex | null;
  }) => void;
}) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? "");
  const [address, setAddress] = useState(user.address ?? "");
  const [sex, setSex] = useState<UserSex | "">(user.sex ?? "");

  return (
    <form
      id="admin-user-profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!canEdit || isSaving) return;
        const trimmedName = name.trim();
        if (!trimmedName) {
          toast.error("Họ và tên không được để trống.");
          return;
        }
        onSave({
          name: trimmedName,
          phone: phone.trim() || null,
          address: address.trim() || null,
          sex: sex || null,
        });
      }}
      className="space-y-3"
    >
      <h3 className="text-sm font-semibold text-foreground">Thông tin cá nhân</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <label className="block text-xs font-medium text-foreground-muted">
            Họ và tên
          </label>
          <input
            type="text"
            disabled={!canEdit || isSaving}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-foreground-muted">
            Số điện thoại
          </label>
          <input
            type="text"
            disabled={!canEdit || isSaving}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm disabled:opacity-60"
          />
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-foreground-muted">
            Giới tính
          </label>
          <select
            disabled={!canEdit || isSaving}
            value={sex}
            onChange={(e) => setSex(e.target.value as UserSex | "")}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          >
            <option value="">Chưa xác định</option>
            <option value="male">Nam</option>
            <option value="female">Nữ</option>
            <option value="other">Khác</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="block text-xs font-medium text-foreground-muted">
            Địa chỉ
          </label>
          <input
            type="text"
            disabled={!canEdit || isSaving}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>
      </div>
    </form>
  );
}

function UserDetailDrawerContent({
  initialUser,
  currentUserId,
  actorRole,
  isSuperadmin,
  canReadDetail,
  canUpdateProfile,
  canUpdateStatus,
  onClose,
  onUpdated,
}: Omit<UserDetailDrawerProps, "open"> & {
  initialUser: AdminUserListItem | AdminUser;
}) {
  const queryClient = useQueryClient();
  const hasFullProfile = "updated_at" in initialUser;

  const detailQuery = useQuery({
    queryKey: ADMIN_USERS_QUERY_KEYS.detail(initialUser.id),
    queryFn: () => fetchAdminUserDetail(initialUser.id),
    enabled: canReadDetail,
    initialData: hasFullProfile ? (initialUser as AdminUser) : undefined,
  });

  const user = detailQuery.data ?? (hasFullProfile ? (initialUser as AdminUser) : null);

  async function syncCaches(updatedUser: AdminUser) {
    queryClient.setQueryData(
      ADMIN_USERS_QUERY_KEYS.detail(updatedUser.id),
      updatedUser
    );
    await queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all });
    onUpdated(updatedUser);
  }

  const profileMutation = useMutation({
    mutationFn: (payload: {
      name?: string;
      phone?: string | null;
      address?: string | null;
      sex?: UserSex | null;
    }) => updateAdminUserProfile(initialUser.id, payload),
    onSuccess: async (res) => {
      await syncCaches(res.user);
      toast.success("Đã cập nhật thông tin người dùng.");
    },
    onError: (err) => toast.error(formatAdminErrorMessage(err)),
  });

  const statusMutation = useMutation({
    mutationFn: (status: AccountStatus) =>
      updateAdminUserStatus(initialUser.id, status),
    onSuccess: async (res, status) => {
      await syncCaches(res.user);
      toast.success(
        status === "blocked"
          ? "Đã khóa tài khoản và thu hồi các phiên đăng nhập."
          : "Đã kích hoạt tài khoản."
      );
    },
    onError: (err) => toast.error(formatAdminErrorMessage(err)),
  });

  const roleMutation = useMutation({
    mutationFn: (role: UserRole) => updateAdminUserRole(initialUser.id, role),
    onSuccess: async (res, nextRole) => {
      await syncCaches(res.user);
      toast.success(`Đã chuyển vai trò tài khoản sang ${nextRole}.`);
    },
    onError: (err) => toast.error(formatAdminErrorMessage(err)),
  });

  if (!user && canReadDetail && detailQuery.isPending) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title={initialUser.name}
        subtitle={initialUser.email ?? initialUser.id}
      >
        <div className="flex items-center gap-2 py-8 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải hồ sơ chi tiết tài khoản...</span>
        </div>
      </AdminDrawer>
    );
  }

  if (!user && canReadDetail && detailQuery.isError) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title={initialUser.name}
        subtitle={initialUser.email ?? initialUser.id}
      >
        <div className="space-y-3 rounded-md border border-status-danger/30 bg-status-danger-soft p-4 text-xs text-status-danger">
          <p>{formatAdminErrorMessage(detailQuery.error)}</p>
          <button
            type="button"
            onClick={() => void detailQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      </AdminDrawer>
    );
  }

  if (!user) {
    return (
      <AdminDrawer
        open
        onClose={onClose}
        title={initialUser.name}
        subtitle={initialUser.email ?? initialUser.id}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3">
            <div className="flex items-center gap-4">
              <RoleBadge role={initialUser.role} />
              <AccountStatusBadge status={initialUser.account_status} />
            </div>
            <p className="font-mono text-[11px] text-foreground-muted">
              Đăng nhập gần nhất:{" "}
              {initialUser.last_login_at
                ? formatDateTimeVi(initialUser.last_login_at)
                : "Chưa đăng nhập"}
            </p>
          </div>
          <p className="rounded-md border border-border bg-surface px-4 py-3 text-xs text-foreground-muted">
            Cần quyền <code className="font-mono">users::account::read</code> để
            xem hồ sơ chi tiết và thao tác chỉnh sửa tài khoản.
          </p>
        </div>
      </AdminDrawer>
    );
  }

  const isSelf = currentUserId !== null && user.id === currentUserId;
  const blockedByHierarchyGuard = !canManageTargetAccount(actorRole, user.role);
  const canEditProfile = canUpdateProfile && !blockedByHierarchyGuard;
  const canEditStatus = canUpdateStatus && !isSelf && !blockedByHierarchyGuard;
  const canEditRole =
    isSuperadmin &&
    !isSelf &&
    !blockedByHierarchyGuard &&
    user.role !== "lead_developer";

  const isBusy =
    profileMutation.isPending ||
    statusMutation.isPending ||
    roleMutation.isPending;

  return (
    <AdminDrawer
      open
      onClose={isBusy ? () => {} : onClose}
      title={user.name}
      subtitle={user.email ?? user.id}
      footer={
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
          >
            Đóng
          </button>
          {canEditProfile && (
            <button
              type="submit"
              form="admin-user-profile-form"
              disabled={isBusy}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
            >
              {profileMutation.isPending && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {profileMutation.isPending ? "Đang lưu..." : "Lưu thông tin"}
              </span>
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3">
          <div className="flex items-center gap-4">
            <RoleBadge role={user.role} />
            <AccountStatusBadge status={user.account_status} />
          </div>
          <p className="font-mono text-[11px] text-foreground-muted">
            Đăng nhập gần nhất:{" "}
            {user.last_login_at
              ? formatDateTimeVi(user.last_login_at)
              : "Chưa đăng nhập"}
          </p>
        </div>

        <UserProfileFields
          key={`${user.id}:${user.updated_at}`}
          user={user}
          canEdit={canEditProfile}
          isSaving={profileMutation.isPending}
          onSave={(payload) => profileMutation.mutate(payload)}
        />

        <section className="space-y-3 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-foreground">
            Trạng thái tài khoản
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!canEditStatus || isBusy}
              onClick={() => statusMutation.mutate("active")}
              className="h-9 rounded-md border border-status-safe/30 bg-status-safe-soft px-3.5 text-xs font-medium text-status-safe hover:bg-status-safe hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Kích hoạt / Mở khóa
            </button>
            <button
              type="button"
              disabled={!canEditStatus || isBusy}
              onClick={() => statusMutation.mutate("blocked")}
              className="h-9 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 text-xs font-medium text-status-danger hover:bg-brand-coral hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Khóa tài khoản
            </button>
          </div>
          <p className="text-xs text-foreground-muted">
            Khi khóa tài khoản, toàn bộ phiên đăng nhập đang hoạt động của người dùng sẽ bị thu hồi.
          </p>
        </section>

        <section className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              Vai trò hệ thống
            </h3>
            <span className="text-[11px] text-foreground-muted">
              Chỉ Lead Dev / Superadmin được thay đổi
            </span>
          </div>
          {user.role === "lead_developer" ? (
            <p className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-foreground-muted">
              Vai trò <strong>Lead Developer</strong> là cấp quản trị cao nhất
              và không thể thay đổi từ giao diện quản trị.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ASSIGNABLE_USER_ROLES.map((roleOption) => (
                <button
                  key={roleOption}
                  type="button"
                  title={ROLE_DEFINITIONS[roleOption].description}
                  disabled={!canEditRole || isBusy}
                  onClick={() => roleMutation.mutate(roleOption)}
                  className={
                    user.role === roleOption
                      ? "h-9 rounded-md border border-foreground bg-foreground px-2 text-xs font-semibold text-background disabled:opacity-60"
                      : "h-9 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
                  }
                >
                  {ROLE_DEFINITIONS[roleOption].shortLabel}
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="space-y-2.5 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Nhóm quyền & Quyền bổ sung
            </h3>
            {isSuperadmin && !isFullAccessRole(user.role) && (
              <Link
                href="/admin/permissions/assign"
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-steel hover:text-foreground hover:underline"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Điều chỉnh quyền</span>
              </Link>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {!user.permission_group_name &&
            user.direct_permissions.length === 0 ? (
              <span className="text-xs text-foreground-muted">
                Chưa gán nhóm quyền hoặc quyền bổ sung.
              </span>
            ) : (
              <>
                {user.permission_group_name && (
                  <span className="rounded border border-border bg-surface px-2 py-0.5 text-xs font-medium text-foreground">
                    Nhóm: {user.permission_group_name}
                  </span>
                )}
                {user.direct_permissions.map((code) => (
                  <span
                    key={code}
                    className="rounded border border-border bg-surface-muted px-2 py-0.5 font-mono text-[11px] text-foreground-secondary"
                  >
                    {code}
                  </span>
                ))}
              </>
            )}
          </div>
        </section>
      </div>
    </AdminDrawer>
  );
}

export default function UserDetailDrawer({
  open,
  initialUser,
  ...rest
}: UserDetailDrawerProps) {
  if (!open || !initialUser) return null;
  return (
    <UserDetailDrawerContent
      key={initialUser.id}
      initialUser={initialUser}
      {...rest}
    />
  );
}
