"use client";

import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, Loader2, RefreshCw, Save } from "lucide-react";
import { hasAnyPermission } from "@/src/lib/permissions";
import AdminPageHeader from "@/src/screens/Admin/components/AdminPageHeader";
import { fetchCurrentSession } from "@/src/screens/AdminLogin/service";
import type { OrganizationInfo } from "@/src/types";
import {
  fetchOrganizationInfo,
  formatOrgErrorMessage,
  ORG_QUERY_KEYS,
  saveOrganizationInfo,
} from "./service";

function OrgInfoForm({
  initialOrg,
  canEdit,
}: {
  initialOrg: OrganizationInfo | null;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(
    initialOrg?.name ?? "Nhóm Sinh vật biển Việt Nam"
  );
  const [foreword, setForeword] = useState(initialOrg?.foreword ?? "");
  const [introduction, setIntroduction] = useState(
    initialOrg?.introduction ?? ""
  );
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: saveOrganizationInfo,
    onSuccess: (res) => {
      queryClient.setQueryData(ORG_QUERY_KEYS.adminOrganization, res.organization);
      queryClient.setQueryData(ORG_QUERY_KEYS.organization, res.organization);
      void queryClient.invalidateQueries({
        queryKey: ORG_QUERY_KEYS.adminOrganization,
      });
      void queryClient.invalidateQueries({
        queryKey: ORG_QUERY_KEYS.organization,
      });
      setError(null);
      toast.success("Đã lưu thông tin tổ chức.");
    },
    onError: (err) => {
      const msg = formatOrgErrorMessage(err);
      setError(msg);
      toast.error(msg);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canEdit) return;
    const trimmedName = name.trim();
    if (!trimmedName) {
      const msg = "Tên tổ chức không được để trống.";
      setError(msg);
      toast.error(msg);
      return;
    }

    mutation.mutate({
      name: trimmedName,
      foreword: foreword.trim() || null,
      introduction: introduction.trim() || null,
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-lg border border-border bg-background p-5"
    >
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {!initialOrg && (
        <div className="rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs text-foreground-muted">
          Cơ sở dữ liệu chưa có bản ghi thông tin tổ chức. Điền và lưu để tạo
          bản ghi chính thức hiển thị trên Trang chủ và Về chúng tôi.
        </div>
      )}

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
          disabled={!canEdit || mutation.isPending}
          value={name}
          onChange={(e) => {
            setError(null);
            setName(e.target.value);
          }}
          className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm disabled:opacity-60"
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
          disabled={!canEdit || mutation.isPending}
          value={foreword}
          onChange={(e) => setForeword(e.target.value)}
          placeholder="Ngăn cách các đoạn văn bằng một dòng trống (Enter 2 lần)..."
          className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed disabled:opacity-60"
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
          disabled={!canEdit || mutation.isPending}
          value={introduction}
          onChange={(e) => setIntroduction(e.target.value)}
          placeholder="Ngăn cách các đoạn văn bằng một dòng trống (Enter 2 lần)..."
          className="w-full rounded-md border border-border-strong bg-background px-3 py-2 text-sm leading-relaxed disabled:opacity-60"
        />
      </div>

      <div className="flex justify-end border-t border-border pt-4">
        <button
          type="submit"
          disabled={!canEdit || mutation.isPending}
          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {mutation.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{mutation.isPending ? "Đang lưu..." : "Lưu thông tin"}</span>
        </button>
      </div>
    </form>
  );
}

export default function AdminOrgInfoPage() {
  const sessionQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: fetchCurrentSession,
    retry: false,
  });

  const orgQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.adminOrganization,
    queryFn: () => fetchOrganizationInfo({ auth: true }),
    staleTime: 0,
  });

  const canEdit = hasAnyPermission(
    sessionQuery.data?.user.role ?? null,
    sessionQuery.data?.permissions ?? [],
    ["org::info::update"]
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Thông tin tổ chức"
        description="Cập nhật tên tổ chức, lời ngỏ trang chủ và nội dung giới thiệu trên trang Về chúng tôi."
      />

      {orgQuery.isPending ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-12 text-xs text-foreground-muted">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          <span>Đang tải thông tin tổ chức...</span>
        </div>
      ) : orgQuery.isError ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-status-danger/30 bg-status-danger-soft px-4 py-3 text-xs text-status-danger">
          <span>{formatOrgErrorMessage(orgQuery.error)}</span>
          <button
            type="button"
            onClick={() => void orgQuery.refetch()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-status-danger/30 bg-background px-3 font-medium text-foreground hover:bg-surface"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </div>
      ) : (
        <OrgInfoForm
          key={orgQuery.data?.id ?? "new-org"}
          initialOrg={orgQuery.data}
          canEdit={canEdit}
        />
      )}
    </div>
  );
}
