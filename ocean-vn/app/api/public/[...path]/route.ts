import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { matchPublicProxyRoute } from "@/src/lib/publicCache";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

async function resolveUpstreamApiBase(): Promise<string | null> {
  const fromProcess = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (fromProcess) return fromProcess.replace(/\/+$/, "");

  try {
    const ctx = await getCloudflareContext({ async: true });
    const envRecord = ctx.env as unknown as Record<string, unknown>;
    const fromCf = envRecord?.NEXT_PUBLIC_API_BASE_URL;
    if (typeof fromCf === "string" && fromCf.trim()) {
      return fromCf.trim().replace(/\/+$/, "");
    }
  } catch {
    // Ignore outside Cloudflare runtime (e.g., local next dev)
  }

  return null;
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const matched = matchPublicProxyRoute(path ?? []);
  if (!matched) {
    return NextResponse.json(
      { message: "Public cache route not found" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }

  const apiBase = await resolveUpstreamApiBase();
  if (!apiBase) {
    return NextResponse.json(
      { message: "Missing NEXT_PUBLIC_API_BASE_URL configuration" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  const upstreamUrl = `${apiBase}${matched.upstreamPath}${request.nextUrl.search}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      signal: request.signal,
    });

    const bodyText = await upstream.text();
    const contentType =
      upstream.headers.get("content-type") ?? "application/json; charset=utf-8";

    if (!upstream.ok) {
      return new NextResponse(bodyText, {
        status: upstream.status,
        headers: {
          "Content-Type": contentType,
          ...NO_STORE_HEADERS,
        },
      });
    }

    return new NextResponse(bodyText, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": `public, max-age=0, s-maxage=${matched.sMaxAge}, stale-while-revalidate=${matched.swr}`,
        "Cache-Tag": matched.tags.join(","),
      },
    });
  } catch {
    return NextResponse.json(
      { message: "Không thể kết nối tới máy chủ dữ liệu." },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }
}
