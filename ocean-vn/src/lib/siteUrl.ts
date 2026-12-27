function normalizeSiteUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    const normalizedPath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.origin}${normalizedPath}`;
  } catch {
    return null;
  }
}

/**
 * Returns the configured public frontend base URL from `NEXT_PUBLIC_SITE_URL`
 * without a trailing slash, or `null` when unset or invalid.
 */
export function getConfiguredSiteUrl(): string | null {
  return normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);
}

/**
 * Returns a `URL` instance suitable for Next.js `metadataBase`, or `undefined`
 * when `NEXT_PUBLIC_SITE_URL` is not configured.
 */
export function getMetadataBase(): URL | undefined {
  const siteUrl = getConfiguredSiteUrl();
  return siteUrl ? new URL(siteUrl) : undefined;
}

/**
 * Resolves a route path to an absolute URL when `NEXT_PUBLIC_SITE_URL` is set,
 * otherwise preserves the normalized relative path.
 */
export function toAbsoluteUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const siteUrl = getConfiguredSiteUrl();
  return siteUrl ? `${siteUrl}${normalizedPath}` : normalizedPath;
}

/**
 * Resolves an image URL (keeping absolute `http(s)://` URLs unchanged).
 */
export function toAbsoluteImageUrl(
  url: string | null | undefined
): string | undefined {
  const trimmed = url?.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return toAbsoluteUrl(trimmed);
}
