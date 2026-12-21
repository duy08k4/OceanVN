import React from "react";
import Image from "next/image";
import { ArrowUpRight, Loader2 } from "lucide-react";
import { PublicErrorNotice } from "@/src/components/PublicSectionState";
import ScrollReveal from "@/src/components/ScrollReveal";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import type { SupportingOrganization } from "@/src/types";

interface PartnersSectionProps {
  partners: SupportingOrganization[];
  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;
}

export default function PartnersSection({
  partners,
  isLoading = false,
  isError = false,
  errorMessage,
  onRetry,
}: PartnersSectionProps) {
  if (!isLoading && !isError && partners.length === 0) return null;

  return (
    <section
      aria-labelledby="home-partners-heading"
      className="border-t border-border bg-background py-14 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <ScrollReveal distance="sm">
          <h2
            id="home-partners-heading"
            className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
          >
            Những nhà tài trợ & đồng hành
          </h2>
        </ScrollReveal>

        {isLoading ? (
          <div className="mt-6 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-sky-dark" aria-hidden="true" />
              <span>Đang tải danh sách đơn vị đồng hành...</span>
            </div>
            <div className="grid grid-cols-1 border-t border-l border-border sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex flex-col justify-between gap-6 border-r border-b border-border bg-background p-6"
                >
                  <div className="h-9 w-28 animate-pulse rounded bg-surface-muted" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-surface-muted" />
                </div>
              ))}
            </div>
          </div>
        ) : isError ? (
          <PublicErrorNotice
            compact
            className="mt-6"
            title="Không thể tải danh sách đơn vị đồng hành"
            message={
              errorMessage ??
              "Không thể tải danh sách nhà tài trợ lúc này. Vui lòng thử lại sau."
            }
            onRetry={onRetry}
          />
        ) : (
        <div className="mt-6 grid grid-cols-1 border-t border-l border-border sm:grid-cols-2 lg:grid-cols-4">
          {partners.map((partner, index) => (
            <ScrollReveal
              key={partner.id}
              delayMs={(index % 4) * 90 + Math.floor(index / 4) * 60}
              distance="md"
              className="flex flex-col border-r border-b border-border bg-background"
            >
              <a
                href={partner.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-1 flex-col justify-between gap-6 p-6 transition-colors duration-150 hover:bg-surface active:scale-[0.995]"
              >
                <div className="flex h-10 items-center">
                  {partner.logoUrl ? (
                    <Image
                      src={getOptimizedCloudinaryUrl(partner.logoUrl, "card")}
                      alt={`Logo ${partner.name}`}
                      width={140}
                      height={40}
                      className="h-9 w-auto max-w-[140px] object-contain opacity-85 grayscale transition-all duration-200 group-hover:scale-[1.03] group-hover:opacity-100 group-hover:grayscale-0"
                    />
                  ) : (
                    <span className="font-mono text-lg font-bold tracking-wider text-foreground-muted transition-colors duration-150 group-hover:text-brand-steel-dark">
                      {partner.shortName}
                    </span>
                  )}
                </div>

                <div className="flex items-end justify-between gap-3">
                  <h3 className="text-sm font-medium leading-snug text-foreground transition-colors duration-150 group-hover:text-brand-sky-dark">
                    {partner.name}
                  </h3>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-foreground-subtle opacity-60 transition-all duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-sky-dark group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </div>
              </a>
            </ScrollReveal>
          ))}
        </div>
        )}
      </div>
    </section>
  );
}
