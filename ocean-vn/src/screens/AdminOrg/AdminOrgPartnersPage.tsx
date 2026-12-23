"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Edit3, ExternalLink, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { hasAnyPermission } from "@/src/lib/permissions";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminImageUploadField, {
  type AdminImageFieldValue,
} from "@/src/screens/Admin/components/AdminImageUploadField";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { OrgPartnerItem } from "@/src/types";
import {
  createOrgPartner,
  deleteOrgEntityWithCleanup,
  deleteOrgPartner,
  fetchOrgPartners,
  formatOrgErrorMessage,
  ORG_QUERY_KEYS,
  saveOrgMediaEntity,
  updateOrgPartner,
} from "./service";

function PartnerFormDrawer({
  open,
  initialPartner,
  isSaving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialPartner: OrgPartnerItem | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: {
    name: string;
    website_url: string;
    image: AdminImageFieldValue;
  }) => void;
}) {
  const [name, setName] = useState(initialPartner?.name ?? "");
  const [image, setImage] = useState<AdminImageFieldValue>({
    url: initialPartner?.logo_url ?? "",
    cloudinary_public_id: initialPartner?.cloudinary_public_id ?? null,
    pendingFile: null,
  });
  const [websiteUrl, setWebsiteUrl] = useState(
    initialPartner?.website_url ?? ""
  );
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !name.trim() ||
      (!image.pendingFile && !image.url.trim()) ||
      !websiteUrl.trim()
    ) {
      setError("Tên đơn vị, logo và website đều là bắt buộc.");
      return;
    }

    onSubmit({
      name: name.trim(),
      website_url: websiteUrl.trim(),
      image,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title={
        initialPartner
          ? "Chỉnh sửa đơn vị đồng hành"
          : "Thêm đơn vị đồng hành"
      }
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
            form="org-partner-form"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu đơn vị"}</span>
          </button>
        </>
      }
    >
      <form id="org-partner-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tên đơn vị <span className="text-brand-coral">*</span>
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

        <AdminImageUploadField
          id="org-partner-logo"
          label="Logo đơn vị"
          required
          previewShape="logo"
          folderHint="svbvn_web/org/partners"
          value={image}
          disabled={isSaving}
          allowClear={false}
          onChange={(next) => {
            setError(null);
            setImage(next);
          }}
        />

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Website chính thức <span className="text-brand-coral">*</span>
          </label>
          <input
            type="url"
            disabled={isSaving}
            value={websiteUrl}
            onChange={(e) => {
              setError(null);
              setWebsiteUrl(e.target.value);
            }}
            placeholder="https://..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs disabled:opacity-60"
          />
        </div>
      </form>
    </AdminDrawer>
  );
}

