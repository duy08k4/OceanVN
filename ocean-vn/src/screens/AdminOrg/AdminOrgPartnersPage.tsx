"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Edit3, ExternalLink, Plus, Trash2 } from "lucide-react";
import { MOCK_ORG_PARTNERS } from "@/src/screens/Admin/adminData";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import type { OrgPartnerItem } from "@/src/types";

function PartnerFormDrawer({
  open,
  initialPartner,
  onClose,
  onSave,
}: {
  open: boolean;
  initialPartner: OrgPartnerItem | null;
  onClose: () => void;
  onSave: (item: OrgPartnerItem) => void;
}) {
  const [name, setName] = useState(initialPartner?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(initialPartner?.logo_url ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(
    initialPartner?.website_url ?? ""
  );
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !logoUrl.trim() || !websiteUrl.trim()) {
      setError("Tên đơn vị, đường dẫn logo và website đều là bắt buộc.");
      return;
    }
    onSave({
      id: initialPartner?.id ?? `partner-${Date.now()}`,
      name: name.trim(),
      logo_url: logoUrl.trim(),
      website_url: websiteUrl.trim(),
    });
  }

  return (
    <AdminDrawer
      open
      onClose={onClose}
      title={initialPartner ? "Chỉnh sửa đơn vị đồng hành" : "Thêm đơn vị đồng hành"}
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
            form="org-partner-form"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Lưu đơn vị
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
            value={name}
            onChange={(e) => {
              setError(null);
              setName(e.target.value);
            }}
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            URL Logo <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            value={logoUrl}
            onChange={(e) => {
              setError(null);
              setLogoUrl(e.target.value);
            }}
            placeholder="https://... hoặc /images/partners/..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Website chính thức <span className="text-brand-coral">*</span>
          </label>
          <input
            type="url"
            value={websiteUrl}
            onChange={(e) => {
              setError(null);
              setWebsiteUrl(e.target.value);
            }}
            placeholder="https://..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
          />
        </div>
      </form>
    </AdminDrawer>
  );
}

export default function AdminOrgPartnersPage() {
  const [partners, setPartners] = useState<OrgPartnerItem[]>(MOCK_ORG_PARTNERS);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<OrgPartnerItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSave(next: OrgPartnerItem) {
    setPartners((prev) => {
      const exists = prev.some((p) => p.id === next.id);
      return exists
        ? prev.map((p) => (p.id === next.id ? next : p))
        : [next, ...prev];
    });
    setDrawerOpen(false);
    const msg = editing
      ? `Đã cập nhật đơn vị "${next.name}".`
      : `Đã thêm đơn vị "${next.name}".`;
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Đơn vị đồng hành"
        description="Quản lý danh sách tổ chức, viện nghiên cứu và đối tác hỗ trợ."
        meta={`${partners.length} đơn vị`}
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
            <span>Thêm đơn vị</span>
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

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-xs font-medium text-foreground-muted">
              <th className="px-4 py-2.5">Đơn vị</th>
              <th className="px-3 py-2.5">Logo</th>
              <th className="px-3 py-2.5">Website</th>
              <th className="px-4 py-2.5 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {partners.map((partner) => (
              <tr key={partner.id} className="hover:bg-surface/70">
                <td className="px-4 py-3 font-medium text-foreground">
                  {partner.name}
                </td>
                <td className="px-3 py-3 font-mono text-xs text-foreground-muted">
                  <span className="inline-block max-w-[220px] truncate">
                    {partner.logo_url}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <a
                    href={partner.website_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-xs text-brand-steel hover:text-foreground hover:underline"
                  >
                    <span className="max-w-[240px] truncate">
                      {partner.website_url}
                    </span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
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
                    <button
                      type="button"
                      onClick={() => {
                        setPartners((prev) =>
                          prev.filter((p) => p.id !== partner.id)
                        );
                        const msg = `Đã xóa "${partner.name}".`;
                        setNotice(msg);
                        toast.success(msg);
                      }}
                      aria-label={`Xóa ${partner.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PartnerFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialPartner={editing}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
