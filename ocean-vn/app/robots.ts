import type { MetadataRoute } from "next";

const BLOCKED_AI_SCRAPERS = [
  "GPTBot",
  "ChatGPT-User",
  "CCBot",
  "ClaudeBot",
  "anthropic-ai",
  "Bytespider",
  "Diffbot",
  "FacebookBot",
  "Google-Extended",
  "PerplexityBot",
  "Amazonbot",
  "meta-externalagent",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/admin/"],
      },
      ...BLOCKED_AI_SCRAPERS.map((userAgent) => ({
        userAgent,
        disallow: ["/"],
      })),
    ],
  };
}
