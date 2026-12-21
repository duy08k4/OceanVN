"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { cn } from "@/src/lib/cn";

interface ScrollToTopButtonProps {
  /** Nếu truyền ref, nút sẽ theo dõi và cuộn vùng container này; mặc định theo dõi toàn trang (window). */
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  /** Ngưỡng cuộn (px) trước khi hiện nút. */
  threshold?: number;
  className?: string;
  style?: React.CSSProperties;
}

const RING_CIRCUMFERENCE = 125.66; // 2 * Math.PI * 20

export default function ScrollToTopButton({
  scrollContainerRef,
  threshold = 360,
  className,
  style,
}: ScrollToTopButtonProps) {
  const [scrollProgress, setScrollProgress] = useState<number | null>(null);

  useEffect(() => {
    const container = scrollContainerRef?.current ?? null;

    function handleScroll() {
      const scrollTop = container ? container.scrollTop : window.scrollY;
      if (scrollTop <= threshold) {
        setScrollProgress(null);
        return;
      }

      const maxScroll = container
        ? container.scrollHeight - container.clientHeight
        : document.documentElement.scrollHeight - window.innerHeight;

      const ratio =
        maxScroll > 0 ? Math.min(1, Math.max(0, scrollTop / maxScroll)) : 1;
      setScrollProgress(Math.round(ratio * 100));
    }

    handleScroll();

    const target: EventTarget = container ?? window;
    target.addEventListener("scroll", handleScroll, { passive: true });
    return () => target.removeEventListener("scroll", handleScroll);
  }, [scrollContainerRef, threshold]);

  if (scrollProgress === null) {
    return null;
  }

  function handleClick() {
    const container = scrollContainerRef?.current ?? null;
    if (container) {
      container.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      style={style}
      aria-label="Quay lại đầu danh sách"
      title="Quay lại đầu danh sách"
      className={cn(
        "motion-enter-up group inline-flex h-11 w-11 items-center justify-center rounded-full bg-background shadow-[0_8px_24px_rgba(0,0,0,0.22)] transition-transform hover:-translate-y-0.5 active:scale-95",
        className
      )}
    >
      <span
        aria-hidden="true"
        className="absolute inset-[3px] rounded-full bg-brand-steel-dark transition-colors group-hover:bg-brand-sky-dark"
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 44 44"
        className="pointer-events-none absolute inset-0 h-full w-full -rotate-90"
      >
        <circle
          cx="22"
          cy="22"
          r="20"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="2"
        />
        <circle
          cx="22"
          cy="22"
          r="20"
          fill="none"
          stroke="var(--brand-sky)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={RING_CIRCUMFERENCE * (1 - scrollProgress / 100)}
        />
      </svg>
      <ArrowUp
        className="relative z-10 h-4 w-4 text-white"
        aria-hidden="true"
      />
    </button>
  );
}
