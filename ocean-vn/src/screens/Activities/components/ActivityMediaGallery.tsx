"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { Camera, ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import type { PostAsset } from "@/src/types";

interface ActivityMediaGalleryProps {
  title: string;
  primaryAsset: PostAsset | null;
  secondaryAssets: PostAsset[];
  children?: React.ReactNode;
}

export default function ActivityMediaGallery({
  title,
  primaryAsset,
  secondaryAssets,
  children,
}: ActivityMediaGalleryProps) {
  const allAssets: PostAsset[] = primaryAsset
    ? [primaryAsset, ...secondaryAssets]
    : secondaryAssets;

  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const assetCount = allAssets.length;
  const activeAsset =
    lightboxIndex !== null && allAssets[lightboxIndex]
      ? allAssets[lightboxIndex]
      : null;

  useEffect(() => {
    if (lightboxIndex === null || assetCount === 0) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setLightboxIndex(null);
      } else if (event.key === "ArrowLeft" && assetCount > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + assetCount) % assetCount
        );
      } else if (event.key === "ArrowRight" && assetCount > 1) {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % assetCount
        );
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [assetCount, lightboxIndex]);

  if (assetCount === 0) {
    return <>{children}</>;
  }

  return (
    <>
      {/* Ảnh chính (is_primary) đầu bài viết */}
      {primaryAsset && (
        <figure
          style={{ "--m-delay": "330ms" } as React.CSSProperties}
          className="motion-enter-up mt-8"
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            aria-label={`Xem ảnh lớn: ${primaryAsset.description ?? title}`}
            className="group relative block aspect-[16/9] w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-surface-muted text-left transition-colors duration-200 hover:border-brand-sky/55"
          >
            <Image
              src={getOptimizedCloudinaryUrl(primaryAsset.url, "full")}
              alt={primaryAsset.description ?? title}
              fill
              priority
              className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.02]"
            />
            <span className="glass-badge absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium text-foreground transition-transform duration-150 group-hover:scale-[1.03]">
              <Maximize2 className="h-3.5 w-3.5 text-brand-steel" aria-hidden="true" />
              <span>Xem toàn màn hình</span>
            </span>
          </button>

          {primaryAsset.description && (
            <figcaption className="mt-2.5 flex items-start gap-2 text-justify text-xs leading-relaxed text-foreground-muted sm:text-sm">
              <Camera
                className="mt-0.5 h-4 w-4 shrink-0 text-brand-steel"
                aria-hidden="true"
              />
              <span>{primaryAsset.description}</span>
            </figcaption>
          )}
        </figure>
      )}

      {/* Nội dung bài viết đặt giữa ảnh bìa và thư viện ảnh phụ */}
      {children}

      {/* Lưới ảnh tư liệu thực địa bổ sung */}
      {secondaryAssets.length > 0 && (
        <section
          aria-labelledby="activity-gallery-heading"
          className="mt-10 border-t border-border pt-8"
        >
          <ScrollReveal distance="sm" className="flex items-baseline justify-between gap-2">
            <h2
              id="activity-gallery-heading"
              className="text-lg font-semibold text-foreground sm:text-xl"
            >
              Tư liệu hình ảnh thực địa
            </h2>
            <span className="font-mono text-xs text-foreground-muted">
              {secondaryAssets.length} ảnh bổ sung
            </span>
          </ScrollReveal>

          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {secondaryAssets.map((asset, index) => {
              const targetIndex = primaryAsset ? index + 1 : index;
              return (
                <ScrollReveal
                  key={asset.id}
                  delayMs={(index % 2) * 115}
                  distance="lg"
                >
                  <figure className="flex flex-col">
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(targetIndex)}
                      aria-label={`Phóng to ảnh: ${asset.description ?? title}`}
                      className="group relative aspect-[16/10] w-full cursor-zoom-in overflow-hidden rounded-xl border border-border bg-surface-muted transition-colors duration-200 hover:border-brand-sky/55"
                    >
                      <Image
                        src={getOptimizedCloudinaryUrl(asset.url, "card")}
                        alt={asset.description ?? title}
                        fill
                        className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                      />
                    </button>
                    {asset.description && (
                      <figcaption className="mt-2 text-justify text-xs leading-relaxed text-foreground-muted">
                        {asset.description}
                      </figcaption>
                    )}
                  </figure>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      )}

      {/* Lightbox xem ảnh toàn màn hình */}
      {activeAsset && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeAsset.description ?? title}
          onClick={() => setLightboxIndex(null)}
          className="motion-backdrop fixed inset-0 z-[100] flex flex-col justify-between bg-black/92 p-4 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-6xl items-center justify-between text-white"
          >
            <span className="font-mono text-xs font-medium text-white/80">
              {lightboxIndex + 1} / {assetCount}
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
            {assetCount > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + assetCount) % assetCount);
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
                src={getOptimizedCloudinaryUrl(activeAsset.url, "full")}
                alt={activeAsset.description ?? title}
                fill
                priority
                className="object-contain"
              />
            </div>

            {assetCount > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % assetCount);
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
              {activeAsset.description ?? title}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
