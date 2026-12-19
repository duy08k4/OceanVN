"use client";

import { useMemo, useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

function getClientSearch(): string {
  return typeof window === "undefined" ? "" : window.location.search;
}

function getServerSearch(): string {
  return "";
}

/**
 * Đọc `window.location.search` an toàn cho SSR/static prerender mà không cần `useSearchParams`
 * hay đồng bộ state thủ công trong `useEffect`.
 */
export function useClientSearchParams(): URLSearchParams {
  const search = useSyncExternalStore(
    noopSubscribe,
    getClientSearch,
    getServerSearch
  );
  return useMemo(() => new URLSearchParams(search), [search]);
}
