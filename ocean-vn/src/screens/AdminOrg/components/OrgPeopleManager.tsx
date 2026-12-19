"use client";

import React, { useMemo, useState } from "react";
import { toast } from "sonner";
import { Edit3, Plus, Search, Trash2, User } from "lucide-react";
import { normalizeVietnameseText } from "@/src/lib/format";
import AdminDrawer from "@/src/screens/Admin/components/AdminDrawer";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import type { OrgPersonItem } from "@/src/types";

interface OrgPeopleManagerProps {
  title: string;
  description: string;
  itemLabel: string;
  initialItems: OrgPersonItem[];
}

function PersonFormDrawer({
  open,
  initialPerson,
  itemLabel,
  onClose,
  onSave,
}: {
  open: boolean;
  initialPerson: OrgPersonItem | null;
  itemLabel: string;
  onClose: () => void;
  onSave: (item: OrgPersonItem) => void;
}) {
  const [name, setName] = useState(initialPerson?.name ?? "");
  const [affiliation, setAffiliation] = useState(
    initialPerson?.affiliation ?? ""
  );
  const [thumbnail, setThumbnail] = useState(initialPerson?.thumbnail ?? "");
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

    onSave({
      id: initialPerson?.id ?? `person-${Date.now()}`,
      name: name.trim(),
      affiliation: affiliation.trim() || null,
      thumbnail: thumbnail.trim() || null,
      description: description.trim() || null,
    });
  }

  return (
    <AdminDrawer
      open
      onClose={onClose}
      title={
        initialPerson ? `Chỉnh sửa ${itemLabel}` : `Thêm ${itemLabel}`
      }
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
            form="org-person-form"
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            Lưu thông tin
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
            Đơn vị công tác / Vai trò
          </label>
          <input
            type="text"
            value={affiliation}
            onChange={(e) => setAffiliation(e.target.value)}
            placeholder="Viện Hải dương học, CTV khảo sát..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Đường dẫn ảnh đại diện
          </label>
          <input
            type="text"
            value={thumbnail}
            onChange={(e) => setThumbnail(e.target.value)}
            placeholder="https://..."
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-xs"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Giới thiệu / Đóng góp
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed"
          />
        </div>
      </form>
    </AdminDrawer>
  );
}

export default function OrgPeopleManager({
  title,
  description,
  itemLabel,
  initialItems,
}: OrgPeopleManagerProps) {
  const [items, setItems] = useState<OrgPersonItem[]>(initialItems);
  const [query, setQuery] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<OrgPersonItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeVietnameseText(query);
    if (!q) return items;
    return items.filter((item) =>
      [item.name, item.affiliation ?? "", item.description ?? ""].some((v) =>
        normalizeVietnameseText(v).includes(q)
      )
    );
  }, [items, query]);

  function handleSave(next: OrgPersonItem) {
    setItems((prev) => {
      const exists = prev.some((x) => x.id === next.id);
      return exists ? prev.map((x) => (x.id === next.id ? next : x)) : [next, ...prev];
    });
    setDrawerOpen(false);
    const msg = editing
      ? `Đã cập nhật ${itemLabel} "${next.name}".`
      : `Đã thêm ${itemLabel} "${next.name}".`;
    setNotice(msg);
    toast.success(msg);
  }

  function handleDelete(item: OrgPersonItem) {
    setItems((prev) => prev.filter((x) => x.id !== item.id));
    const msg = `Đã xóa "${item.name}".`;
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title={title}
        description={description}
        meta={`${items.length} hồ sơ`}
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
            <span>Thêm {itemLabel}</span>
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

      <div className="overflow-hidden rounded-lg border border-border bg-background">
        <div className="overflow-x-auto">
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
                              src={item.thumbnail}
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
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          aria-label={`Xóa ${item.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-foreground-muted hover:text-status-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PersonFormDrawer
        key={editing?.id ?? (drawerOpen ? "new" : "closed")}
        open={drawerOpen}
        initialPerson={editing}
        itemLabel={itemLabel}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSave}
      />
    </div>
  );
}
