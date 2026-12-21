export type PublicCacheGroupTag = "species" | "posts" | "documents" | "org";

export interface PublicProxyRouteConfig {
  upstreamPath: string;
  tags: string[];
  sMaxAge: number;
  swr: number;
}

const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_TAG_PATTERN =
  /^(?:species|posts|documents|org)(?::[a-zA-Z0-9_-]{1,128})?$/;

const EXACT_ROUTE_MAP: Record<string, PublicProxyRouteConfig> = {
  species: {
    upstreamPath: "/species",
    tags: ["species"],
    sMaxAge: 180,
    swr: 600,
  },
  "species/summary": {
    upstreamPath: "/species/summary",
    tags: ["species"],
    sMaxAge: 300,
    swr: 900,
  },
  "species/map": {
    upstreamPath: "/species/map",
    tags: ["species"],
    sMaxAge: 600,
    swr: 1800,
  },
  "species/groups": {
    upstreamPath: "/species/groups",
    tags: ["species"],
    sMaxAge: 600,
    swr: 1800,
  },
  "species/threatened-levels": {
    upstreamPath: "/species/threatened-levels",
    tags: ["species"],
    sMaxAge: 900,
    swr: 3600,
  },
  posts: {
    upstreamPath: "/posts",
    tags: ["posts"],
    sMaxAge: 180,
    swr: 600,
  },
  documents: {
    upstreamPath: "/documents",
    tags: ["documents"],
    sMaxAge: 180,
    swr: 600,
  },
  "documents/localities": {
    upstreamPath: "/documents/localities",
    tags: ["documents"],
    sMaxAge: 600,
    swr: 1800,
  },
  org: {
    upstreamPath: "/org",
    tags: ["org"],
    sMaxAge: 900,
    swr: 3600,
  },
  "org/members": {
    upstreamPath: "/org/members",
    tags: ["org"],
    sMaxAge: 900,
    swr: 3600,
  },
  "org/contributors": {
    upstreamPath: "/org/contributors",
    tags: ["org"],
    sMaxAge: 900,
    swr: 3600,
  },
  "org/partners": {
    upstreamPath: "/org/partners",
    tags: ["org"],
    sMaxAge: 900,
    swr: 3600,
  },
  "org/contributions": {
    upstreamPath: "/org/contributions",
    tags: ["org"],
    sMaxAge: 300,
    swr: 1200,
  },
};

export function matchPublicProxyRoute(
  segments: string[]
): PublicProxyRouteConfig | null {
  if (!segments.length) return null;
  const normalizedSegments = segments.map((s) => s.trim()).filter(Boolean);
  if (normalizedSegments.length !== segments.length) return null;

  const joined = normalizedSegments.join("/");
  if (EXACT_ROUTE_MAP[joined]) {
    return EXACT_ROUTE_MAP[joined];
  }

  if (normalizedSegments.length === 2) {
    const [resource, id] = normalizedSegments;
    if (
      (resource === "species" ||
        resource === "posts" ||
        resource === "documents") &&
      SAFE_ID_PATTERN.test(id)
    ) {
      return {
        upstreamPath: `/${resource}/${encodeURIComponent(id)}`,
        tags: [resource, `${resource}:${id}`],
        sMaxAge: 300,
        swr: 900,
      };
    }
  }

  return null;
}

export function getPublicProxyPath(path: string): string | null {
  if (/^https?:\/\//i.test(path)) return null;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const queryIdx = normalized.indexOf("?");
  const pathname = queryIdx >= 0 ? normalized.slice(0, queryIdx) : normalized;
  const search = queryIdx >= 0 ? normalized.slice(queryIdx) : "";
  const segments = pathname.replace(/^\/+|\/+$/g, "").split("/").filter(Boolean);

  if (!matchPublicProxyRoute(segments)) {
    return null;
  }

  return `/api/public/${segments.join("/")}${search}`;
}

export function isValidRevalidateTag(tag: string): boolean {
  return VALID_TAG_PATTERN.test(tag.trim());
}
