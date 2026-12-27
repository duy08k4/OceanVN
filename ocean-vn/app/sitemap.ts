import type { MetadataRoute } from "next";
import { getConfiguredSiteUrl } from "@/src/lib/siteUrl";
import { fetchPublicPosts } from "@/src/screens/Activities/service";
import { fetchPublicSpeciesList } from "@/src/screens/Species/service";

export const dynamic = "force-dynamic";

const SPECIES_PAGE_LIMIT = 200;
const SPECIES_MAX_PAGES = 20;
const POSTS_PAGE_LIMIT = 100;
const POSTS_MAX_PAGES = 10;

async function collectSpeciesEntries(
  siteUrl: string
): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const seenIds = new Set<string>();

  for (let page = 1; page <= SPECIES_MAX_PAGES; page += 1) {
    const res = await fetchPublicSpeciesList(
      { page, limit: SPECIES_PAGE_LIMIT },
      { next: { revalidate: 3600, tags: ["species"] } }
    );

    for (const item of res.items) {
      if (!item.id || seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      entries.push({
        url: `${siteUrl}/species/${encodeURIComponent(item.id)}`,
        changeFrequency: "weekly",
        priority: 0.8,
      });
    }

    if (page >= res.total_pages || res.items.length === 0) {
      break;
    }
  }

  return entries;
}

async function collectPostEntries(
  siteUrl: string
): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const seenIds = new Set<string>();

  for (let page = 1; page <= POSTS_MAX_PAGES; page += 1) {
    const res = await fetchPublicPosts(
      { page, limit: POSTS_PAGE_LIMIT, sort: "desc" },
      { next: { revalidate: 3600, tags: ["posts"] } }
    );

    for (const post of res.items) {
      if (!post.id || post.is_external || seenIds.has(post.id)) continue;
      seenIds.add(post.id);
      const lastModRaw = post.updated_at || post.published_at;
      const lastModified = lastModRaw ? new Date(lastModRaw) : undefined;
      entries.push({
        url: `${siteUrl}/activities/${encodeURIComponent(post.id)}`,
        lastModified:
          lastModified && !Number.isNaN(lastModified.getTime())
            ? lastModified
            : undefined,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }

    if (page >= res.total_pages || res.items.length === 0) {
      break;
    }
  }

  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getConfiguredSiteUrl();
  if (!siteUrl) {
    return [];
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "weekly", priority: 1.0 },
    { url: `${siteUrl}/species`, changeFrequency: "daily", priority: 0.9 },
    { url: `${siteUrl}/species/map`, changeFrequency: "weekly", priority: 0.85 },
    { url: `${siteUrl}/activities`, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/document`, changeFrequency: "weekly", priority: 0.75 },
    { url: `${siteUrl}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/contribution`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/contact`, changeFrequency: "monthly", priority: 0.5 },
  ];

  const [speciesEntries, postEntries] = await Promise.all([
    collectSpeciesEntries(siteUrl).catch(() => []),
    collectPostEntries(siteUrl).catch(() => []),
  ]);

  return [...staticRoutes, ...speciesEntries, ...postEntries];
}
