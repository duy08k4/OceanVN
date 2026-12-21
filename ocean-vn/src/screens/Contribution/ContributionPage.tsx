"use client";

import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Info, Loader2 } from "lucide-react";
import { PublicErrorNotice } from "@/src/components/PublicSectionState";
import ScrollReveal from "@/src/components/ScrollReveal";
import { formatPublicErrorMessage } from "@/src/lib/errorMessages";
import {
  fetchPublicContributions,
  ORG_QUERY_KEYS,
} from "@/src/screens/AdminOrg/service";
import type {
  ContributionFormPresentation,
} from "@/src/types";
import {
  CONTRIBUTION_CLOSING_MESSAGE,
  CONTRIBUTION_FINANCIAL_PURPOSES,
  CONTRIBUTION_FORM_PRESENTATIONS,
  CONTRIBUTION_INTRO_PARAGRAPHS,
  CONTRIBUTION_SIGNATURE,
} from "./contributionData";
import ContributionFormCard from "./components/ContributionFormCard";
import ContributionQrCard from "./components/ContributionQrCard";

const DEFAULT_FORM_PRESENTATION: ContributionFormPresentation = {
  description:
    "Tiếp nhận thông tin và tư liệu đóng góp trực tiếp từ cộng đồng qua Google Form.",
  note: "Thông tin đóng góp được ban quản trị rà soát trước khi công bố.",
  ctaLabel: "Mở biểu mẫu đóng góp",
};

