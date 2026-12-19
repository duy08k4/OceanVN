"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { MOCK_ORGANIZATION_INFO } from "@/src/screens/Admin/adminData";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";

export default function AdminOrgInfoPage() {
  const [name, setName] = useState(MOCK_ORGANIZATION_INFO.name);
  const [foreword, setForeword] = useState(MOCK_ORGANIZATION_INFO.foreword ?? "");
  const [introduction, setIntroduction] = useState(
    MOCK_ORGANIZATION_INFO.introduction ?? ""
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      const msg = "Tên tổ chức không được để trống.";
      setError(msg);
      setNotice(null);
      toast.error(msg);
      return;
    }
    setError(null);
    const msg = "Đã lưu thông tin tổ chức.";
    setNotice(msg);
    toast.success(msg);
  }

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Thông tin tổ chức"
        description="Cập nhật tên tổ chức, lời ngỏ trang chủ và nội dung giới thiệu trên trang Về chúng tôi."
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

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-lg border border-border bg-background p-5"
      >
        <div className="space-y-1.5">
          <label
            htmlFor="org-name-input"
            className="block text-xs font-medium text-foreground"
          >
            Tên tổ chức <span className="text-brand-coral">*</span>
          </label>
          <input
            id="org-name-input"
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
          <label
            htmlFor="org-foreword-input"
            className="block text-xs font-medium text-foreground"
          >
            Lời ngỏ trang chủ
          </label>
          <textarea
            id="org-foreword-input"
            rows={7}
            value={foreword}
            onChange={(e) => setForeword(e.target.value)}
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed"
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="org-intro-input"
            className="block text-xs font-medium text-foreground"
          >
            Giới thiệu trang Về chúng tôi
          </label>
          <textarea
            id="org-intro-input"
            rows={6}
            value={introduction}
            onChange={(e) => setIntroduction(e.target.value)}
            className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed"
          />
        </div>

        <div className="flex justify-end border-t border-border pt-4">
          <button
            type="submit"
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Lưu thông tin</span>
          </button>
        </div>
      </form>
    </div>
  );
}
