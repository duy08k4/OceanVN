"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Edit3, Plus, Trash2 } from "lucide-react";
import { cn } from "@/src/lib/cn";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { MOCK_CONTRIBUTION_QRS } from "@/src/screens/Contribution/contributionData";
import type { ContributionQr } from "@/src/types";

function QrFormDrawer({
  open,
  initialQr,
  onClose,
  onSave,
}: {
  open: boolean;
  initialQr: ContributionQr | null;
  onClose: () => void;
  onSave: (qr: ContributionQr) => void;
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
  const [qrUrl, setQrUrl] = useState(initialQr?.qr_url ?? "");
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
      !qrUrl.trim()
    ) {
      setError(
        "Người đại diện, ngân hàng, số tài khoản và ảnh mã QR là bắt buộc."
      );
      return;
    }

    const now = new Date().toISOString();
    onSave({
      id: initialQr?.id ?? `qr-${Date.now()}`,
      group_name: groupName.trim() || "Nhóm Sinh Vật Biển Việt Nam",
      representative: representative.trim(),
      bank_name: bankName.trim(),
      account_number: accountNumber.trim(),
      qr_url: qrUrl.trim(),
      note: note.trim() || null,
      is_active: isActive,
      created_at: initialQr?.created_at ?? now,
      updated_at: now,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={onClose}
      title={initialQr ? "Chỉnh sửa mã QR" : "Thêm mã QR ủng hộ"}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="org-qr-form"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Lưu mã QR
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
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Chủ tài khoản / Đại diện <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              value={representative}
              onChange={(e) => {
                setError(null);
                setRepresentative(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Số tài khoản <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => {
                setError(null);
                setAccountNumber(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Ngân hàng <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            value={bankName}
            onChange={(e) => {
              setError(null);
              setBankName(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Đường dẫn ảnh QR <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            value={qrUrl}
            onChange={(e) => {
              setError(null);
              setQrUrl(e.target.value);
            }}
            placeholder="https://... hoặc /images/contribution/..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Nội dung chuyển khoản gợi ý
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Tài trợ tự nguyện duy trì hạ tầng dữ liệu mở OceanVN"
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-foreground">
          <input
            type="checkbox"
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
  const [qrs, setQrs] = useState<ContributionQr[]>(MOCK_CONTRIBUTION_QRS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<ContributionQr | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSave(next: ContributionQr) {
    setQrs((prev) => {
      const exists = prev.some((q) => q.id === next.id);
      return exists ? prev.map((q) => (q.id === next.id ? next : q)) : [next, ...prev];
    });
    setDrawerOpen(false);
    const msg = editing ? "Đã cập nhật mã QR." : "Đã thêm mã QR mới.";
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Mã QR ủng hộ"
        description="Quản lý tài khoản tiếp nhận tài trợ tự nguyện duy trì hạ tầng dữ liệu mở."
        meta={`${qrs.length} mã QR`}
        actions={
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {qrs.map((qr) => (
          <div
            key={qr.id}
            className={cn(
              "flex gap-4 rounded-lg border bg-background p-4",
              qr.is_active ? "border-border" : "border-dashed border-border bg-surface"
            )}
          >
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md border border-border bg-surface p-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qr.qr_url}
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
                    onClick={() =>
                      setQrs((prev) =>
                        prev.map((x) =>
                          x.id === qr.id ? { ...x, is_active: !x.is_active } : x
                        )
                      )
                    }
                    className={cn(
                      "shrink-0 rounded px-2 py-0.5 text-[11px] font-medium",
                      qr.is_active
                        ? "bg-status-safe-soft text-status-safe"
                        : "bg-surface-muted text-foreground-muted"
                    )}
                  >
                    {qr.is_active ? "Đang bật" : "Đang ẩn"}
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
                <button
                  type="button"
                  onClick={() => {
                    setQrs((prev) => prev.filter((x) => x.id !== qr.id));
                    const msg = "Đã xóa mã QR.";
                    setNotice(msg);
                    toast.success(msg);
                  }}
                  aria-label={`Xóa ${qr.bank_name}`}
                  className="inline-flex h-7 w-7 items-center justify-center rounded border border-border bg-background text-foreground-muted hover:text-status-danger"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <QrFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialQr={editing}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
