"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/src/lib/cn";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  distance?: "sm" | "md" | "lg";
  onReveal?: () => void;
}

const revealCallbacks = new WeakMap<Element, () => void>();
let sharedObserver: IntersectionObserver | null = null;

function getSharedObserver(): IntersectionObserver | null {
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
    return null;
  }
  if (!sharedObserver) {
    sharedObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const onHit = revealCallbacks.get(entry.target);
            if (onHit) {
              onHit();
              revealCallbacks.delete(entry.target);
            }
            sharedObserver?.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.12,
        rootMargin: "0px 0px -28px 0px",
      }
    );
  }
  return sharedObserver;
}

export default function ScrollReveal({
  children,
  className,
  delayMs = 0,
  distance = "md",
  onReveal,
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const onRevealRef = useRef(onReveal);
  const hasRevealedRef = useRef(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    onRevealRef.current = onReveal;
  }, [onReveal]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    function markVisible() {
      if (hasRevealedRef.current) return;
      hasRevealedRef.current = true;
      setIsVisible(true);
      onRevealRef.current?.();
    }

    const observer = getSharedObserver();
    if (
      !observer ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const rafId = window.requestAnimationFrame(markVisible);
      return () => window.cancelAnimationFrame(rafId);
    }

    revealCallbacks.set(node, markVisible);
    observer.observe(node);

    // Hiển thị nếu phần tử đã đi sâu vào khung nhìn (>= 52px tính từ đáy) hoặc đang ở cuối trang
    const checkInitialAndBottom = () => {
      const rect = node.getBoundingClientRect();
      const atDocumentBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40;
      if (
        rect.top < window.innerHeight - 52 ||
        (atDocumentBottom && rect.top < window.innerHeight)
      ) {
        markVisible();
        revealCallbacks.delete(node);
        observer.unobserve(node);
      }
    };

    const rafCheck = window.requestAnimationFrame(checkInitialAndBottom);

    return () => {
      window.cancelAnimationFrame(rafCheck);
      revealCallbacks.delete(node);
      observer.unobserve(node);
    };
  }, []);

  return (
    <div
      ref={ref}
      data-visible={isVisible ? "true" : "false"}
      data-distance={distance}
      style={
        delayMs > 0
          ? ({ "--m-delay": `${delayMs}ms` } as React.CSSProperties)
          : undefined
      }
      className={cn("svbvn-reveal", className)}
    >
      {children}
    </div>
  );
}
