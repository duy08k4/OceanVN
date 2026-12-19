"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Save, Trash2, Users } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { validatePermissionGroupInput } from "@/src/lib/validation";
import {
  ADMIN_PERMISSION_CATALOG,
  MOCK_PERMISSION_GROUPS,
  PERMISSION_GROUP_LABELS,
} from "@/src/screens/Admin/adminData";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import type { PermissionGroup, PermissionModuleGroup } from "@/src/types";

const MODULE_ORDER: PermissionModuleGroup[] = [
  "species",
  "posts",
  "documents",
  "org",
  "users",
  "audit",
  "media",
];

export default function AdminPermissionGroupsPage() {
  const [groups, setGroups] = useState<PermissionGroup[]>(MOCK_PERMISSION_GROUPS);
  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    MOCK_PERMISSION_GROUPS[0]?.id ?? ""
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === selectedGroupId) ?? groups[0] ?? null,
    [groups, selectedGroupId]
  );

  const groupedCatalog = useMemo(() => {
    return MODULE_ORDER.map((moduleKey) => ({
      moduleKey,
      label: PERMISSION_GROUP_LABELS[moduleKey],
      items: ADMIN_PERMISSION_CATALOG.filter((p) => p.group === moduleKey),
    }));
  }, []);

  function toggleGroupPermission(code: string) {
    if (!selectedGroup) return;
    setError(null);
    setGroups((prev) =>
      prev.map((g) => {
        if (g.id !== selectedGroup.id) return g;
        const exists = g.permissions.includes(code);
        return {
          ...g,
          permissions: exists
            ? g.permissions.filter((c) => c !== code)
            : [...g.permissions, code],
        };
      })
    );
  }

  function handleAddGroup() {
    const index = groups.length + 1;
    const next: PermissionGroup = {
      id: `grp-${Date.now()}`,
      group_name: `Nhóm quyền ${index}`,
      description: "",
      permissions: [],
    };
    setGroups((prev) => [...prev, next]);
    setSelectedGroupId(next.id);
    setError(null);
    const msg = "Đã tạo nhóm quyền mới. Điền thông tin và lưu thay đổi.";
    setNotice(msg);
    toast.info(msg);
  }

  function handleDeleteGroup(group: PermissionGroup) {
    setGroups((prev) => {
      const remaining = prev.filter((g) => g.id !== group.id);
      if (selectedGroupId === group.id) {
        setSelectedGroupId(remaining[0]?.id ?? "");
      }
      return remaining;
    });
    setError(null);
    const msg = `Đã xóa nhóm "${group.group_name}".`;
    setNotice(msg);
    toast.success(msg);
  }

  function handleSaveGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGroup) return;
    const validationErr = validatePermissionGroupInput(
      selectedGroup.group_name,
      selectedGroup.description
    );
    if (validationErr) {
      setError(validationErr);
      setNotice(null);
      toast.error(validationErr);
      return;
    }

    const trimmedName = selectedGroup.group_name.trim();
    const duplicate = groups.some(
      (g) =>
        g.id !== selectedGroup.id &&
        g.group_name.trim().toLowerCase() === trimmedName.toLowerCase()
    );
    if (duplicate) {
      const msg = "Tên nhóm quyền đã tồn tại.";
      setError(msg);
      setNotice(null);
      toast.error(msg);
      return;
    }

    setGroups((prev) =>
      prev.map((g) =>
        g.id === selectedGroup.id
          ? {
              ...g,
              group_name: trimmedName,
              description: g.description?.trim() || null,
            }
          : g
      )
    );
    setError(null);
    const msg = `Đã lưu nhóm "${trimmedName}" với ${selectedGroup.permissions.length} quyền.`;
    setNotice(msg);
    toast.success(msg);
  }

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

      {error && (
        <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
          {error}
        </div>
      )}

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
        <div className="overflow-hidden rounded-lg border border-border bg-background lg:col-span-4">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">
              Danh sách nhóm ({groups.length})
            </h2>
            <button
              type="button"
              onClick={handleAddGroup}
              className="inline-flex h-8 items-center gap-1 rounded-md bg-foreground px-2.5 text-xs font-medium text-background transition-colors hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm nhóm</span>
            </button>
          </div>

          <ul className="divide-y divide-border">
            {groups.map((grp) => {
              const active = selectedGroup?.id === grp.id;
              return (
                <li key={grp.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGroupId(grp.id);
                      setError(null);
                    }}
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
            })}
          </ul>
        </div>

        <div className="lg:col-span-8">
          {!selectedGroup ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-foreground-muted">
              Chưa có nhóm quyền nào. Nhấn &ldquo;Thêm nhóm&rdquo; để bắt đầu.
            </div>
          ) : (
            <form
              onSubmit={handleSaveGroup}
              className="space-y-5 rounded-lg border border-border bg-background p-5"
            >
              <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-foreground-muted">
                      Tên nhóm quyền (tối đa 100 ký tự, không chứa ký tự đặc biệt)
                    </label>
                    <input
                      type="text"
                      value={selectedGroup.group_name}
                      onChange={(e) => {
                        setError(null);
                        setGroups((prev) =>
                          prev.map((g) =>
                            g.id === selectedGroup.id
                              ? { ...g, group_name: e.target.value }
                              : g
                          )
                        );
                      }}
                      className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm font-medium"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-foreground-muted">
                      Mô tả phạm vi (tối đa 300 ký tự)
                    </label>
                    <input
                      type="text"
                      value={selectedGroup.description ?? ""}
                      onChange={(e) => {
                        setError(null);
                        setGroups((prev) =>
                          prev.map((g) =>
                            g.id === selectedGroup.id
                              ? { ...g, description: e.target.value }
                              : g
                          )
                        );
                      }}
                      placeholder="Mô tả ngắn vai trò của nhóm..."
                      className="h-9 w-full rounded-md border border-border bg-surface px-3 text-xs text-foreground"
                    />
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 sm:pt-5">
                  <button
                    type="button"
                    onClick={() => handleDeleteGroup(selectedGroup)}
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-status-danger transition-colors hover:bg-status-danger-soft"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Xóa</span>
                  </button>
                  <button
                    type="submit"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lưu nhóm</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-md border border-border bg-surface px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-medium text-foreground">
                    Toàn quyền hệ thống (*)
                  </p>
                  <p className="text-[11px] text-foreground-muted">
                    Cho phép tất cả thao tác quản trị (trừ phần dành riêng cho Superadmin).
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={selectedGroup.permissions.includes("*")}
                  onChange={() => toggleGroupPermission("*")}
                  aria-label="Toàn quyền hệ thống"
                  className="h-4 w-4 accent-foreground"
                />
              </div>

              <div className="space-y-4">
                {groupedCatalog.map((section) => {
                  const hasSystemWildcard =
                    selectedGroup.permissions.includes("*");
                  const moduleWildcard = `${section.moduleKey}::*`;
                  const hasModuleWildcard =
                    selectedGroup.permissions.includes(moduleWildcard);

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
                            disabled={hasSystemWildcard}
                            checked={hasSystemWildcard || hasModuleWildcard}
                            onChange={() =>
                              toggleGroupPermission(moduleWildcard)
                            }
                            className="h-3.5 w-3.5 accent-foreground"
                          />
                          <span>{moduleWildcard}</span>
                        </label>
                      </div>

                      <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                        {section.items.map((perm) => {
                          const inherited =
                            hasSystemWildcard || hasModuleWildcard;
                          const checked =
                            inherited ||
                            selectedGroup.permissions.includes(perm.code);

                          return (
                            <label
                              key={perm.code}
                              className={cn(
                                "flex cursor-pointer items-start gap-2.5 border-b border-border px-3.5 py-2.5 text-xs last:border-b-0 transition-colors",
                                checked ? "bg-surface/50" : "bg-background"
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                disabled={inherited}
                                onChange={() =>
                                  toggleGroupPermission(perm.code)
                                }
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
          )}
        </div>
      </div>
    </div>
  );
}
