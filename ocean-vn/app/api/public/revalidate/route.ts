import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isValidRevalidateTag } from "@/src/lib/publicCache";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

interface WorkersCacheContext {
  cache?: {
    purge?: (options: { tags?: string[]; paths?: string[] }) => Promise<void>;
  };
}

async function resolveUpstreamApiBase(): Promise<string | null> {
  const fromProcess = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (fromProcess) return fromProcess.replace(/\/+$/, "");

  try {
    const cf = await getCloudflareContext({ async: true });
    const envRecord = cf.env as unknown as Record<string, unknown>;
    const fromCf = envRecord?.NEXT_PUBLIC_API_BASE_URL;
    if (typeof fromCf === "string" && fromCf.trim()) {
      return fromCf.trim().replace(/\/+$/, "");
    }
  } catch {
    // Ignore outside Cloudflare runtime
  }

  return null;
}

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return NextResponse.json(
      { message: "Unauthorized" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const apiBase = await resolveUpstreamApiBase();
  if (!apiBase) {
    return NextResponse.json(
      { message: "Missing NEXT_PUBLIC_API_BASE_URL configuration" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  // Xác thực token trực tiếp với ocean-server trước khi cho phép xóa edge cache
  let authValid = false;
  try {
    const meRes = await fetch(`${apiBase}/auth/me`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: authHeader,
      },
    });
    if (meRes.ok) {
      const meJson = (await meRes.json().catch(() => null)) as {
        user?: { role?: string };
      } | null;
      const role = meJson?.user?.role;
      authValid = role === "superadmin" || role === "operator";
    }
  } catch {
    return NextResponse.json(
      { message: "Upstream authentication check failed" },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }

  if (!authValid) {
    return NextResponse.json(
      { message: "Forbidden" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const body = (await request.json().catch(() => null)) as {
    tags?: unknown;
  } | null;
  const rawTags = Array.isArray(body?.tags) ? body.tags : [];
  const tags = Array.from(
    new Set(
      rawTags
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(isValidRevalidateTag)
    )
  ).slice(0, 50);

  if (tags.length === 0) {
    return NextResponse.json(
      { message: "No valid cache tags provided" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 });
    } catch {
      // Ignore if running outside full Next cache context
    }
  }

  let edgeCachePurged = false;
  try {
    const cf = await getCloudflareContext({ async: true });
    const ctx = cf.ctx as unknown as WorkersCacheContext | undefined;
    if (ctx?.cache?.purge) {
      await ctx.cache.purge({ tags });
      edgeCachePurged = true;
    }
  } catch {
    // Ignore outside Cloudflare Worker runtime (e.g., local next dev)
  }

  return NextResponse.json(
    {
      purged: true,
      edgeCachePurged,
      tags,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
