import type { MetadataRoute } from "next";
import { getConfiguredSiteUrl } from "@/src/lib/siteUrl";

export const dynamic = "force-dynamic";

// Bot tìm kiếm & trích dẫn AI: cho phép truy cập trang công khai để hỗ trợ SEO/GEO.
const ALLOWED_SEARCH_AND_AI_CITERS = [
  "Googlebot",
  "Bingbot",
  "Applebot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "Claude-User",
];

// Bot thu thập dữ liệu thuần phục vụ huấn luyện AI / cào hàng loạt không dẫn nguồn.
const BLOCKED_AI_TRAINING_CRAWLERS = [
  "GPTBot",
  "CCBot",
  "ClaudeBot",
  "anthropic-ai",
  "Bytespider",
  "Diffbot",
  "FacebookBot",
  "Google-Extended",
  "Amazonbot",
  "meta-externalagent",
];

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getConfiguredSiteUrl();

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/", "/api/"],
      },
      ...ALLOWED_SEARCH_AND_AI_CITERS.map((userAgent) => ({
        userAgent,
        allow: "/",
        disallow: ["/admin", "/admin/", "/api/"],
      })),
      ...BLOCKED_AI_TRAINING_CRAWLERS.map((userAgent) => ({
        userAgent,
        disallow: ["/"],
      })),
    ],
    ...(siteUrl ? { sitemap: `${siteUrl}/sitemap.xml` } : {}),
  };
}
