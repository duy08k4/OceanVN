"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { formatDateTimeVi } from "@/src/lib/format";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import {
  AccountStatusBadge,
  RoleBadge,
} from "@/src/screens/Admin/components/AdminStatusBadge";
import type { AccountStatus, AdminUser, UserRole, UserSex } from "@/src/types";

interface UserDetailDrawerProps {
  open: boolean;
  user: AdminUser | null;
  onClose: () => void;
  onSaveProfile: (userId: string, patch: Partial<AdminUser>) => void;
  onChangeStatus: (userId: string, status: AccountStatus) => void;
  onChangeRole: (userId: string, role: UserRole) => void;
}

function UserDetailDrawerContent({
  user,
  onClose,
  onSaveProfile,
  onChangeStatus,
  onChangeRole,
}: Omit<UserDetailDrawerProps, "open"> & { user: AdminUser }) {
  const [name, setName] = useState(() => user.name);
  const [phone, setPhone] = useState(() => user.phone ?? "");
  const [address, setAddress] = useState(() => user.address ?? "");
  const [sex, setSex] = useState<UserSex | "">(() => user.sex ?? "");

  return (
    <AdminDrawer
      open
      onClose={onClose}
      title={user.name}
      subtitle={user.email ?? user.id}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={() =>
              onSaveProfile(user.id, {
                name: name.trim() || user.name,
                phone: phone.trim() || null,
                address: address.trim() || null,
                sex: sex || null,
              })
            }
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Lưu thông tin
          </button>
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

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-foreground">
            Thông tin cá nhân
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground-muted">
                Họ và tên
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground-muted">
                Số điện thoại
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-foreground-muted">
                Giới tính
              </label>
              <select
                value={sex}
                onChange={(e) => setSex(e.target.value as UserSex | "")}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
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
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
              />
            </div>
          </div>
        </section>

        <section className="space-y-3 border-t border-border pt-5">
          <h3 className="text-sm font-semibold text-foreground">
            Trạng thái tài khoản
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onChangeStatus(user.id, "active")}
              className="h-9 rounded-md border border-status-safe/30 bg-status-safe-soft px-3.5 text-xs font-medium text-status-safe hover:bg-status-safe hover:text-white"
            >
              Kích hoạt / Mở khóa
            </button>
            <button
              type="button"
              onClick={() => onChangeStatus(user.id, "blocked")}
              className="h-9 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 text-xs font-medium text-status-danger hover:bg-brand-coral hover:text-white"
            >
              Khóa tài khoản
            </button>
          </div>
          <p className="text-xs text-foreground-muted">
            Khi khóa tài khoản, toàn bộ phiên đăng nhập đang hoạt động của người dùng sẽ bị thu hồi.
          </p>
        </section>

        <section className="space-y-3 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Vai trò hệ thống
            </h3>
            <span className="text-[11px] text-foreground-muted">
              Chỉ Superadmin được thay đổi
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["superadmin", "operator", "user"] as const).map((roleOption) => (
              <button
                key={roleOption}
                type="button"
                onClick={() => onChangeRole(user.id, roleOption)}
                className={
                  user.role === roleOption
                    ? "h-9 rounded-md border border-foreground bg-foreground text-xs font-semibold text-background"
                    : "h-9 rounded-md border border-border bg-background text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
                }
              >
                {roleOption}
              </button>
            ))}
          </div>
        </section>

        <section className="space-y-2.5 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">
              Nhóm quyền & Quyền bổ sung
            </h3>
            <Link
              href="/admin/permissions/assign"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-steel hover:text-foreground hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Điều chỉnh quyền</span>
            </Link>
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
  user,
  onClose,
  onSaveProfile,
  onChangeStatus,
  onChangeRole,
}: UserDetailDrawerProps) {
  if (!open || !user) return null;
  return (
    <UserDetailDrawerContent
      key={user.id}
      user={user}
      onClose={onClose}
      onSaveProfile={onSaveProfile}
      onChangeStatus={onChangeStatus}
      onChangeRole={onChangeRole}
    />
  );
}
