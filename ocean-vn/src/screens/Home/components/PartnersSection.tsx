import React from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import type { SupportingOrganization } from "@/src/types";

interface PartnersSectionProps {
  partners: SupportingOrganization[];
}

export default function PartnersSection({ partners }: PartnersSectionProps) {
  if (partners.length === 0) return null;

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
      </div>
    </section>
  );
}
