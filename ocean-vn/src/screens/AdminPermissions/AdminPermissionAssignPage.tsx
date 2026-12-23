"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import { normalizeVietnameseText } from "@/src/lib/format";
import { isFullAccessRole, ROLE_DEFINITIONS } from "@/src/lib/permissions";
import { mergeEffectivePermissions } from "@/src/lib/validation";
import {
  formatAdminErrorMessage,
  PERMISSION_GROUP_LABELS,
  PERMISSION_MODULE_ORDER,
} from "@/src/screens/Admin/adminConfig";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { RoleBadge } from "@/src/screens/Admin/components/AdminStatusBadge";
import {
  ADMIN_USERS_QUERY_KEYS,
  fetchAdminUsers,
} from "@/src/screens/AdminUsers/service";
import type {
  AdminUser,
  AdminUserListItem,
  PermissionDefinition,
  PermissionGroup,
} from "@/src/types";
import {
  ADMIN_PERM_QUERY_KEYS,
  fetchAvailablePermissions,
  fetchPermissionGroups,
  fetchUserPermissions,
  syncUserPermissions,
  type UserPermissionsDetail,
} from "./service";

interface UserAssignEditorProps {
  user: AdminUser | AdminUserListItem;
  userPerm: UserPermissionsDetail;
  groups: PermissionGroup[];
  catalog: PermissionDefinition[];
  isSaving: boolean;
  onSave: (vars: {
    userId: string;
    userName: string;
    initialGroupId: string | null;
    draftGroupId: string | null;
    initialDirectPermissions: string[];
    draftDirectPermissions: string[];
    effectiveCount: number;
  }) => void;
}

