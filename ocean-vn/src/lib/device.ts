"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

const MOBILE_VIEWPORT_QUERY = "(max-width: 767px)";
const MOBILE_PHONE_UA_REGEX =
  /Android.*Mobile|iPhone|iPod|BlackBerry|IEMobile|Opera Mini|Mobile Safari/i;

export const ADMIN_DESKTOP_PAGE_SIZE = 10;
export const ADMIN_MOBILE_PAGE_SIZE = 5;

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mql = window.matchMedia(MOBILE_VIEWPORT_QUERY);
  if (typeof mql.addEventListener === "function") {
    mql.addEventListener("change", callback);
    return () => mql.removeEventListener("change", callback);
  }
  mql.addListener(callback);
  return () => mql.removeListener(callback);
}

function getClientSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  const narrowViewport = window.matchMedia(MOBILE_VIEWPORT_QUERY).matches;
  const isPhoneUserAgent = MOBILE_PHONE_UA_REGEX.test(
    window.navigator.userAgent
  );
  return narrowViewport || isPhoneUserAgent;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Xác định thiết bị điện thoại (theo User-Agent điện thoại hoặc màn hình < 768px).
 * Trả về `false` lúc SSR để tránh lệch hydration.
 */
export function useIsMobileDevice(): boolean {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

/**
 * Trả về kích thước phân trang gọn hơn trên điện thoại (`5` dòng) và giữ nguyên
 * mặc định (`10` dòng) trên máy tính, tự đưa về trang `1` khi đổi breakpoint.
 */
export function useResponsiveAdminPagination(
  desktopSize = ADMIN_DESKTOP_PAGE_SIZE,
  mobileSize = ADMIN_MOBILE_PAGE_SIZE
) {
  const isMobileDevice = useIsMobileDevice();
  const pageSize = isMobileDevice ? mobileSize : desktopSize;
  const [pagination, setPagination] = useState({ page: 1, pageSize });

  const page = pagination.pageSize === pageSize ? pagination.page : 1;
  const setPage = useCallback(
    (next: number | ((prev: number) => number)) => {
      setPagination((prev) => {
        const current = prev.pageSize === pageSize ? prev.page : 1;
        const resolved = typeof next === "function" ? next(current) : next;
        return { page: Math.max(1, resolved), pageSize };
      });
    },
    [pageSize]
  );

  return { page, pageSize, setPage };
}