export default function ContributionPage() {
  const contributionsQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.publicContributions,
    queryFn: fetchPublicContributions,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const resolvedQrs = contributionsQuery.data?.qrs ?? [];
  const resolvedForms = contributionsQuery.data?.forms ?? [];

  const activeQrs = resolvedQrs.filter((item) => item.is_active);
  const activeForms = resolvedForms.filter((item) => item.is_active);

  return (
    <div className="bg-background text-foreground">
      {/* Header giới thiệu trang Đóng góp */}
      <section
        aria-labelledby="contribution-page-heading"
        className="border-b border-border bg-background py-10 sm:py-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl border-l-4 border-brand-coral pl-4">
            <h1
              id="contribution-page-heading"
              className="motion-enter-up text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Đóng góp cho SVBVN
            </h1>
            <p
              style={{ "--m-delay": "110ms" } as React.CSSProperties}
              className="motion-enter-up mt-2 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base"
            >
              Chung tay xây dựng kho dữ liệu mở miễn phí về đa dạng sinh học
              biển Việt&nbsp;Nam — nơi mỗi bức ảnh thực địa, tài liệu nghiên cứu
              hay sự đồng hành của bạn đều mang lại giá trị lâu dài cho cộng đồng.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:pb-16">
        {/* Thư ngỏ cảm ơn & lời kêu gọi đóng góp */}
        <section
          aria-labelledby="contribution-letter-heading"
          style={{ "--m-delay": "190ms" } as React.CSSProperties}
          className="motion-enter-up rounded-xl border border-border bg-surface/60 p-5 sm:p-7"
        >
          <h2
            id="contribution-letter-heading"
            className="text-lg font-bold tracking-tight text-foreground sm:text-xl"
          >
            Thư ngỏ từ Nhóm Sinh vật biển Việt Nam
          </h2>
          <div className="mt-3 space-y-3">
            {CONTRIBUTION_INTRO_PARAGRAPHS.map((paragraph, index) => (
              <p
                key={index}
                style={{ "--m-delay": `${250 + index * 95}ms` } as React.CSSProperties}
                className="motion-enter-up text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base"
              >
                {paragraph}
              </p>
            ))}
          </div>
        </section>

        {contributionsQuery.isPending ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand-sky-dark" aria-hidden="true" />
              <span>Đang tải biểu mẫu và thông tin đóng góp...</span>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {Array.from({ length: 2 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-52 animate-pulse rounded-xl border border-border bg-surface"
                />
              ))}
            </div>
          </div>
        ) : contributionsQuery.isError ? (
          <PublicErrorNotice
            title="Không thể tải thông tin đóng góp lúc này"
            message={formatPublicErrorMessage(
              contributionsQuery.error,
              "biểu mẫu và thông tin đóng góp"
            )}
            isRetrying={contributionsQuery.isFetching}
            onRetry={() => void contributionsQuery.refetch()}
          />
        ) : (
          <>
            {/* Phần 1 & 2 (Ưu tiên hàng đầu): Đóng góp Hình ảnh & Video và Tài liệu & Sách qua Google Form */}
            {activeForms.length > 0 && (
              <section
                aria-labelledby="contribution-forms-heading"
                className="space-y-5"
              >
                <ScrollReveal distance="sm" className="space-y-2">
                  <h2
                    id="contribution-forms-heading"
                    className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
                  >
                    Bạn có thể đóng góp tư liệu như thế nào?
                  </h2>
                  <p className="max-w-3xl text-pretty text-justify text-sm leading-relaxed text-foreground-secondary">
                    Hai hình thức đóng góp thiết thực nhất giúp làm giàu trực
                    tiếp dữ liệu sinh vật và kho tài liệu khoa học trên SVBVN
                    được tiếp nhận qua Google Form bên dưới:
                  </p>
                </ScrollReveal>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {activeForms.map((form, index) => (
                    <ScrollReveal
                      key={form.id}
                      delayMs={index * 130}
                      distance="lg"
                      className="flex flex-col"
                    >
                      <ContributionFormCard
                        orderNumber={index + 1}
                        form={form}
                        presentation={
                          CONTRIBUTION_FORM_PRESENTATIONS[form.kind] ??
                          DEFAULT_FORM_PRESENTATION
                        }
                      />
                    </ScrollReveal>
                  ))}
                </div>
              </section>
            )}

            {/* Phần 3 (Ưu tiên cuối cùng, hoàn toàn tự nguyện): Ủng hộ tài chính qua mã QR tĩnh */}
            {activeQrs.length > 0 && (
              <section
                aria-labelledby="contribution-qr-heading"
                className="space-y-5 border-t border-border pt-10"
              >
                <ScrollReveal distance="sm" className="space-y-2">
                  <h2
                    id="contribution-qr-heading"
                    className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
                  >
                    3. Ủng hộ tài chính (tùy điều kiện)
                  </h2>
                  <p className="max-w-3xl text-pretty text-justify text-sm leading-relaxed text-foreground-secondary">
                    Nếu có điều kiện và mong muốn tiếp sức thêm cho nhóm, bạn có
                    thể ủng hộ tự nguyện thông qua mã QR bên dưới. Mọi sự đồng
                    hành — dù chỉ là chia sẻ bài viết hay một bức ảnh đẹp — đều
                    vô cùng đáng quý.
                  </p>
                </ScrollReveal>

                <ScrollReveal
                  delayMs={55}
                  distance="sm"
                  className="space-y-3 rounded-xl border border-border bg-surface p-4 text-xs text-foreground-secondary sm:p-5 sm:text-sm"
                >
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      Mục đích sử dụng khoản đóng góp tài chính
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-pretty text-justify leading-relaxed">
                      {CONTRIBUTION_FINANCIAL_PURPOSES.map((purpose) => (
                        <li key={purpose}>{purpose}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-start gap-2 border-t border-border pt-3 text-xs text-foreground-muted">
                    <Info
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel"
                      aria-hidden="true"
                    />
                    <p className="text-pretty text-justify leading-relaxed">
                      Website không tích hợp cổng thanh toán trực tuyến và hoàn
                      toàn không mang tính bắt buộc; đây là thông tin chuyển
                      khoản tĩnh do đại diện{" "}
                      <strong className="font-semibold text-foreground">
                        Nhóm Sinh Vật Biển Việt Nam
                      </strong>{" "}
                      cung cấp.
                    </p>
                  </div>
                </ScrollReveal>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  {activeQrs.map((qr, index) => (
                    <ScrollReveal
                      key={qr.id}
                      delayMs={index * 130}
                      distance="lg"
                      className="flex flex-col"
                    >
                      <ContributionQrCard item={qr} />
                    </ScrollReveal>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* Lời cảm ơn & chữ ký cuối trang */}
        <ScrollReveal distance="sm">
          <footer className="border-t border-border pt-6">
            <p className="text-pretty text-justify text-sm leading-relaxed text-foreground-secondary">
              {CONTRIBUTION_CLOSING_MESSAGE}
            </p>
            <p className="mt-3 text-sm font-semibold text-foreground">
              {CONTRIBUTION_SIGNATURE}
            </p>
          </footer>
        </ScrollReveal>
      </div>
    </div>
  );
}
