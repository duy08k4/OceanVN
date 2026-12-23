"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  User,
} from "lucide-react";
import {
  type CloudinaryFolderScope,
  getOptimizedCloudinaryUrl,
} from "@/src/lib/cloudinary";
import { normalizeVietnameseText } from "@/src/lib/format";
import { hasAnyPermission } from "@/src/lib/permissions";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminImageUploadField, {
  type AdminImageFieldValue,
} from "@/src/screens/Admin/components/AdminImageUploadField";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { OrgPersonItem } from "@/src/types";
import {
  createOrgContributor,
  createOrgMember,
  deleteOrgContributor,
  deleteOrgEntityWithCleanup,
  deleteOrgMember,
  fetchOrgContributors,
  fetchOrgMembers,
  formatOrgErrorMessage,
  ORG_QUERY_KEYS,
  type OrgDeleteResponse,
  type OrgPersonMutationPayload,
  saveOrgMediaEntity,
  updateOrgContributor,
  updateOrgMember,
} from "../service";

export type OrgPeopleKind = "members" | "contributors";

interface OrgPeopleManagerProps {
  kind: OrgPeopleKind;
  title: string;
  description: string;
  itemLabel: string;
}

interface PeopleKindConfig {
  queryKey: readonly string[];
  publicQueryKey: readonly string[];
  scope: CloudinaryFolderScope;
  folderHint: string;
  createPerm: string;
  updatePerm: string;
  deletePerm: string;
  listFn: () => Promise<OrgPersonItem[]>;
  createFn: (payload: OrgPersonMutationPayload) => Promise<{ message: string }>;
  updateFn: (
    id: string,
    payload: OrgPersonMutationPayload
  ) => Promise<{ message: string; removed_cloudinary_public_ids: string[] }>;
  deleteFn: (id: string) => Promise<OrgDeleteResponse>;
}

const PEOPLE_CONFIG: Record<OrgPeopleKind, PeopleKindConfig> = {
  members: {
    queryKey: ORG_QUERY_KEYS.adminMembers,
    publicQueryKey: ORG_QUERY_KEYS.members,
    scope: "org_members",
    folderHint: "svbvn_web/org/members",
    createPerm: "org::member::create",
    updatePerm: "org::member::update",
    deletePerm: "org::member::delete",
    listFn: () => fetchOrgMembers({ auth: true }),
    createFn: createOrgMember,
    updateFn: updateOrgMember,
    deleteFn: deleteOrgMember,
  },
  contributors: {
    queryKey: ORG_QUERY_KEYS.adminContributors,
    publicQueryKey: ORG_QUERY_KEYS.contributors,
    scope: "org_contributors",
    folderHint: "svbvn_web/org/contributors",
    createPerm: "org::contributor::create",
    updatePerm: "org::contributor::update",
    deletePerm: "org::contributor::delete",
    listFn: () => fetchOrgContributors({ auth: true }),
    createFn: createOrgContributor,
    updateFn: updateOrgContributor,
    deleteFn: deleteOrgContributor,
  },
};

