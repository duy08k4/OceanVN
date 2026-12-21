import { getPublicProxyPath } from "./publicCache";

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export interface NextFetchCacheConfig {
  revalidate?: number | false;
  tags?: string[];
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  cache?: RequestCache;
  credentials?: RequestCredentials;
  next?: NextFetchCacheConfig;
  /** Mặc định true: tự gắn Bearer token và thử refresh cookie khi nhận 401 */
  auth?: boolean;
}

export function buildQueryString(
  params: Record<string, string | number | boolean | undefined | null>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const str = String(value).trim();
    if (!str) continue;
    search.set(key, str);
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

let inMemoryAccessToken: string | null = null;
let inflightRefreshPromise: Promise<string | null> | null = null;

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setAccessToken(token: string | null): void {
  inMemoryAccessToken = token?.trim() || null;
}

export function clearAccessToken(): void {
  inMemoryAccessToken = null;
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "");
  if (!raw) {
    throw new ApiError(
      0,
      "Chưa cấu hình biến môi trường NEXT_PUBLIC_API_BASE_URL cho ocean-vn."
    );
  }
  return raw;
}

function resolveUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${getApiBaseUrl()}${normalizedPath}`;
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return null;
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (
    payload &&
    typeof payload === "object" &&
    "message" in payload &&
    typeof (payload as { message?: unknown }).message === "string"
  ) {
    return (payload as { message: string }).message;
  }
  if (status === 401) {
    return "Phiên đăng nhập chưa có hoặc đã hết hạn. Vui lòng đăng nhập lại.";
  }
  if (status === 403) {
    return "Tài khoản không có đủ quyền thực hiện thao tác này.";
  }
  return "Đã xảy ra lỗi không mong muốn. Vui lòng thử lại sau.";
}

/**
 * Gọi `/auth/admin/refresh` theo cơ chế single-flight để gom nhiều lỗi 401 cùng lúc
 * thành một lần xoay vòng refresh cookie duy nhất.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (inflightRefreshPromise) {
    return inflightRefreshPromise;
  }

  inflightRefreshPromise = (async () => {
    try {
      const response = await fetch(resolveUrl("/auth/admin/refresh"), {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
        },
      });
      if (!response.ok) {
        clearAccessToken();
        return null;
      }
      const payload = (await parseJsonSafe(response)) as {
        access_token?: unknown;
      } | null;
      const nextToken =
        typeof payload?.access_token === "string" ? payload.access_token : null;
      setAccessToken(nextToken);
      return nextToken;
    } catch {
      return null;
    } finally {
      inflightRefreshPromise = null;
    }
  })();

  return inflightRefreshPromise;
}

async function executeFetch(
  path: string,
  options: ApiRequestOptions,
  token: string | null
): Promise<Response> {
  const headers = new Headers({
    Accept: "application/json",
    ...options.headers,
  });

  if (options.auth !== false && token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let bodyPayload: BodyInit | undefined;
  if (options.body !== undefined) {
    if (options.body instanceof FormData || typeof options.body === "string") {
      bodyPayload = options.body;
    } else {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      bodyPayload = JSON.stringify(options.body);
    }
  }

  const method = options.method ?? "GET";
  const shouldUsePublicProxy =
    typeof window !== "undefined" &&
    options.auth === false &&
    method === "GET";
  const targetUrl =
    (shouldUsePublicProxy ? getPublicProxyPath(path) : null) ??
    resolveUrl(path);

  return fetch(targetUrl, {
    method,
    headers,
    body: bodyPayload,
    credentials:
      options.credentials ?? (options.auth !== false ? "include" : undefined),
    cache: options.cache,
    ...(options.next ? { next: options.next } : {}),
    signal: options.signal,
  });
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const useAuth = options.auth !== false;
  let response = await executeFetch(
    path,
    options,
    useAuth ? getAccessToken() : null
  );

  if (response.status === 401 && useAuth) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) {
      response = await executeFetch(path, options, refreshedToken);
    }
  }

  const payload = await parseJsonSafe(response);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      extractErrorMessage(payload, response.status),
      payload
    );
  }

  return payload as T;
}

export function apiGet<T>(
  path: string,
  options: Omit<ApiRequestOptions, "method" | "body"> = {}
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "GET" });
}

export function apiPost<T>(
  path: string,
  body?: unknown,
  options: Omit<ApiRequestOptions, "method" | "body"> = {}
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "POST", body });
}

export function apiPut<T>(
  path: string,
  body?: unknown,
  options: Omit<ApiRequestOptions, "method" | "body"> = {}
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "PUT", body });
}

export function apiPatch<T>(
  path: string,
  body?: unknown,
  options: Omit<ApiRequestOptions, "method" | "body"> = {}
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "PATCH", body });
}

export function apiDelete<T>(
  path: string,
  body?: unknown,
  options: Omit<ApiRequestOptions, "method" | "body"> = {}
): Promise<T> {
  return apiRequest<T>(path, { ...options, method: "DELETE", body });
}

export async function purgePublicCache(tags: string[]): Promise<void> {
  if (typeof window === "undefined" || tags.length === 0) return;
  const token = getAccessToken() ?? (await refreshAccessToken());
  if (!token) return;

  try {
    await fetch("/api/public/revalidate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(2000),
    });
  } catch {
    // Best-effort edge/KV cache invalidation; DB mutation has already succeeded
  }
}
