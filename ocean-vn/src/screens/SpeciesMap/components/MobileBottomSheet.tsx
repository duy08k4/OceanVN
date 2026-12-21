"use client";

import React, { memo, useEffect, useRef, useSyncExternalStore } from "react";
import ScrollToTopButton from "@/src/components/ScrollToTopButton";
import { cn } from "@/src/lib/cn";

export type BottomSheetSnap = "peek" | "low" | "half" | "high" | "full";

interface MobileBottomSheetProps {
  snap: BottomSheetSnap;
  onSnapChange: (nextSnap: BottomSheetSnap) => void;
  allowedSnaps?: BottomSheetSnap[];
  onDismiss?: () => void;
  isHidden?: boolean;
  peekHeightPx?: number;
  header: React.ReactNode;
  children: React.ReactNode;
  ariaLabel: string;
  zIndexClassName?: string;
}

const SHEET_HEIGHT_RATIO = 0.86;
const SNAP_HEIGHT_RATIOS: Record<Exclude<BottomSheetSnap, "peek">, number> = {
  low: 0.3,
  half: 0.48,
  high: 0.67,
  full: SHEET_HEIGHT_RATIO,
};
const DRAG_THRESHOLD_PX = 5;
const SERVER_FALLBACK_VIEWPORT_HEIGHT = 760;

function subscribeViewportResize(callback: () => void): () => void {
  window.addEventListener("resize", callback);
  return () => window.removeEventListener("resize", callback);
}

function getViewportHeightSnapshot(): number {
  return window.innerHeight;
}

function getServerViewportHeightSnapshot(): number {
  return SERVER_FALLBACK_VIEWPORT_HEIGHT;
}

const MemoizedSheetBody = memo(function MemoizedSheetBody({
  scrollRef,
  children,
  bottomInsetPx,
}: {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  children: React.ReactNode;
  bottomInsetPx: number;
}) {
  return (
    <div
      ref={scrollRef}
      data-sheet-body="true"
      style={{ paddingBottom: `${bottomInsetPx}px` }}
      className="min-h-0 flex-1 overflow-y-auto border-t border-border [[data-dragging='true']_&]:pointer-events-none [[data-dragging='true']_&]:overflow-hidden"
    >
      {children}
    </div>
  );
});

function getSnapOffset(
  snap: BottomSheetSnap,
  viewportHeight: number,
  peekHeightPx: number
): number {
  const sheetHeight = Math.round(viewportHeight * SHEET_HEIGHT_RATIO);
  if (snap === "full") return 0;
  if (snap === "peek") {
    return Math.max(0, sheetHeight - peekHeightPx);
  }
  const targetHeight = Math.round(viewportHeight * SNAP_HEIGHT_RATIOS[snap]);
  return Math.max(0, sheetHeight - targetHeight);
}