function UserAssignEditor({
  user,
  userPerm,
  groups,
  catalog,
  isSaving,
  onSave,
}: UserAssignEditorProps) {
  const [draftGroupId, setDraftGroupId] = useState<string | null>(
    userPerm.group_id
  );
  const [draftDirectPermissions, setDraftDirectPermissions] = useState<
    string[]
  >(userPerm.user_permissions);
  const [wildcardInput, setWildcardInput] = useState("");

  const assignedGroup = useMemo(
    () => groups.find((g) => g.id === draftGroupId) ?? null,
    [groups, draftGroupId]
  );

  const effectivePermissions = useMemo(
    () =>
      mergeEffectivePermissions(
        assignedGroup?.permissions ?? [],
        draftDirectPermissions
      ),
    [assignedGroup, draftDirectPermissions]
  );

  const groupedCatalog = useMemo(
    () =>
      PERMISSION_MODULE_ORDER.map((moduleKey) => ({
        moduleKey,
        label: PERMISSION_GROUP_LABELS[moduleKey],
        items: catalog.filter((p) => p.group === moduleKey),
      })).filter((s) => s.items.length > 0),
    [catalog]
  );

  const customWildcards = useMemo(
    () =>
      draftDirectPermissions.filter(
        (code) => !catalog.some((p) => p.code === code)
      ),
    [draftDirectPermissions, catalog]
  );

  function toggleDirectPermission(code: string) {
    setDraftDirectPermissions((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function handleAddWildcard(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = wildcardInput.trim();
    if (!cleaned) return;
    if (!draftDirectPermissions.includes(cleaned)) {
      setDraftDirectPermissions((prev) => [...prev, cleaned]);
    }
    setWildcardInput("");
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h2 className="text-base font-semibold text-foreground">
            {user.name}
          </h2>
          <p className="font-mono text-xs text-foreground-muted">
            {user.email ?? "Không có email"}
          </p>
        </div>
        {!isFullAccessRole(user.role) && (
          <button
            type="button"
            disabled={isSaving}
            onClick={() =>
              onSave({
                userId: user.id,
                userName: user.name,
                initialGroupId: userPerm.group_id,
                draftGroupId,
                initialDirectPermissions: userPerm.user_permissions,
                draftDirectPermissions,
                effectiveCount: effectivePermissions.length,
              })
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu phân quyền"}</span>
          </button>
        )}
      </div>

      {isFullAccessRole(user.role) ? (
        <div className="rounded-md border border-border bg-surface px-4 py-3 text-xs leading-relaxed text-foreground-secondary">
          Tài khoản{" "}
          <strong>
            {user.role ? ROLE_DEFINITIONS[user.role].shortLabel : "Superadmin"}
          </strong>{" "}
          có toàn quyền mặc định trên hệ thống nên không cần gán nhóm hoặc mã
          quyền lẻ.
        </div>
      ) : (
        <>
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold text-foreground">
              Nhóm quyền áp dụng (tối đa 1 nhóm)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5 text-xs transition-colors",
                  draftGroupId === null
                    ? "border-foreground bg-surface font-medium"
                    : "border-border bg-background hover:bg-surface/60"
                )}
              >
                <input
                  type="radio"
                  name="user-perm-group"
                  disabled={isSaving}
                  checked={draftGroupId === null}
                  onChange={() => setDraftGroupId(null)}
                  className="h-3.5 w-3.5 accent-foreground"
                />
                <span className="text-foreground">Không thuộc nhóm nào</span>
              </label>

              {groups.map((g) => {
                const checked = draftGroupId === g.id;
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
                      disabled={isSaving}
                      checked={checked}
                      onChange={() => setDraftGroupId(g.id)}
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

          <section className="space-y-2.5 border-t border-border pt-4">
            <h3 className="text-xs font-semibold text-foreground">
              Wildcard bổ sung
            </h3>
            <form onSubmit={handleAddWildcard} className="flex flex-wrap gap-2">
              <input
                type="text"
                disabled={isSaving}
                value={wildcardInput}
                onChange={(e) => setWildcardInput(e.target.value)}
                placeholder="Ví dụ: org::* hoặc species::record::*"
                className="h-9 min-w-0 flex-1 basis-52 rounded-md border border-border-strong bg-background px-3 font-mono text-xs focus:border-foreground focus:outline-none disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={isSaving}
                className="inline-flex h-9 items-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-surface-muted disabled:opacity-60"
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
                      disabled={isSaving}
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
                      const direct = draftDirectPermissions.includes(perm.code);

                      return (
                        <label
                          key={perm.code}
                          className="flex cursor-pointer items-center justify-between gap-2 bg-background px-3 py-2 text-xs"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <input
                              type="checkbox"
                              disabled={isSaving}
                              checked={direct}
                              onChange={() => toggleDirectPermission(perm.code)}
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
  );
}

export default function AdminPermissionAssignPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string>("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [search]);

  const usersQuery = useQuery({
    queryKey: ["admin", "perm", "users-list"],
    queryFn: () => fetchAdminUsers({ page: 1, limit: 100, sort: "name_asc" }),
  });

  const groupsQuery = useQuery({
    queryKey: ADMIN_PERM_QUERY_KEYS.groups,
    queryFn: fetchPermissionGroups,
  });

  const catalogQuery = useQuery({
    queryKey: ADMIN_PERM_QUERY_KEYS.available,
    queryFn: fetchAvailablePermissions,
  });

  const users = useMemo(() => usersQuery.data?.items ?? [], [usersQuery.data]);
  const groups = groupsQuery.data ?? [];
  const catalog = catalogQuery.data ?? [];

  const filteredUsers = useMemo(() => {
    const q = normalizeVietnameseText(debouncedSearch);
    if (!q) return users;
    return users.filter((u) =>
      [u.name, u.email ?? "", u.permission_group_name ?? ""].some((f) =>
        normalizeVietnameseText(f).includes(q)
      )
    );
  }, [users, debouncedSearch]);

  const selectedUser = useMemo(() => {
    if (selectedUserId) {
      const match = users.find((u) => u.id === selectedUserId);
      if (match) return match;
    }
    return (
      users.find((u) => !isFullAccessRole(u.role) && u.role !== "user") ??
      users[0] ??
      null
    );
  }, [users, selectedUserId]);

  const activeUserId = selectedUser?.id ?? "";
  const userPermQuery = useQuery({
    queryKey: ADMIN_PERM_QUERY_KEYS.user(activeUserId),
    queryFn: () => fetchUserPermissions(activeUserId),
    enabled: Boolean(activeUserId),
  });

  const saveMutation = useMutation({
    mutationFn: async (vars: {
      userId: string;
      userName: string;
      initialGroupId: string | null;
      draftGroupId: string | null;
      initialDirectPermissions: string[];
      draftDirectPermissions: string[];
      effectiveCount: number;
    }) => {
      await syncUserPermissions({
        userId: vars.userId,
        initialGroupId: vars.initialGroupId,
        draftGroupId: vars.draftGroupId,
        initialDirectPermissions: vars.initialDirectPermissions,
        draftDirectPermissions: vars.draftDirectPermissions,
      });
      return vars;
    },
    onSuccess: async (vars) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ADMIN_PERM_QUERY_KEYS.user(vars.userId),
        }),
        queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all }),
        queryClient.invalidateQueries({
          queryKey: ["admin", "perm", "users-list"],
        }),
      ]);
      toast.success(
        `Đã cập nhật quyền cho ${vars.userName} (${vars.effectiveCount} quyền hiệu lực).`
      );
    },
    onError: (err) => toast.error(formatAdminErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Gán quyền tài khoản"
        description="Mỗi tài khoản Developer, Operator hoặc Member có thể gắn tối đa một nhóm quyền và bổ sung quyền lẻ hoặc wildcard."
        actions={
          <Link
            href="/admin/permissions/groups"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <ShieldCheck
              className="h-3.5 w-3.5 text-foreground-muted"
              aria-hidden="true"
            />
            <span>Quản lý nhóm quyền</span>
          </Link>
        }
      />

      {usersQuery.isPending || groupsQuery.isPending || catalogQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải dữ liệu phân quyền...</span>
        </div>
      ) : usersQuery.isError || groupsQuery.isError || catalogQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>
            {formatAdminErrorMessage(
              usersQuery.error ?? groupsQuery.error ?? catalogQuery.error
            )}
          </span>
          <button
            type="button"
            onClick={() => {
              void usersQuery.refetch();
              void groupsQuery.refetch();
              void catalogQuery.refetch();
            }}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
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

          <div className="space-y-5 rounded-lg border border-border bg-background p-5 lg:col-span-8">
            {!selectedUser ? (
              <p className="py-12 text-center text-sm text-foreground-muted">
                Chưa có tài khoản nào để gán quyền.
              </p>
            ) : userPermQuery.isPending ? (
              <div className="flex items-center gap-2 py-12 text-xs text-foreground-muted">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang tải quyền của {selectedUser.name}...</span>
              </div>
            ) : userPermQuery.isError || !userPermQuery.data ? (
              <div className="flex items-center justify-between gap-3 rounded-md border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
                <span>{formatAdminErrorMessage(userPermQuery.error)}</span>
                <button
                  type="button"
                  onClick={() => void userPermQuery.refetch()}
                  className="inline-flex h-8 items-center gap-1 rounded border border-status-danger/30 bg-background px-2.5 text-foreground"
                >
                  Thử lại
                </button>
              </div>
            ) : (
              <UserAssignEditor
                key={`${selectedUser.id}:${userPermQuery.data.group_id ?? "none"}:${userPermQuery.data.user_permissions.join(",")}`}
                user={selectedUser}
                userPerm={userPermQuery.data}
                groups={groups}
                catalog={catalog}
                isSaving={saveMutation.isPending}
                onSave={(vars) => saveMutation.mutate(vars)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
