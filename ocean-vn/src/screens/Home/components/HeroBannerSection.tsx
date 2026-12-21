"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Search,
  X,
} from "lucide-react";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";
import type { HomeBannerData } from "@/src/types";
import MediaPlaceholder from "./MediaPlaceholder";

interface HeroBannerSectionProps {
  banner: HomeBannerData;
}

const AUTO_SLIDE_INTERVAL_MS = 5000;

export default function HeroBannerSection({ banner }: HeroBannerSectionProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [loadedIndices, setLoadedIndices] = useState<number[]>([0]);
  const [isHovered, setIsHovered] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  const slides = banner.slides;
  const slideCount = slides.length;
  const safeIndex = slideCount > 0 ? activeIndex % slideCount : 0;
  const currentSlide = slides[safeIndex];
  const isPaused = isHovered || isSearchFocused || isLightboxOpen;

  function goToSlide(nextIndex: number) {
    setActiveIndex(nextIndex);
    setLoadedIndices((prev) =>
      prev.includes(nextIndex) ? prev : [...prev, nextIndex]
    );
  }

  useEffect(() => {
    if (slideCount <= 1 || isPaused) {
      return;
    }

    const timer = window.setInterval(() => {
      const nextIndex = (safeIndex + 1) % slideCount;
      setActiveIndex(nextIndex);
      setLoadedIndices((prev) =>
        prev.includes(nextIndex) ? prev : [...prev, nextIndex]
      );
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [slideCount, isPaused, safeIndex]);

  useEffect(() => {
    if (!isLightboxOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsLightboxOpen(false);
      } else if (event.key === "ArrowLeft" && slideCount > 1) {
        const nextIndex = (safeIndex - 1 + slideCount) % slideCount;
        setActiveIndex(nextIndex);
        setLoadedIndices((prev) =>
          prev.includes(nextIndex) ? prev : [...prev, nextIndex]
        );
      } else if (event.key === "ArrowRight" && slideCount > 1) {
        const nextIndex = (safeIndex + 1) % slideCount;
        setActiveIndex(nextIndex);
        setLoadedIndices((prev) =>
          prev.includes(nextIndex) ? prev : [...prev, nextIndex]
        );
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isLightboxOpen, safeIndex, slideCount]);

  function handlePrevSlide() {
    if (slideCount <= 1) return;
    goToSlide((safeIndex - 1 + slideCount) % slideCount);
  }

  function handleNextSlide() {
    if (slideCount <= 1) return;
    goToSlide((safeIndex + 1) % slideCount);
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    const targetUrl = trimmed
      ? `/species?q=${encodeURIComponent(trimmed)}`
      : "/species";
    router.push(targetUrl);
  }

  return (
    <>
      <section
        aria-label="Banner giới thiệu SVBVN"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className="relative flex min-h-[540px] w-full items-end overflow-hidden border-b border-border bg-surface-muted sm:min-h-[620px] lg:min-h-[680px]"
      >
        {/* Danh sách slide ảnh nền toàn chiều rộng, chỉ tải ảnh sau khi được chuyển tới */}
        <div className="absolute inset-0">
          {slides.map((slide, index) => {
            const isActive = index === safeIndex;
            const shouldMount = isActive || loadedIndices.includes(index);
            if (!shouldMount) {
              return null;
            }
            return (
              <div
                key={slide.id}
                aria-hidden={!isActive}
                className={cn(
                  "absolute inset-0 transition-all duration-[1050ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
                  isActive
                    ? "scale-100 opacity-100"
                    : "pointer-events-none scale-[1.05] opacity-0"
                )}
              >
                <MediaPlaceholder
                  imageUrl={slide.imageUrl}
                  alt={slide.imageAlt}
                  priority={index === 0}
                  variant="banner"
                />
              </div>
            );
          })}
        </div>

        {/* Lớp bấm phủ vùng ảnh nền để mở xem ảnh toàn màn hình */}
        {currentSlide && (
          <button
            type="button"
            onClick={() => setIsLightboxOpen(true)}
            aria-label={`Xem ảnh toàn màn hình: ${currentSlide.imageAlt}`}
            className="absolute inset-0 z-[5] cursor-zoom-in bg-transparent"
          />
        )}

        {/* Nút chuyển slide trái / phải */}
        {slideCount > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrevSlide}
              aria-label="Ảnh banner trước"
              className="motion-btn group/nav absolute top-1/2 left-4 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border/80 bg-background/80 text-foreground shadow-sm hover:bg-background md:inline-flex lg:left-6"
            >
              <ChevronLeft
                className="h-5 w-5 transition-transform duration-150 group-hover/nav:-translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={handleNextSlide}
              aria-label="Ảnh banner tiếp theo"
              className="motion-btn group/nav absolute top-1/2 right-4 z-20 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-border/80 bg-background/80 text-foreground shadow-sm hover:bg-background md:inline-flex lg:right-6"
            >
              <ChevronRight
                className="h-5 w-5 transition-transform duration-150 group-hover/nav:translate-x-0.5"
                aria-hidden="true"
              />
            </button>
          </>
        )}

        {/* Nội dung đặt thấp ở phần dưới để chừa thoáng vùng giữa ảnh, nền sáng trong suốt không làm nhòe */}
        <div className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl px-4 pt-28 pb-8 sm:px-6 sm:pb-10 lg:px-8 lg:pb-12">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            {/* Box giới thiệu tổ chức nền trong suốt (không blur) thích ứng Sáng/Tối */}
            <div className="motion-hero-up pointer-events-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-white/80 bg-white/65 shadow-[0_20px_50px_rgba(0,0,0,0.18)] dark:border-border/85 dark:bg-background/80">
              <div
                aria-hidden="true"
                className="motion-draw-x h-1 w-full bg-[linear-gradient(90deg,var(--brand-sky)_0%,var(--brand-steel)_90%,var(--brand-coral)_100%)]"
              />

              <div className="p-5 sm:p-6">
                <div
                  style={{ "--m-delay": "90ms" } as React.CSSProperties}
                  className="motion-enter-up flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="inline-flex items-center gap-2.5">
                    <Image
                      src="/OceanVN.png"
                      alt="Logo SVBVN"
                      width={32}
                      height={32}
                      className="h-8 w-8 shrink-0 object-contain"
                    />
                    <span className="inline-flex items-center gap-2 rounded-full border border-brand-sky/35 bg-brand-sky-soft/90 px-3 py-1 text-xs font-semibold text-brand-steel-dark">
                      <span className="h-1.5 w-1.5 rounded-full bg-brand-coral" aria-hidden="true" />
                      <span>Chào mừng đến với SVBVN</span>
                    </span>
                  </div>

                  <Link
                    href="/about"
                    className="motion-btn rounded-full bg-background/85 px-3 py-1 text-xs font-semibold text-brand-steel-dark hover:bg-background hover:text-brand-sky-dark"
                  >
                    Tìm hiểu về chúng tôi →
                  </Link>
                </div>

                <h1
                  style={{ "--m-delay": "190ms" } as React.CSSProperties}
                  className="motion-enter-up mt-3 text-2xl font-bold tracking-tight text-foreground [text-shadow:0_1px_10px_rgba(255,255,255,0.8)] dark:[text-shadow:0_1px_10px_rgba(0,0,0,0.85)] sm:text-3xl"
                >
                  {banner.title}
                </h1>

                <p
                  style={{ "--m-delay": "290ms" } as React.CSSProperties}
                  className="motion-enter-up mt-2 text-justify text-sm font-medium leading-relaxed text-foreground [text-shadow:0_1px_8px_rgba(255,255,255,0.85)] dark:[text-shadow:0_1px_8px_rgba(0,0,0,0.85)] sm:text-base"
                >
                  {banner.subtitle}
                </p>

                <form
                  onSubmit={handleSearchSubmit}
                  style={{ "--m-delay": "390ms" } as React.CSSProperties}
                  className="motion-enter-up mt-4 flex flex-col gap-3 sm:flex-row sm:items-center"
                >
                  <label htmlFor="hero-species-search" className="sr-only">
                    Tìm kiếm sinh vật biển
                  </label>
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-brand-steel"
                      aria-hidden="true"
                    />
                    <input
                      id="hero-species-search"
                      type="search"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onFocus={() => setIsSearchFocused(true)}
                      onBlur={() => setIsSearchFocused(false)}
                      placeholder={banner.searchPlaceholder}
                      className="h-11 w-full rounded-md border border-border-strong bg-background/95 pr-3.5 pl-10 text-sm text-foreground placeholder:text-foreground-muted transition-colors focus:border-brand-sky focus:bg-background focus:outline-none"
                    />
                  </div>

                  <Link
                    href={
                      query.trim()
                        ? `/species?q=${encodeURIComponent(query.trim())}`
                        : banner.ctaHref
                    }
                    className="motion-btn group/cta inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-brand-sky px-5 text-sm font-semibold text-white shadow-sm hover:bg-brand-sky-dark"
                  >
                    <span>{banner.ctaLabel}</span>
                    <ArrowRight
                      className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover/cta:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>
                </form>
              </div>
            </div>

            {/* Điều khiển slide + chú thích ảnh ở góc dưới phải */}
            {(slideCount > 1 || currentSlide?.photoCredit) && (
              <div
                style={{ "--m-delay": "420ms" } as React.CSSProperties}
                className="motion-enter-up pointer-events-auto flex flex-wrap items-center gap-2.5 lg:flex-col lg:items-end"
              >
                {currentSlide?.photoCredit && (
                  <button
                    type="button"
                    onClick={() => setIsLightboxOpen(true)}
                    title="Bấm để xem ảnh toàn màn hình"
                    className="motion-btn inline-flex cursor-zoom-in items-center gap-1.5 rounded-full border border-border/80 bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm hover:bg-background"
                  >
                    <Camera className="h-3.5 w-3.5 shrink-0 text-brand-steel" aria-hidden="true" />
                    <span>{currentSlide.photoCredit}</span>
                    <Maximize2 className="ml-0.5 h-3 w-3 shrink-0 text-brand-steel" aria-hidden="true" />
                  </button>
                )}

                {slideCount > 1 && (
                  <div className="inline-flex items-center gap-2 rounded-full border border-border/80 bg-background/80 px-3 py-1.5 shadow-sm">
                    <button
                      type="button"
                      onClick={handlePrevSlide}
                      aria-label="Ảnh trước"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground md:hidden"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <div
                      className="flex items-center gap-1.5"
                      role="tablist"
                      aria-label="Chọn ảnh banner"
                    >
                      {slides.map((slide, index) => {
                        const isActive = index === safeIndex;
                        return (
                          <button
                            key={slide.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-label={`Xem ảnh ${index + 1}: ${slide.imageAlt}`}
                            onClick={() => goToSlide(index)}
                            className={cn(
                              "h-2 rounded-full transition-all",
                              isActive
                                ? "w-6 bg-brand-sky"
                                : "w-2 bg-foreground/30 hover:bg-brand-steel"
                            )}
                          />
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={handleNextSlide}
                      aria-label="Ảnh tiếp theo"
                      className="inline-flex h-5 w-5 items-center justify-center rounded-full text-foreground-muted transition-colors hover:text-foreground md:hidden"
                    >
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>

                    <span className="ml-1 font-mono text-[11px] font-medium text-foreground-muted">
                      {safeIndex + 1}/{slideCount}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Lightbox xem ảnh banner toàn màn hình */}
      {isLightboxOpen && currentSlide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={currentSlide.imageAlt}
          onClick={() => setIsLightboxOpen(false)}
          className="motion-backdrop fixed inset-0 z-[100] flex flex-col justify-between bg-black/92 p-4 sm:p-6"
        >
          {/* Thanh trên cùng: số thứ tự + nút đóng */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-6xl items-center justify-between text-white"
          >
            <span className="font-mono text-xs font-medium text-white/80">
              {safeIndex + 1} / {slideCount}
            </span>

            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Đóng xem ảnh toàn màn hình"
              className="motion-btn inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Ảnh lớn ở giữa */}
          <div className="motion-lightbox-stage relative mx-auto my-4 flex w-full max-w-6xl flex-1 items-center justify-center">
            {slideCount > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrevSlide();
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
              {currentSlide.imageUrl ? (
                <Image
                  src={getOptimizedCloudinaryUrl(currentSlide.imageUrl, "full")}
                  alt={currentSlide.imageAlt}
                  fill
                  priority
                  className="object-contain"
                />
              ) : (
                <MediaPlaceholder
                  alt={currentSlide.imageAlt}
                  variant="banner"
                />
              )}
            </div>

            {slideCount > 1 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNextSlide();
                }}
                aria-label="Ảnh tiếp theo"
                className="motion-btn absolute right-0 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/50 text-white hover:bg-black/80 sm:right-2"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Chú thích ảnh ở dưới */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="mx-auto flex w-full max-w-6xl items-center justify-center text-center"
          >
            <p className="text-sm font-medium text-white/90">
              {currentSlide.photoCredit ?? currentSlide.imageAlt}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
