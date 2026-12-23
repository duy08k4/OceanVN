"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Plus, RefreshCw, Save, Trash2, Users } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { validatePermissionGroupInput } from "@/src/lib/validation";
import {
  formatAdminErrorMessage,
  PERMISSION_GROUP_LABELS,
  PERMISSION_MODULE_ORDER,
} from "@/src/screens/Admin/adminConfig";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { ADMIN_USERS_QUERY_KEYS } from "@/src/screens/AdminUsers/service";
import type { PermissionDefinition, PermissionGroup } from "@/src/types";
import {
  ADMIN_PERM_QUERY_KEYS,
  fetchAvailablePermissions,
  fetchPermissionGroups,
  removePermissionGroup,
  upsertPermissionGroup,
} from "./service";

interface GroupEditorFormProps {
  initialGroup: PermissionGroup | null;
  isNew: boolean;
  catalog: PermissionDefinition[];
  isSaving: boolean;
  isDeleting: boolean;
  onCancelNew: () => void;
  onDelete: (id: string) => void;
  onSave: (payload: {
    id?: string;
    group_name: string;
    description: string | null;
    permissions: string[];
  }) => void;
}

function GroupEditorForm({
  initialGroup,
  isNew,
  catalog,
  isSaving,
  isDeleting,
  onCancelNew,
  onDelete,
  onSave,
}: GroupEditorFormProps) {
  const [groupName, setGroupName] = useState(
    initialGroup?.group_name ?? "Nhóm quyền mới"
  );
  const [description, setDescription] = useState(
    initialGroup?.description ?? ""
  );
  const [permissions, setPermissions] = useState<string[]>(
    initialGroup?.permissions ?? []
  );
  const [error, setError] = useState<string | null>(null);

  const groupedCatalog = useMemo(
    () =>
      PERMISSION_MODULE_ORDER.map((moduleKey) => ({
        moduleKey,
        label: PERMISSION_GROUP_LABELS[moduleKey],
        items: catalog.filter((p) => p.group === moduleKey),
      })).filter((section) => section.items.length > 0),
    [catalog]
  );

  function togglePermission(code: string) {
    setError(null);
    setPermissions((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationErr = validatePermissionGroupInput(
      groupName,
      description || null
    );
    if (validationErr) {
      setError(validationErr);
      toast.error(validationErr);
      return;
    }

    onSave({
      id: isNew ? undefined : initialGroup?.id,
      group_name: groupName.trim(),
      description: description.trim() || null,
      permissions,
    });
  }

  const busy = isSaving || isDeleting;
  const hasSystemWildcard = permissions.includes("*");

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-lg border border-border bg-background p-5"
    >
      {error && (
        <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-2.5">
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground-muted">
              Tên nhóm quyền (tối đa 100 ký tự, không chứa ký tự đặc biệt)
            </label>
            <input
              type="text"
              disabled={busy}
              value={groupName}
              onChange={(e) => {
                setError(null);
                setGroupName(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm font-medium disabled:opacity-60"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-foreground-muted">
              Mô tả phạm vi (tối đa 300 ký tự)
            </label>
            <input
              type="text"
              disabled={busy}
              value={description}
              onChange={(e) => {
                setError(null);
                setDescription(e.target.value);
              }}
              placeholder="Mô tả ngắn vai trò của nhóm..."
              className="h-9 w-full rounded-md border border-border bg-surface px-3 text-xs text-foreground disabled:opacity-60"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:pt-5">
          {isNew ? (
            <button
              type="button"
              disabled={busy}
              onClick={onCancelNew}
              className="h-9 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
            >
              Hủy
            </button>
          ) : (
            initialGroup && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onDelete(initialGroup.id)}
                className="inline-flex h-9 items-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-status-danger transition-colors hover:bg-status-danger-soft disabled:opacity-60"
              >
                {isDeleting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>Xóa</span>
              </button>
            )
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu nhóm"}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3.5 py-2.5">
        <div>
          <p className="text-xs font-medium text-foreground">
            Toàn quyền hệ thống (*)
          </p>
          <p className="text-[11px] text-foreground-muted">
            Cho phép tất cả thao tác quản trị (trừ phần dành riêng cho Lead Developer / Superadmin).
          </p>
        </div>
        <input
          type="checkbox"
          disabled={busy}
          checked={hasSystemWildcard}
          onChange={() => togglePermission("*")}
          aria-label="Toàn quyền hệ thống"
          className="h-4 w-4 accent-foreground"
        />
      </div>

      <div className="space-y-4">
        {groupedCatalog.map((section) => {
          const moduleWildcard = `${section.moduleKey}::*`;
          const hasModuleWildcard = permissions.includes(moduleWildcard);

          return (
            <div
              key={section.moduleKey}
              className="overflow-hidden rounded-md border border-border"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3.5 py-2.5">
                <h3 className="text-xs font-semibold text-foreground">
                  {section.label}
                </h3>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[11px] text-foreground-muted">
                  <input
                    type="checkbox"
                    disabled={busy || hasSystemWildcard}
                    checked={hasSystemWildcard || hasModuleWildcard}
                    onChange={() => togglePermission(moduleWildcard)}
                    className="h-3.5 w-3.5 accent-foreground"
                  />
                  <span>{moduleWildcard}</span>
                </label>
              </div>

              <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                {section.items.map((perm) => {
                  const inherited = hasSystemWildcard || hasModuleWildcard;
                  const checked = inherited || permissions.includes(perm.code);

                  return (
                    <label
                      key={perm.code}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 border-b border-border px-3.5 py-2.5 text-xs transition-colors last:border-b-0",
                        checked ? "bg-surface/50" : "bg-background"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={busy || inherited}
                        onChange={() => togglePermission(perm.code)}
                        className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-foreground"
                      />
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-medium text-foreground">
                          {perm.code}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-snug text-foreground-muted">
                          {perm.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </form>
  );
}

export default function AdminPermissionGroupsPage() {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | "new" | null>(null);

  const groupsQuery = useQuery({
    queryKey: ADMIN_PERM_QUERY_KEYS.groups,
    queryFn: fetchPermissionGroups,
  });

  const catalogQuery = useQuery({
    queryKey: ADMIN_PERM_QUERY_KEYS.available,
    queryFn: fetchAvailablePermissions,
  });

  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);
  const catalog = catalogQuery.data ?? [];

  const isCreatingNew = selectedId === "new";
  const selectedGroup = useMemo(() => {
    if (isCreatingNew) return null;
    if (selectedId) {
      return groups.find((g) => g.id === selectedId) ?? groups[0] ?? null;
    }
    return groups[0] ?? null;
  }, [groups, isCreatingNew, selectedId]);

  const saveMutation = useMutation({
    mutationFn: upsertPermissionGroup,
    onSuccess: async (res, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ADMIN_PERM_QUERY_KEYS.groups }),
        queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all }),
      ]);
      setSelectedId(res.group.id);
      toast.success(
        vars.id
          ? `Đã cập nhật nhóm "${res.group.group_name}".`
          : `Đã tạo nhóm "${res.group.group_name}".`
      );
    },
    onError: (err) => toast.error(formatAdminErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: removePermissionGroup,
    onSuccess: async (_res, deletedId) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ADMIN_PERM_QUERY_KEYS.groups }),
        queryClient.invalidateQueries({ queryKey: ADMIN_USERS_QUERY_KEYS.all }),
      ]);
      if (selectedId === deletedId) {
        setSelectedId(null);
      }
      toast.success("Đã xóa nhóm quyền.");
    },
    onError: (err) => toast.error(formatAdminErrorMessage(err)),
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Nhóm quyền"
        description="Tạo và cấu hình danh sách quyền cho từng nhóm vai trò."
        actions={
          <Link
            href="/admin/permissions/assign"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
          >
            <Users className="h-3.5 w-3.5 text-foreground-muted" aria-hidden="true" />
            <span>Gán quyền tài khoản</span>
          </Link>
        }
      />

      {groupsQuery.isPending || catalogQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách nhóm quyền...</span>
        </div>
      ) : groupsQuery.isError || catalogQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>
            {formatAdminErrorMessage(groupsQuery.error ?? catalogQuery.error)}
          </span>
          <button
            type="button"
            onClick={() => {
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
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">
                Danh sách nhóm ({groups.length})
              </h2>
              <button
                type="button"
                onClick={() => setSelectedId("new")}
                className="inline-flex h-8 items-center gap-1 rounded-md bg-foreground px-2.5 text-xs font-medium text-background transition-colors hover:bg-foreground-secondary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thêm nhóm</span>
              </button>
            </div>

            <ul className="divide-y divide-border">
              {groups.length === 0 ? (
                <li className="px-4 py-8 text-center text-xs text-foreground-muted">
                  Chưa có nhóm quyền nào.
                </li>
              ) : (
                groups.map((grp) => {
                  const active = !isCreatingNew && selectedGroup?.id === grp.id;
                  return (
                    <li key={grp.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(grp.id)}
                        className={cn(
                          "w-full border-l-2 px-4 py-3 text-left transition-colors",
                          active
                            ? "border-foreground bg-surface"
                            : "border-transparent hover:bg-surface/60"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-medium text-foreground">
                            {grp.group_name}
                          </p>
                          <span className="shrink-0 font-mono text-[11px] text-foreground-subtle">
                            {grp.permissions.length}
                          </span>
                        </div>
                        {grp.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-foreground-muted">
                            {grp.description}
                          </p>
                        )}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </div>

          <div className="lg:col-span-8">
            {!isCreatingNew && !selectedGroup ? (
              <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-foreground-muted">
                Chưa có nhóm quyền nào. Nhấn &ldquo;Thêm nhóm&rdquo; để bắt đầu.
              </div>
            ) : (
              <GroupEditorForm
                key={
                  isCreatingNew
                    ? "new-group"
                    : `${selectedGroup?.id}:${selectedGroup?.group_name}:${selectedGroup?.description ?? ""}:${selectedGroup?.permissions.join(",")}`
                }
                initialGroup={selectedGroup}
                isNew={isCreatingNew}
                catalog={catalog}
                isSaving={saveMutation.isPending}
                isDeleting={deleteMutation.isPending}
                onCancelNew={() => setSelectedId(groups[0]?.id ?? null)}
                onDelete={(id) => deleteMutation.mutate(id)}
                onSave={(payload) => saveMutation.mutate(payload)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
