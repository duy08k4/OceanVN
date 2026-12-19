"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Save, Search, ShieldCheck, X } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { normalizeVietnameseText } from "@/src/lib/format";
import { mergeEffectivePermissions } from "@/src/lib/validation";
import {
  ADMIN_PERMISSION_CATALOG,
  MOCK_ADMIN_USERS,
  MOCK_PERMISSION_GROUPS,
  PERMISSION_GROUP_LABELS,
} from "@/src/screens/Admin/adminData";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { RoleBadge } from "@/src/screens/Admin/components/AdminStatusBadge";
import type { AdminUser, PermissionModuleGroup } from "@/src/types";

const MODULE_ORDER: PermissionModuleGroup[] = [
  "species",
  "posts",
  "documents",
  "org",
  "users",
  "audit",
  "media",
];

export default function AdminPermissionAssignPage() {
  const [users, setUsers] = useState<AdminUser[]>(MOCK_ADMIN_USERS);
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>(
    MOCK_ADMIN_USERS[1]?.id ?? MOCK_ADMIN_USERS[0]?.id ?? ""
  );
  const [wildcardInput, setWildcardInput] = useState("");
  const [notice, setNotice] = useState<string | null>(null);

  const filteredUsers = useMemo(() => {
    const q = normalizeVietnameseText(search);
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.email ?? "", u.permission_group_name ?? ""].some((f) =>
        normalizeVietnameseText(f).includes(q)
      )
    );
  }, [users, search]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? users[0] ?? null,
    [users, selectedUserId]
  );

  const assignedGroup = useMemo(
    () =>
      selectedUser
        ? MOCK_PERMISSION_GROUPS.find(
            (g) => g.id === selectedUser.permission_group_id
          ) ?? null
        : null,
    [selectedUser]
  );

  const effectivePermissions = useMemo(
    () =>
      selectedUser
        ? mergeEffectivePermissions(
            assignedGroup?.permissions ?? [],
            selectedUser.direct_permissions
          )
        : [],
    [assignedGroup, selectedUser]
  );

  const groupedCatalog = useMemo(
    () =>
      MODULE_ORDER.map((moduleKey) => ({
        moduleKey,
        label: PERMISSION_GROUP_LABELS[moduleKey],
        items: ADMIN_PERMISSION_CATALOG.filter((p) => p.group === moduleKey),
      })),
    []
  );

  function setUserGroup(groupId: string | null) {
    if (!selectedUser) return;
    const groupObj =
      MOCK_PERMISSION_GROUPS.find((g) => g.id === groupId) ?? null;
    setUsers((prev) =>
      prev.map((u) =>
        u.id === selectedUser.id
          ? {
              ...u,
              permission_group_id: groupObj ? groupObj.id : null,
              permission_group_name: groupObj ? groupObj.group_name : null,
            }
          : u
      )
    );
  }

  function toggleDirectPermission(code: string) {
    if (!selectedUser) return;
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== selectedUser.id) return u;
        const exists = u.direct_permissions.includes(code);
        return {
          ...u,
          direct_permissions: exists
            ? u.direct_permissions.filter((c) => c !== code)
            : [...u.direct_permissions, code],
        };
      })
    );
  }

  function handleAddWildcard(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    const cleaned = wildcardInput.trim();
    if (!cleaned) return;
    if (!selectedUser.direct_permissions.includes(cleaned)) {
      toggleDirectPermission(cleaned);
    }
    setWildcardInput("");
  }

  const customWildcards = selectedUser
    ? selectedUser.direct_permissions.filter(
        (code) => !ADMIN_PERMISSION_CATALOG.some((p) => p.code === code)
      )
    : [];

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Gán quyền tài khoản"
        description="Mỗi tài khoản Operator có thể gắn tối đa một nhóm quyền và bổ sung quyền lẻ hoặc wildcard."
        actions={
          <Link
            href="/admin/permissions/groups"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
            <span>Quản lý nhóm quyền</span>
          </Link>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Danh sách tài khoản */}
        <div className="overflow-hidden rounded-lg border border-border bg-background lg:col-span-4">
          <div className="border-b border-border p-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-foreground-subtle"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc email..."
                className="h-8 w-full rounded-md border border-border bg-surface pr-2.5 pl-8 text-xs focus:border-foreground focus:outline-none"
              />
            </div>
          </div>

          <ul className="max-h-[620px] divide-y divide-border overflow-y-auto">
            {filteredUsers.length === 0 ? (
              <li className="px-4 py-8 text-center text-xs text-foreground-muted">
                Không tìm thấy tài khoản nào phù hợp.
              </li>
            ) : (
              filteredUsers.map((u) => {
                const active = u.id === selectedUser?.id;
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(u.id)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 border-l-2 px-4 py-3 text-left transition-colors",
                        active
                          ? "border-foreground bg-surface"
                          : "border-transparent hover:bg-surface/60"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {u.name}
                        </p>
                        <p className="truncate font-mono text-[11px] text-foreground-muted">
                          {u.email ?? "Chưa có email"}
                        </p>
                      </div>
                      <RoleBadge role={u.role} />
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>

        {/* Chi tiết gán quyền */}
        <div className="space-y-5 rounded-lg border border-border bg-background p-5 lg:col-span-8">
          {!selectedUser ? (
            <p className="py-12 text-center text-sm text-foreground-muted">
              Chưa có tài khoản nào để gán quyền.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                <div>
                  <h2 className="text-base font-semibold text-foreground">
                    {selectedUser.name}
                  </h2>
                  <p className="font-mono text-xs text-foreground-muted">
                    {selectedUser.email ?? "Không có email"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const msg = `Đã cập nhật quyền cho ${selectedUser.name} (${effectivePermissions.length} quyền hiệu lực).`;
                    setNotice(msg);
                    toast.success(msg);
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lưu phân quyền</span>
                </button>
              </div>

              {selectedUser.role === "superadmin" ? (
                <div className="rounded-md border border-border bg-surface px-4 py-3 text-xs leading-relaxed text-foreground-secondary">
                  Tài khoản <strong>Superadmin</strong> có toàn quyền mặc định trên hệ thống nên không cần gán nhóm hoặc mã quyền lẻ.
                </div>
              ) : (
                <>
              {/* Nhóm quyền (tối đa 1) */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold text-foreground">
                  Nhóm quyền áp dụng (tối đa 1 nhóm)
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 text-xs transition-colors",
                      selectedUser.permission_group_id === null
                        ? "border-foreground bg-surface font-medium"
                        : "border-border bg-background hover:bg-surface/60"
                    )}
                  >
                    <input
                      type="radio"
                      name="user-perm-group"
                      checked={selectedUser.permission_group_id === null}
                      onChange={() => setUserGroup(null)}
                      className="h-3.5 w-3.5 accent-foreground"
                    />
                    <span className="text-foreground">Không thuộc nhóm nào</span>
                  </label>

                  {MOCK_PERMISSION_GROUPS.map((g) => {
                    const checked = selectedUser.permission_group_id === g.id;
                    return (
                      <label
                        key={g.id}
                        className={cn(
                          "flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5 text-xs transition-colors",
                          checked
                            ? "border-foreground bg-surface"
                            : "border-border bg-background hover:bg-surface/60"
                        )}
                      >
                        <input
                          type="radio"
                          name="user-perm-group"
                          checked={checked}
                          onChange={() => setUserGroup(g.id)}
                          className="mt-0.5 h-3.5 w-3.5 accent-foreground"
                        />
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
                            {g.group_name}
                          </p>
                          <p className="text-[11px] text-foreground-muted">
                            {g.permissions.length} quyền trong nhóm
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* Wildcard bổ sung */}
              <section className="space-y-2.5 border-t border-border pt-4">
                <h3 className="text-xs font-semibold text-foreground">
                  Wildcard bổ sung
                </h3>
                <form
                  onSubmit={handleAddWildcard}
                  className="flex flex-wrap gap-2"
                >
                  <input
                    type="text"
                    value={wildcardInput}
                    onChange={(e) => setWildcardInput(e.target.value)}
                    placeholder="Ví dụ: org::* hoặc species::record::*"
                    className="h-9 min-w-[240px] flex-1 rounded-md border border-border-strong bg-background px-3 font-mono text-xs focus:border-foreground focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Thêm wildcard</span>
                  </button>
                </form>
                {customWildcards.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customWildcards.map((code) => (
                      <span
                        key={code}
                        className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 font-mono text-[11px] text-foreground"
                      >
                        {code}
                        <button
                          type="button"
                          onClick={() => toggleDirectPermission(code)}
                          aria-label={`Gỡ ${code}`}
                          className="text-foreground-subtle hover:text-status-danger"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </section>

              {/* Quyền lẻ theo danh mục */}
              <section className="space-y-3 border-t border-border pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-foreground">
                    Quyền lẻ bổ sung
                  </h3>
                  <span className="font-mono text-[11px] text-foreground-muted">
                    Hiệu lực tổng hợp: {effectivePermissions.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {groupedCatalog.map((section) => (
                    <div
                      key={section.moduleKey}
                      className="overflow-hidden rounded-md border border-border"
                    >
                      <div className="border-b border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground">
                        {section.label}
                      </div>
                      <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-2">
                        {section.items.map((perm) => {
                          const fromGroup =
                            assignedGroup?.permissions.includes(perm.code) ||
                            assignedGroup?.permissions.includes(
                              `${section.moduleKey}::*`
                            ) ||
                            assignedGroup?.permissions.includes("*");
                          const direct =
                            selectedUser.direct_permissions.includes(perm.code);

                          return (
                            <label
                              key={perm.code}
                              className="flex cursor-pointer items-center justify-between gap-2 bg-background px-3 py-2 text-xs"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={direct}
                                  onChange={() =>
                                    toggleDirectPermission(perm.code)
                                  }
                                  className="h-3.5 w-3.5 shrink-0 accent-foreground"
                                />
                                <span className="truncate font-mono text-[11px] text-foreground">
                                  {perm.code}
                                </span>
                              </span>
                              {fromGroup && (
                                <span className="shrink-0 text-[10px] text-foreground-subtle">
                                  Từ nhóm
                                </span>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