export default function MobileBottomSheet({
  snap,
  onSnapChange,
  allowedSnaps = ["peek", "low", "half", "high", "full"],
  onDismiss,
  isHidden = false,
  peekHeightPx = 112,
  header,
  children,
  ariaLabel,
  zIndexClassName = "z-20",
}: MobileBottomSheetProps) {
  const sheetRef = useRef<HTMLElement | null>(null);
  const bodyScrollRef = useRef<HTMLDivElement | null>(null);
  const rafIdRef = useRef<number | null>(null);

  const viewportHeight = useSyncExternalStore(
    subscribeViewportResize,
    getViewportHeightSnapshot,
    getServerViewportHeightSnapshot
  );

  const dragStateRef = useRef<{
    active: boolean;
    hasMoved: boolean;
    pointerId: number;
    startClientY: number;
    startTime: number;
    startOffsetY: number;
    currentOffsetY: number;
  }>({
    active: false,
    hasMoved: false,
    pointerId: -1,
    startClientY: 0,
    startTime: 0,
    startOffsetY: 0,
    currentOffsetY: 0,
  });

  const sheetHeightPx = Math.round(viewportHeight * SHEET_HEIGHT_RATIO);
  const currentOffsetY = getSnapOffset(snap, viewportHeight, peekHeightPx);
  const sortedSnaps = [...allowedSnaps].sort(
    (a, b) =>
      getSnapOffset(a, viewportHeight, peekHeightPx) -
      getSnapOffset(b, viewportHeight, peekHeightPx)
  );
  const lowestSnap = sortedSnaps[sortedSnaps.length - 1];
  const maxAllowedOffset = getSnapOffset(
    lowestSnap,
    viewportHeight,
    peekHeightPx
  );

  useEffect(() => {
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  function applyDirectTransform(offsetY: number) {
    const el = sheetRef.current;
    if (!el) return;
    if (rafIdRef.current !== null) {
      window.cancelAnimationFrame(rafIdRef.current);
    }
    rafIdRef.current = window.requestAnimationFrame(() => {
      el.style.transform = `translate3d(0, ${offsetY}px, 0)`;
    });
  }

  function handleHandlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement;
    if (target.closest("button, input, select, a")) {
      return;
    }

    const el = sheetRef.current;
    if (!el) return;

    dragStateRef.current = {
      active: true,
      hasMoved: false,
      pointerId: e.pointerId,
      startClientY: e.clientY,
      startTime: performance.now(),
      startOffsetY: currentOffsetY,
      currentOffsetY,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handleHandlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const deltaY = e.clientY - state.startClientY;
    if (!state.hasMoved && Math.abs(deltaY) < DRAG_THRESHOLD_PX) {
      return;
    }

    const el = sheetRef.current;
    if (!el) return;

    if (!state.hasMoved) {
      state.hasMoved = true;
      el.style.transition = "none";
      el.dataset.dragging = "true";
    }

    const maxBound = onDismiss ? sheetHeightPx : maxAllowedOffset;
    const clampedY = Math.min(
      Math.max(0, state.startOffsetY + deltaY),
      maxBound
    );
    state.currentOffsetY = clampedY;
    applyDirectTransform(clampedY);
  }

  function finishDrag(e: React.PointerEvent<HTMLDivElement>) {
    const state = dragStateRef.current;
    if (!state.active || state.pointerId !== e.pointerId) return;
    state.active = false;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    const el = sheetRef.current;
    if (!el) return;

    delete el.dataset.dragging;
    el.style.transition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";

    if (!state.hasMoved) {
      return;
    }

    const elapsedMs = Math.max(1, performance.now() - state.startTime);
    const deltaY = state.currentOffsetY - state.startOffsetY;
    const velocity = deltaY / elapsedMs;

    if (
      onDismiss &&
      (state.currentOffsetY > maxAllowedOffset + 48 ||
        (velocity > 0.45 && state.currentOffsetY > maxAllowedOffset))
    ) {
      el.style.transform = `translate3d(0, ${sheetHeightPx}px, 0)`;
      onDismiss();
      return;
    }

    // Luôn tìm nấc gần nhất với vị trí vừa kéo tới; nếu vuốt nhanh thì dịch thêm 1 nấc theo hướng vuốt
    let nearestSnap = sortedSnaps[0];
    let bestDist = Infinity;
    for (const candidate of sortedSnaps) {
      const dist = Math.abs(
        getSnapOffset(candidate, viewportHeight, peekHeightPx) -
          state.currentOffsetY
      );
      if (dist < bestDist) {
        bestDist = dist;
        nearestSnap = candidate;
      }
    }

    let nextSnap = nearestSnap;
    if (Math.abs(velocity) > 0.45 && nearestSnap === snap) {
      const currentIdx = sortedSnaps.indexOf(snap);
      if (velocity < 0) {
        nextSnap = sortedSnaps[Math.max(0, currentIdx - 1)];
      } else {
        nextSnap =
          sortedSnaps[Math.min(sortedSnaps.length - 1, currentIdx + 1)];
      }
    }

    const targetOffset = getSnapOffset(nextSnap, viewportHeight, peekHeightPx);
    el.style.transform = `translate3d(0, ${targetOffset}px, 0)`;

    if (nextSnap !== snap) {
      onSnapChange(nextSnap);
    }
  }

  const activeTransform = isHidden
    ? `translate3d(0, ${sheetHeightPx}px, 0)`
    : `translate3d(0, ${currentOffsetY}px, 0)`;

  return (
    <aside
      ref={sheetRef}
      aria-label={ariaLabel}
      aria-hidden={isHidden}
      style={{
        height: `${sheetHeightPx}px`,
        transform: activeTransform,
        transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        willChange: "transform",
      }}
      className={cn(
        "fixed inset-x-0 bottom-0 flex flex-col overflow-hidden rounded-t-2xl border-t border-border bg-background shadow-[0_-8px_30px_rgba(0,0,0,0.22)] sm:hidden",
        isHidden ? "pointer-events-none invisible" : "pointer-events-auto",
        zIndexClassName
      )}
    >
      <div
        onPointerDown={handleHandlePointerDown}
        onPointerMove={handleHandlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        className="touch-none select-none"
      >
        <div className="flex justify-center pt-2 pb-1">
          <span
            aria-hidden="true"
            className="h-1 w-10 rounded-full bg-border-strong"
          />
        </div>
        {header}
      </div>

      <MemoizedSheetBody
        scrollRef={bodyScrollRef}
        bottomInsetPx={currentOffsetY + 12}
      >
        {children}
      </MemoizedSheetBody>

      {snap !== "peek" && (
        <ScrollToTopButton
          scrollContainerRef={bodyScrollRef}
          threshold={160}
          style={{ bottom: `${currentOffsetY + 14}px` }}
          className="absolute right-3 z-10 transition-opacity [[data-dragging='true']_&]:pointer-events-none [[data-dragging='true']_&]:opacity-0"
        />
      )}
    </aside>
  );
}