function PersonFormDrawer({
  open,
  initialPerson,
  itemLabel,
  folderHint,
  isSaving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialPerson: OrgPersonItem | null;
  itemLabel: string;
  folderHint: string;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    affiliation: string | null;
    description: string | null;
    image: AdminImageFieldValue;
  }) => void;
}) {
  const [name, setName] = useState(initialPerson?.name ?? "");
  const [affiliation, setAffiliation] = useState(
    initialPerson?.affiliation ?? ""
  );
  const [image, setImage] = useState<AdminImageFieldValue>({
    url: initialPerson?.thumbnail ?? "",
    cloudinary_public_id: initialPerson?.cloudinary_public_id ?? null,
    pendingFile: null,
  });
  const [description, setDescription] = useState(
    initialPerson?.description ?? ""
  );
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError(`Tên ${itemLabel} không được để trống.`);
      return;
    }

    onSubmit({
      name: name.trim(),
      affiliation: affiliation.trim() || null,
      description: description.trim() || null,
      image,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title={initialPerson ? `Chỉnh sửa ${itemLabel}` : `Thêm ${itemLabel}`}
      footer={
        <>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="org-person-form"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu thông tin"}</span>
          </button>
        </>
      }
    >
      <form id="org-person-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Họ và tên / Tên đơn vị <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            disabled={isSaving}
            value={name}
            onChange={(e) => {
              setError(null);
              setName(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Đơn vị công tác / Vai trò
          </label>
          <input
            type="text"
            disabled={isSaving}
            value={affiliation}
            onChange={(e) => setAffiliation(e.target.value)}
            placeholder="Viện Hải dương học, CTV khảo sát..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>

        <AdminImageUploadField
          id="org-person-thumbnail"
          label="Ảnh đại diện"
          previewShape="portrait"
          folderHint={folderHint}
          value={image}
          disabled={isSaving}
          allowClear
          onChange={setImage}
        />

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Giới thiệu / Đóng góp
          </label>
          <textarea
            rows={4}
            disabled={isSaving}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed disabled:opacity-60"
          />
        </div>
      </form>
    </AdminDrawer>
  );
}

export default function OrgPeopleManager({
  kind,
  title,
  description,
  itemLabel,
}: OrgPeopleManagerProps) {
  const cfg = PEOPLE_CONFIG[kind];
  const queryClient = useQueryClient();

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(query);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [query]);
  const [editing, setEditing] = useState<OrgPersonItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const listQuery = useQuery({
    queryKey: cfg.queryKey,
    queryFn: cfg.listFn,
    staleTime: 0,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canCreate = hasAnyPermission(role, permissions, [cfg.createPerm]);
  const canUpdate = hasAnyPermission(role, permissions, [cfg.updatePerm]);
  const canDelete = hasAnyPermission(role, permissions, [cfg.deletePerm]);

  const items = useMemo(() => listQuery.data ?? [], [listQuery.data]);

  const filtered = useMemo(() => {
    const q = normalizeVietnameseText(debouncedQuery);
    if (!q) return items;
    return items.filter((item) =>
      [item.name, item.affiliation ?? "", item.description ?? ""].some((v) =>
        normalizeVietnameseText(v).includes(q)
      )
    );
  }, [items, debouncedQuery]);

  const saveMutation = useMutation({
    mutationFn: async (vars: {
      editingId: string | null;
      name: string;
      affiliation: string | null;
      description: string | null;
      image: AdminImageFieldValue;
    }) => {
      return saveOrgMediaEntity({
        pendingFile: vars.image.pendingFile,
        scope: cfg.scope,
        currentUrl: vars.image.url,
        currentPublicId: vars.image.cloudinary_public_id,
        saveFn: async (resolved) => {
          const payload = {
            name: vars.name,
            thumbnail: resolved.url || null,
            cloudinary_public_id: resolved.url
              ? resolved.cloudinary_public_id
              : null,
            affiliation: vars.affiliation,
            description: vars.description,
          };
          if (vars.editingId) {
            const res = await cfg.updateFn(vars.editingId, payload);
            return {
              removed_cloudinary_public_ids: res.removed_cloudinary_public_ids,
              isEdit: true,
              name: vars.name,
            };
          }
          await cfg.createFn(payload);
          return {
            removed_cloudinary_public_ids: [],
            isEdit: false,
            name: vars.name,
          };
        },
      });
    },
    onSuccess: async (res) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: cfg.queryKey }),
        queryClient.invalidateQueries({ queryKey: cfg.publicQueryKey }),
      ]);
      setDrawerOpen(false);
      setEditing(null);
      toast.success(
        res.isEdit
          ? `Đã cập nhật ${itemLabel} "${res.name}".`
          : `Đã thêm ${itemLabel} "${res.name}".`
      );
      if (res.cleanupFailedCount > 0) {
        toast.warning("Đã lưu dữ liệu nhưng không xóa được ảnh cũ trên Cloudinary.");
      }
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      deleteOrgEntityWithCleanup(() => cfg.deleteFn(id)),
    onMutate: (id) => setDeletingId(id),
    onSettled: () => setDeletingId(null),
    onSuccess: async (res) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: cfg.queryKey }),
        queryClient.invalidateQueries({ queryKey: cfg.publicQueryKey }),
      ]);
      toast.success(`Đã xóa ${itemLabel}.`);
      if (res.cleanupFailedCount > 0) {
        toast.warning("Đã xóa dữ liệu nhưng chưa dọn được ảnh trên Cloudinary.");
      }
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={title}
        description={description}
        meta={`${items.length} hồ sơ`}
        actions={
          canCreate ? (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setDrawerOpen(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-3.5 text-xs font-semibold text-background hover:bg-foreground-secondary"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Thêm {itemLabel}</span>
            </button>
          ) : undefined
        }
      />

      <div className="relative max-w-md">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-foreground-subtle"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Tìm ${itemLabel} theo tên hoặc đơn vị...`}
          className="h-9 w-full rounded-md border border-border-strong bg-background pr-3 pl-9 text-sm focus:border-foreground focus:outline-none"
        />
      </div>

      {listQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách {itemLabel}...</span>
        </div>
      ) : listQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatOrgErrorMessage(listQuery.error)}</span>
          <button
            type="button"
            onClick={() => void listQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="divide-y divide-border md:hidden">
            {filtered.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Không có dữ liệu phù hợp.
              </p>
            ) : (
              filtered.map((item) => (
                <div key={item.id} className="space-y-2.5 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-muted text-foreground-subtle">
                      {item.thumbnail ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={getOptimizedCloudinaryUrl(
                            item.thumbnail,
                            "card"
                          )}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <User className="h-4 w-4" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {item.name}
                      </p>
                      <p className="truncate text-xs text-foreground-secondary">
                        {item.affiliation || "—"}
                      </p>
                    </div>
                  </div>

                  {item.description && (
                    <p className="line-clamp-2 text-xs text-foreground-muted">
                      {item.description}
                    </p>
                  )}

                  {(canUpdate || canDelete) && (
                    <div className="flex items-center justify-end gap-1.5 pt-0.5">
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(item);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => deleteMutation.mutate(item.id)}
                          aria-label={`Xóa ${item.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                        >
                          {deletingId === item.id ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Trash2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="px-4 py-2.5">Họ và tên</th>
                  <th className="px-3 py-2.5">Đơn vị / Vai trò</th>
                  <th className="px-3 py-2.5">Mô tả</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Không có dữ liệu phù hợp.
                    </td>
                  </tr>
                ) : (
                  filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-surface/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-muted text-foreground-subtle">
                            {item.thumbnail ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={getOptimizedCloudinaryUrl(
                                  item.thumbnail,
                                  "card"
                                )}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <User className="h-4 w-4" aria-hidden="true" />
                            )}
                          </div>
                          <span className="font-medium text-foreground">
                            {item.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-foreground-secondary">
                        {item.affiliation || "—"}
                      </td>
                      <td className="max-w-xs px-3 py-3 text-xs text-foreground-muted">
                        <p className="line-clamp-2">{item.description || "—"}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(item);
                                setDrawerOpen(true);
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-surface-muted"
                            >
                              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Sửa</span>
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => deleteMutation.mutate(item.id)}
                              aria-label={`Xóa ${item.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                            >
                              {deletingId === item.id ? (
                                <Loader2
                                  className="h-3.5 w-3.5 animate-spin"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Trash2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <PersonFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialPerson={editing}
        itemLabel={itemLabel}
        folderHint={cfg.folderHint}
        isSaving={saveMutation.isPending}
        onClose={() => {
          setDrawerOpen(false);
          setEditing(null);
        }}
        onSubmit={(values) =>
          saveMutation.mutate({
            editingId: editing?.id ?? null,
            ...values,
          })
        }
      />
    </div>
  );
}
