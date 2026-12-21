import React from "react";
import Link from "next/link";
import { ArrowRight, Compass, MapPin } from "lucide-react";

interface SpeciesMapBannerProps {
  totalSpecies: number;
  totalCoordinates: number;
}

export default function SpeciesMapBanner({
  totalSpecies,
  totalCoordinates,
}: SpeciesMapBannerProps) {
  return (
    <Link
      href="/species/map"
      target="_blank"
      rel="noopener noreferrer"
      className="motion-card group relative block overflow-hidden rounded-2xl border border-brand-sky/35 bg-brand-sky-soft p-4 hover:border-brand-sky hover:bg-brand-sky-soft/85 dark:hover:bg-surface sm:p-6"
    >
      {/* Đồ họa đường bờ & điểm tọa độ tối giản trang trí nền phải trên desktop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 180"
        className="pointer-events-none absolute top-0 right-0 hidden h-full w-72 text-brand-sky/25 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 md:block"
      >
        <circle
          cx="240"
          cy="90"
          r="68"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <circle
          cx="240"
          cy="90"
          r="38"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
        <path
          d="M150 20 C 180 55, 195 95, 175 155"
          fill="none"
          stroke="#5e85b1"
          strokeOpacity="0.3"
          strokeWidth="2"
        />
        <circle cx="215" cy="58" r="4" fill="#38a9f4" />
        <circle cx="258" cy="84" r="5" fill="#f64e45" />
        <circle cx="232" cy="126" r="4" fill="#5e85b1" />
        <circle cx="278" cy="112" r="3.5" fill="#38a9f4" />
      </svg>

      <div className="relative z-10 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="max-w-2xl space-y-2.5">
          {/* Hàng nhãn ngắn gọn trên 1 dòng */}
          <div className="flex items-center justify-between gap-2 sm:justify-start">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-brand-sky/30 bg-background px-2.5 py-1 text-xs font-semibold text-brand-steel-dark">
              <Compass
                className="h-3.5 w-3.5 shrink-0 text-brand-sky-dark"
                aria-hidden="true"
              />
              <span>Bản đồ toàn trang</span>
            </span>

            <span className="whitespace-nowrap font-mono text-[11px] font-medium text-foreground-muted">
              {totalCoordinates} tọa độ • {totalSpecies} loài
            </span>
          </div>

          <h2 className="text-balance text-lg font-bold leading-snug tracking-tight text-foreground sm:text-2xl">
            Bản đồ phân bố sinh vật biển Việt&nbsp;Nam
          </h2>

          <p className="text-pretty text-justify text-sm leading-relaxed text-foreground-secondary">
            Khám phá vị trí ghi nhận từ Vịnh Bắc&nbsp;Bộ đến Hoàng&nbsp;Sa,
            Trường&nbsp;Sa và vùng biển Tây&nbsp;Nam; tìm kiếm và xem hồ sơ từng
            loài trực tiếp trên bản&nbsp;đồ.
          </p>
        </div>

        <div className="shrink-0">
          <span className="motion-btn inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-md bg-brand-sky px-5 py-2.5 text-sm font-semibold text-white shadow-xs group-hover:bg-brand-sky-dark sm:w-auto">
            <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Mở bản đồ phân bố</span>
            <ArrowRight
              className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}
