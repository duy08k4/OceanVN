"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, Home, RefreshCw } from "lucide-react";

export default function WebsiteError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
      <div
        role="alert"
        className="flex flex-col items-center rounded-2xl border border-status-danger/30 bg-status-danger-soft px-6 py-12 text-center"
      >
        <AlertCircle
          className="h-10 w-10 text-status-danger"
          aria-hidden="true"
        />
        <h1 className="mt-4 text-xl font-bold text-foreground sm:text-2xl">
          Không thể hiển thị trang lúc này
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-foreground-muted">
          Kết nối tới dữ liệu bị gián đoạn hoặc hệ thống đang bận tạm thời.
          Bạn có thể thử tải lại trang hoặc quay về trang chủ.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="motion-btn inline-flex items-center gap-1.5 rounded-md bg-brand-sky px-4 py-2 text-sm font-semibold text-white hover:bg-brand-sky-dark"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Tải lại trang</span>
          </button>
          <Link
            href="/"
            className="motion-btn inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-background px-4 py-2 text-sm font-semibold text-foreground hover:bg-surface"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
