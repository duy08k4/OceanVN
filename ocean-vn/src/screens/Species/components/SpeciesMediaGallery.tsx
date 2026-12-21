"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Camera, ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import MediaPlaceholder from "@/src/screens/Home/components/MediaPlaceholder";
import type { SpeciesThumbnail } from "@/src/types";

interface SpeciesMediaGalleryProps {
  scientificName: string;
  primaryThumbnail: SpeciesThumbnail | null;
  secondaryThumbnails: SpeciesThumbnail[];
}

export default function SpeciesMediaGallery({
  scientificName,
  primaryThumbnail,
  secondaryThumbnails,
}: SpeciesMediaGalleryProps) {
  const allThumbnails: SpeciesThumbnail[] = primaryThumbnail
    ? [primaryThumbnail, ...secondaryThumbnails]
    : secondaryThumbnails;

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const count = allThumbnails.length;
  const activeItem =
    lightboxIndex !== null && allThumbnails[lightboxIndex]
      ? allThumbnails[lightboxIndex]
      : null;

  useEffect(() => {
    if (lightboxIndex === null || count === 0) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setLightboxIndex(null);
      } else if (event.key === "ArrowLeft" && count > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + count) % count
        );
      } else if (event.key === "ArrowRight" && count > 1) {
        setLightboxIndex((prev) => (prev === null ? null : (prev + 1) % count));
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [count, lightboxIndex]);

  if (count === 0) {
    return (
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-border bg-surface-muted">
        <MediaPlaceholder
          alt={scientificName}
          aspectHint="Chưa có ảnh thực địa"
        />
      </div>
    );
  }

  return (
    <>
      {primaryThumbnail && (
        <figure
          style={{ "--m-delay": "160ms" } as React.CSSProperties}
          className="motion-enter-up"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            aria-label={`Xem ảnh lớn của ${scientificName}`}
            className="group relative block aspect-[16/10] w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-surface-muted text-left transition-colors duration-200 hover:border-brand-sky/55"
          >
            <Image
              src={getOptimizedCloudinaryUrl(primaryThumbnail.thumbnail, "full")}
              alt={primaryThumbnail.description ?? scientificName}
              fill
              priority
              className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
            />
            <span className="glass-badge absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-foreground transition-transform duration-150 group-hover:scale-[1.03]">
              <Maximize2
                className="h-3.5 w-3.5 text-brand-steel"
                aria-hidden="true"
              />
              <span>Xem toàn màn hình</span>
            </span>
          </button>

          {primaryThumbnail.description && (
            <figcaption className="mt-2.5 flex items-start gap-2 text-justify text-xs leading-relaxed text-foreground-muted sm:text-sm">
              <Camera
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel"
                aria-hidden="true"
              />
              <span>{primaryThumbnail.description}</span>
            </figcaption>
          )}
        </figure>
      )}

      {secondaryThumbnails.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {secondaryThumbnails.map((item, idx) => {
            const targetIndex = primaryThumbnail ? idx + 1 : idx;
            return (
              <ScrollReveal
                key={item.id}
                delayMs={(idx % 3) * 100}
                distance="md"
              >
                <figure className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(targetIndex)}
                    aria-label={`Phóng to ảnh: ${item.description ?? scientificName}`}
                    className="group relative aspect-[4/3] w-full cursor-zoom-in overflow-hidden rounded-lg border border-border bg-surface-muted transition-colors duration-200 hover:border-brand-sky/55"
                  >
                    <Image
                      src={getOptimizedCloudinaryUrl(item.thumbnail, "card")}
                      alt={item.description ?? scientificName}
                      fill
                      className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    />
                  </button>
                  {item.description && (
                    <figcaption className="mt-1.5 line-clamp-2 text-justify text-[11px] leading-snug text-foreground-muted">
                      {item.description}
                    </figcaption>
                  )}
                </figure>
              </ScrollReveal>
            );
          })}
        </div>
      )}

      {activeItem && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeItem.description ?? scientificName}
          onClick={() => setLightboxIndex(null)}
          className="motion-backdrop fixed inset-0 z-[100] flex flex-col justify-between bg-black/92 p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-6xl items-center justify-between text-white"
          >
            <span className="font-mono text-xs font-medium text-white/80">
              {lightboxIndex + 1} / {count}
            </span>

            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Đóng xem ảnh toàn màn hình"
              className="motion-btn inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="motion-lightbox-stage relative mx-auto my-4 flex w-full max-w-6xl flex-1 items-center justify-center">
            {count > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + count) % count);
                }}
                aria-label="Ảnh trước"
                className="motion-btn absolute left-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white hover:bg-black/80 sm:left-2"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
            )}

            <div
              onClick={(e) => e.stopPropagation()}
              className="relative h-full w-full"
            >
              <Image
                src={getOptimizedCloudinaryUrl(activeItem.thumbnail, "full")}
                alt={activeItem.description ?? scientificName}
                fill
                priority
                className="object-contain"
              />
            </div>

            {count > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % count);
                }}
                aria-label="Ảnh tiếp theo"
                className="motion-btn absolute right-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white hover:bg-black/80 sm:right-2"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-4xl items-center justify-center text-center"
          >
            <p className="text-sm font-medium text-white/90">
              {activeItem.description ?? scientificName}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