export default function AdminOrgPartnersPage() {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<OrgPartnerItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const partnersQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.adminPartners,
    queryFn: () => fetchOrgPartners({ auth: true }),
    staleTime: 0,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canCreate = hasAnyPermission(role, permissions, ["org::partner::create"]);
  const canUpdate = hasAnyPermission(role, permissions, ["org::partner::update"]);
  const canDelete = hasAnyPermission(role, permissions, ["org::partner::delete"]);

  const partners = partnersQuery.data ?? [];

  const saveMutation = useMutation({
    mutationFn: async (vars: {
      editingId: string | null;
      name: string;
      website_url: string;
      image: AdminImageFieldValue;
    }) => {
      return saveOrgMediaEntity({
        pendingFile: vars.image.pendingFile,
        scope: "org_partners",
        currentUrl: vars.image.url,
        currentPublicId: vars.image.cloudinary_public_id,
        saveFn: async (resolved) => {
          const payload = {
            name: vars.name,
            logo_url: resolved.url,
            cloudinary_public_id: resolved.cloudinary_public_id,
            website_url: vars.website_url,
          };
          if (vars.editingId) {
            const res = await updateOrgPartner(vars.editingId, payload);
            return {
              removed_cloudinary_public_ids: res.removed_cloudinary_public_ids,
              isEdit: true,
              name: vars.name,
            };
          }
          await createOrgPartner(payload);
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
        queryClient.invalidateQueries({ queryKey: ORG_QUERY_KEYS.adminPartners }),
        queryClient.invalidateQueries({ queryKey: ORG_QUERY_KEYS.partners }),
      ]);
      setDrawerOpen(false);
      setEditing(null);
      toast.success(
        res.isEdit
          ? `Đã cập nhật đơn vị "${res.name}".`
          : `Đã thêm đơn vị "${res.name}".`
      );
      if (res.cleanupFailedCount > 0) {
        toast.warning("Đã lưu đơn vị nhưng chưa dọn được logo cũ trên Cloudinary.");
      }
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      deleteOrgEntityWithCleanup(() => deleteOrgPartner(id)),
    onMutate: (id) => setDeletingId(id),
    onSettled: () => setDeletingId(null),
    onSuccess: async (res) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ORG_QUERY_KEYS.adminPartners }),
        queryClient.invalidateQueries({ queryKey: ORG_QUERY_KEYS.partners }),
      ]);
      toast.success("Đã xóa đơn vị đồng hành.");
      if (res.cleanupFailedCount > 0) {
        toast.warning("Đã xóa bản ghi nhưng chưa dọn được logo trên Cloudinary.");
      }
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Đơn vị đồng hành"
        description="Quản lý danh sách tổ chức, viện nghiên cứu và đối tác hỗ trợ."
        meta={`${partners.length} đơn vị`}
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
              <span>Thêm đơn vị</span>
            </button>
          ) : undefined
        }
      />

      {partnersQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách đơn vị đồng hành...</span>
        </div>
      ) : partnersQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatOrgErrorMessage(partnersQuery.error)}</span>
          <button
            type="button"
            onClick={() => void partnersQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-background">
          <div className="divide-y divide-border md:hidden">
            {partners.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-foreground-muted">
                Chưa có đơn vị đồng hành nào.
              </p>
            ) : (
              partners.map((partner) => (
                <div key={partner.id} className="space-y-2.5 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-white p-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getOptimizedCloudinaryUrl(
                          partner.logo_url,
                          "card"
                        )}
                        alt={partner.name}
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        {partner.name}
                      </p>
                      <a
                        href={partner.website_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex max-w-full items-center gap-1 font-mono text-xs text-brand-steel hover:text-foreground hover:underline"
                      >
                        <span className="truncate">{partner.website_url}</span>
                        <ExternalLink
                          className="h-3 w-3 shrink-0"
                          aria-hidden="true"
                        />
                      </a>
                    </div>
                  </div>

                  {(canUpdate || canDelete) && (
                    <div className="flex items-center justify-end gap-1.5 pt-0.5">
                      {canUpdate && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(partner);
                            setDrawerOpen(true);
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Sửa</span>
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={deletingId === partner.id}
                          onClick={() => deleteMutation.mutate(partner.id)}
                          aria-label={`Xóa ${partner.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                        >
                          {deletingId === partner.id ? (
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
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
                  <th className="px-4 py-2.5">Đơn vị</th>
                  <th className="px-3 py-2.5">Logo</th>
                  <th className="px-3 py-2.5">Website</th>
                  <th className="px-4 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {partners.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-sm text-foreground-muted"
                    >
                      Chưa có đơn vị đồng hành nào.
                    </td>
                  </tr>
                ) : (
                  partners.map((partner) => (
                    <tr key={partner.id} className="hover:bg-surface/70">
                      <td className="px-4 py-3 font-medium text-foreground">
                        {partner.name}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-9 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-border bg-white p-1">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getOptimizedCloudinaryUrl(
                                partner.logo_url,
                                "card"
                              )}
                              alt={partner.name}
                              className="h-full w-full object-contain"
                            />
                          </div>
                          <span className="max-w-[160px] truncate font-mono text-xs text-foreground-muted">
                            {partner.logo_url}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <a
                          href={partner.website_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-xs text-brand-steel hover:text-foreground hover:underline"
                        >
                          <span className="max-w-[220px] truncate">
                            {partner.website_url}
                          </span>
                          <ExternalLink
                            className="h-3 w-3 shrink-0"
                            aria-hidden="true"
                          />
                        </a>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canUpdate && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditing(partner);
                                setDrawerOpen(true);
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium hover:bg-surface-muted"
                            >
                              <Edit3
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <span>Sửa</span>
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === partner.id}
                              onClick={() => deleteMutation.mutate(partner.id)}
                              aria-label={`Xóa ${partner.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                            >
                              {deletingId === partner.id ? (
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

      <PartnerFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialPartner={editing}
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
