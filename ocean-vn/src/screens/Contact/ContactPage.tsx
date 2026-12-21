import React from "react";
import { ArrowUpRight, Building2, MapPin, Navigation } from "lucide-react";
import type { ContactPageData } from "@/src/types";
import { CONTACT_PAGE_DATA } from "./contactData";
import ContactChannelsSection from "./components/ContactChannelsSection";
import ContactLocationMap from "./components/ContactLocationMap";

interface ContactPageProps {
  data?: ContactPageData;
}

export default function ContactPage({
  data = CONTACT_PAGE_DATA,
}: ContactPageProps) {
  const { location } = data;

  return (
    <div className="bg-background text-foreground">
      {/* Header giới thiệu trang Liên hệ */}
      <section
        aria-labelledby="contact-page-heading"
        className="border-b border-border bg-background py-10 sm:py-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl border-l-4 border-brand-sky pl-4">
            <h1
              id="contact-page-heading"
              className="motion-enter-up text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              {data.title}
            </h1>
            <p
              style={{ "--m-delay": "110ms" } as React.CSSProperties}
              className="motion-enter-up mt-2 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base"
            >
              {data.subtitle}
            </p>
          </div>
        </div>
      </section>

      {/* Bố cục 2 cột: Kênh liên hệ ngoài (trái) & Bản đồ vị trí ICOE (phải) */}
      <section
        aria-label="Kênh liên hệ và bản đồ vị trí cơ quan"
        className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:pb-16"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <ContactChannelsSection channels={data.channels} />
          </div>

          <div
            style={{ "--m-delay": "240ms" } as React.CSSProperties}
            className="motion-enter-up space-y-4 lg:col-span-7"
          >
            <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
              Địa điểm cơ quan liên hệ
            </h2>

            <div className="motion-card overflow-hidden rounded-xl border border-border bg-background hover:border-brand-sky/55">
              {/* Thông tin Viện Kỹ thuật Biển (ICOE) */}
              <div className="space-y-3 border-b border-border p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-steel/30 bg-brand-steel-soft text-brand-steel-dark">
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-foreground sm:text-lg">
                        {location.organizationName} ({location.shortName})
                      </h3>
                      <p className="text-xs font-medium text-brand-steel-dark sm:text-sm">
                        {location.englishName}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="flex items-start gap-2 text-sm font-medium text-foreground">
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-brand-sky-dark"
                    aria-hidden="true"
                  />
                  <span>{location.address}</span>
                </p>

                <p className="text-pretty text-justify text-xs leading-relaxed text-foreground-secondary sm:text-sm">
                  {location.relationNote}
                </p>
              </div>

              {/* Bản đồ MapLibre */}
              <ContactLocationMap location={location} />

              {/* Thanh tọa độ & nút mở chỉ đường Google Maps */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-5 py-3.5">
                <span className="font-mono text-xs text-foreground-muted">
                  Tọa độ tham chiếu: {location.latitude.toFixed(4)}° N,{" "}
                  {location.longitude.toFixed(4)}° E
                </span>

                <a
                  href={location.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="motion-btn group inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
                >
                  <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Mở trên Google Maps</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
