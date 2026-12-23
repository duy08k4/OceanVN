"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Edit3, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import { hasAnyPermission } from "@/src/lib/permissions";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminImageUploadField, {
  type AdminImageFieldValue,
} from "@/src/screens/Admin/components/AdminImageUploadField";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { ContributionQr } from "@/src/types";
import {
  createContributionQr,
  deleteContributionQr,
  deleteOrgEntityWithCleanup,
  fetchAdminContributions,
  formatOrgErrorMessage,
  ORG_QUERY_KEYS,
  saveOrgMediaEntity,
  updateContributionQr,
} from "./service";

function QrFormDrawer({
  open,
  initialQr,
  isSaving,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initialQr: ContributionQr | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (values: {
    group_name: string | null;
    representative: string;
    account_number: string;
    bank_name: string;
    note: string | null;
    is_active: boolean;
    image: AdminImageFieldValue;
  }) => void;
}) {
  const [groupName, setGroupName] = useState(
    initialQr?.group_name ?? "Nhóm Sinh Vật Biển Việt Nam"
  );
  const [representative, setRepresentative] = useState(
    initialQr?.representative ?? ""
  );
  const [bankName, setBankName] = useState(initialQr?.bank_name ?? "");
  const [accountNumber, setAccountNumber] = useState(
    initialQr?.account_number ?? ""
  );
  const [image, setImage] = useState<AdminImageFieldValue>({
    url: initialQr?.qr_url ?? "",
    cloudinary_public_id: initialQr?.cloudinary_public_id ?? null,
    pendingFile: null,
  });
  const [note, setNote] = useState(initialQr?.note ?? "");
  const [isActive, setIsActive] = useState(initialQr?.is_active ?? true);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !representative.trim() ||
      !bankName.trim() ||
      !accountNumber.trim() ||
      (!image.pendingFile && !image.url.trim())
    ) {
      setError(
        "Người đại diện, ngân hàng, số tài khoản và ảnh mã QR là bắt buộc."
      );
      return;
    }

    onSubmit({
      group_name: groupName.trim() || null,
      representative: representative.trim(),
      account_number: accountNumber.trim(),
      bank_name: bankName.trim(),
      note: note.trim() || null,
      is_active: isActive,
      image,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={isSaving ? () => {} : onClose}
      title={initialQr ? "Chỉnh sửa mã QR" : "Thêm mã QR ủng hộ"}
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
            form="org-qr-form"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>{isSaving ? "Đang lưu..." : "Lưu mã QR"}</span>
          </button>
        </>
      }
    >
      <form id="org-qr-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Tên nhóm tiếp nhận
          </label>
          <input
            type="text"
            disabled={isSaving}
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Chủ tài khoản / Đại diện <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              disabled={isSaving}
              value={representative}
              onChange={(e) => {
                setError(null);
                setRepresentative(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Số tài khoản <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              disabled={isSaving}
              value={accountNumber}
              onChange={(e) => {
                setError(null);
                setAccountNumber(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Ngân hàng <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            disabled={isSaving}
            value={bankName}
            onChange={(e) => {
              setError(null);
              setBankName(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>

        <AdminImageUploadField
          id="org-qr-image"
          label="Ảnh mã QR"
          required
          previewShape="qr"
          folderHint="svbvn_web/org/qrs"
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
            Nội dung chuyển khoản gợi ý
          </label>
          <input
            type="text"
            disabled={isSaving}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tài trợ tự nguyện duy trì hạ tầng dữ liệu mở SVBVN"
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-foreground">
          <input
            type="checkbox"
            disabled={isSaving}
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-foreground"
          />
          <span>Hiển thị trên trang Đóng góp công khai</span>
        </label>
      </form>
    </AdminDrawer>
  );
}

export default function AdminOrgQrsPage() {
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ContributionQr | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const contributionsQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.adminContributions,
    queryFn: fetchAdminContributions,
  });

  const role = sessionQuery.data?.user.role ?? null;
  const permissions = sessionQuery.data?.permissions ?? [];
  const canCreate = hasAnyPermission(role, permissions, ["org::qr::create"]);
  const canUpdate = hasAnyPermission(role, permissions, ["org::qr::update"]);
  const canDelete = hasAnyPermission(role, permissions, ["org::qr::delete"]);

  const qrs = contributionsQuery.data?.qrs ?? [];

  async function invalidateContributionQueries() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ORG_QUERY_KEYS.adminContributions,
      }),
      queryClient.invalidateQueries({
        queryKey: ORG_QUERY_KEYS.publicContributions,
      }),
    ]);
  }

  const saveMutation = useMutation({
    mutationFn: async (vars: {
      editingId: string | null;
      group_name: string | null;
      representative: string;
      account_number: string;
      bank_name: string;
      note: string | null;
      is_active: boolean;
      image: AdminImageFieldValue;
    }) => {
      return saveOrgMediaEntity({
        pendingFile: vars.image.pendingFile,
        scope: "org_qrs",
        currentUrl: vars.image.url,
        currentPublicId: vars.image.cloudinary_public_id,
        saveFn: async (resolved) => {
          const payload = {
            group_name: vars.group_name,
            representative: vars.representative,
            account_number: vars.account_number,
            bank_name: vars.bank_name,
            qr_url: resolved.url,
            cloudinary_public_id: resolved.cloudinary_public_id,
            note: vars.note,
            is_active: vars.is_active,
          };
          if (vars.editingId) {
            const res = await updateContributionQr(vars.editingId, payload);
            return {
              removed_cloudinary_public_ids: res.removed_cloudinary_public_ids,
              isEdit: true,
            };
          }
          await createContributionQr(payload);
          return {
            removed_cloudinary_public_ids: [],
            isEdit: false,
          };
        },
      });
    },
    onSuccess: async (res) => {
      await invalidateContributionQueries();
      setDrawerOpen(false);
      setEditing(null);
      toast.success(res.isEdit ? "Đã cập nhật mã QR." : "Đã thêm mã QR mới.");
      if (res.cleanupFailedCount > 0) {
        toast.warning("Đã lưu mã QR nhưng chưa dọn được ảnh cũ trên Cloudinary.");
      }
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  const toggleMutation = useMutation({
    mutationFn: (qr: ContributionQr) =>
      updateContributionQr(qr.id, {
        group_name: qr.group_name,
        representative: qr.representative,
        account_number: qr.account_number,
        bank_name: qr.bank_name,
        qr_url: qr.qr_url,
        cloudinary_public_id: qr.cloudinary_public_id ?? null,
        note: qr.note,
        is_active: !qr.is_active,
      }),
    onMutate: (qr) => setTogglingId(qr.id),
    onSettled: () => setTogglingId(null),
    onSuccess: async (res) => {
      await invalidateContributionQueries();
      toast.success(
        res.qr.is_active ? "Đã bật hiển thị mã QR." : "Đã ẩn mã QR."
      );
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      deleteOrgEntityWithCleanup(() => deleteContributionQr(id)),
    onMutate: (id) => setDeletingId(id),
    onSettled: () => setDeletingId(null),
    onSuccess: async (res) => {
      await invalidateContributionQueries();
      toast.success("Đã xóa mã QR.");
      if (res.cleanupFailedCount > 0) {
        toast.warning("Đã xóa mã QR nhưng chưa dọn được ảnh trên Cloudinary.");
      }
    },
    onError: (err) => {
      toast.error(formatOrgErrorMessage(err));
    },
  });

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Mã QR ủng hộ"
        description="Quản lý tài khoản tiếp nhận tài trợ tự nguyện duy trì hạ tầng dữ liệu mở."
        meta={`${qrs.length} mã QR`}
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
              <span>Thêm mã QR</span>
            </button>
          ) : undefined
        }
      />

      {contributionsQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải danh sách mã QR...</span>
        </div>
      ) : contributionsQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatOrgErrorMessage(contributionsQuery.error)}</span>
          <button
            type="button"
            onClick={() => void contributionsQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : qrs.length === 0 ? (
        <div className="rounded-lg border border-border bg-background px-4 py-10 text-center text-sm text-foreground-muted">
          Chưa có mã QR ủng hộ nào.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {qrs.map((qr) => (
            <div
              key={qr.id}
              className={cn(
                "flex flex-col gap-3 rounded-lg border bg-background p-4 sm:flex-row sm:gap-4",
                qr.is_active
                  ? "border-border"
                  : "border-dashed border-border bg-surface"
              )}
            >
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-border bg-surface p-1">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getOptimizedCloudinaryUrl(qr.qr_url, "card")}
                  alt={qr.bank_name}
                  className="h-full w-full object-contain"
                />
              </div>

              <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {qr.bank_name}
                    </p>
                    <button
                      type="button"
                      disabled={!canUpdate || togglingId === qr.id}
                      onClick={() => toggleMutation.mutate(qr)}
                      className={cn(
                        "shrink-0 rounded px-2 py-0.5 text-[11px] font-medium disabled:cursor-default disabled:opacity-70",
                        qr.is_active
                          ? "bg-status-safe-soft text-status-safe"
                          : "bg-surface-muted text-foreground-muted"
                      )}
                    >
                      {togglingId === qr.id
                        ? "Đang lưu..."
                        : qr.is_active
                          ? "Đang bật"
                          : "Đang ẩn"}
                    </button>
                  </div>
                  <p className="font-mono text-xs text-foreground">
                    {qr.account_number} • {qr.representative}
                  </p>
                  {qr.note && (
                    <p className="truncate text-xs text-foreground-muted">
                      {qr.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-1.5 pt-1">
                  {canUpdate && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(qr);
                        setDrawerOpen(true);
                      }}
                      className="inline-flex h-7 items-center gap-1 rounded border border-border bg-background px-2 text-xs font-medium hover:bg-surface-muted"
                    >
                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                      <span>Sửa</span>
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      disabled={deletingId === qr.id}
                      onClick={() => deleteMutation.mutate(qr.id)}
                      aria-label={`Xóa ${qr.bank_name}`}
                      className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-background text-foreground-muted hover:text-status-danger disabled:opacity-60"
                    >
                      {deletingId === qr.id ? (
                        <Loader2
                          className="h-3 w-3 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <QrFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialQr={editing}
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
