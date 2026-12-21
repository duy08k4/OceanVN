"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Check, Copy, Landmark, StickyNote, UserCheck } from "lucide-react";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import type { ContributionQr } from "@/src/types";

interface ContributionQrCardProps {
  item: ContributionQr;
}

export default function ContributionQrCard({ item }: ContributionQrCardProps) {
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyAccount() {
    try {
      await navigator.clipboard.writeText(item.account_number);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      // Bỏ qua nếu trình duyệt chặn quyền clipboard
    }
  }

  return (
    <article className="motion-card group flex h-full flex-col gap-5 rounded-xl border border-border bg-background p-5 hover:border-brand-sky/55 sm:flex-row sm:items-start sm:p-6">
      {/* Khung ảnh mã QR tĩnh */}
      <div className="mx-auto shrink-0 sm:mx-0">
        <div className="w-44 overflow-hidden rounded-xl border border-border bg-white p-2.5 shadow-2xs transition-colors duration-200 group-hover:border-brand-sky/45 sm:w-48">
          <Image
            src={getOptimizedCloudinaryUrl(item.qr_url, "card")}
            alt={`Mã QR chuyển khoản ${item.bank_name} - ${item.representative}`}
            width={192}
            height={192}
            className="aspect-square h-auto w-full object-contain"
          />
        </div>
        <p className="mt-2 text-center font-mono text-[11px] text-foreground-muted">
          Quét mã QR bằng ứng dụng ngân hàng
        </p>
      </div>

      {/* Thông tin tài khoản chi tiết */}
      <div className="min-w-0 flex-1 space-y-3.5">
        <div>
          <span className="inline-flex items-center rounded border border-brand-sky/35 bg-brand-sky-soft px-2.5 py-0.5 text-xs font-semibold text-brand-sky-dark">
            {item.group_name}
          </span>
        </div>

        <dl className="space-y-2.5 text-sm">
          <div className="flex items-start gap-2.5">
            <UserCheck
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                Đại diện
              </dt>
              <dd className="font-semibold text-foreground">
                {item.representative}
              </dd>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <Landmark
              className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <dt className="text-xs font-medium text-foreground-muted">
                Ngân hàng
              </dt>
              <dd className="text-foreground-secondary">{item.bank_name}</dd>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-surface px-3.5 py-2.5">
            <dt className="text-xs font-medium text-foreground-muted">
              Số tài khoản
            </dt>
            <dd className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-base font-bold tracking-wide text-foreground">
                {item.account_number}
              </span>
              <button
                type="button"
                onClick={handleCopyAccount}
                className="motion-btn inline-flex items-center gap-1 rounded-md border border-border-strong bg-background px-2.5 py-1 text-xs font-medium text-foreground-secondary hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
              >
                {copied ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-status-safe"
                      aria-hidden="true"
                    />
                    <span className="text-status-safe">Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            </dd>
          </div>

          {item.note && (
            <div className="flex items-start gap-2 rounded-lg border border-border bg-surface/60 px-3 py-2 text-xs text-foreground-secondary">
              <StickyNote
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground-muted"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="font-semibold text-foreground">Ghi chú: </span>
                <span className="text-pretty">{item.note}</span>
              </div>
            </div>
          )}
        </dl>
      </div>
    </article>
  );
}
