import { formatDateVi, getExternalDomain } from "@/src/lib/format";
import { getPostTypeMeta, getPrimaryAsset } from "@/src/screens/Activities/postHelpers";
import { fetchPublicPosts } from "@/src/screens/Activities/service";
import { fetchPublicDocuments } from "@/src/screens/Document/service";
import { fetchPublicSpeciesList } from "@/src/screens/Species/service";
import { fetchSpeciesForMap } from "@/src/screens/SpeciesMap/service";
import type { EditorialItem, Post } from "@/src/types";

export interface HomeSummaryStatsData {
  speciesTotal: number;
  coordinatesTotal: number;
  documentsTotal: number;
  postsTotal: number;
}

export const HOME_PUBLIC_QUERY_KEYS = {
  stats: ["public", "home", "stats"] as const,
  editorialPosts: ["public", "home", "editorial-posts"] as const,
};

export async function fetchHomeSummaryStats(): Promise<HomeSummaryStatsData> {
  const [speciesRes, mappedSpecies, documentsRes, postsRes] = await Promise.all([
    fetchPublicSpeciesList({ page: 1, limit: 1 }),
    fetchSpeciesForMap(),
    fetchPublicDocuments({ page: 1, limit: 1 }),
    fetchPublicPosts({ page: 1, limit: 1 }),
  ]);

  const coordinatesTotal = mappedSpecies.reduce(
    (sum, item) => sum + item.coordinates.length,
    0
  );

  return {
    speciesTotal: speciesRes.total,
    coordinatesTotal,
    documentsTotal: documentsRes.total,
    postsTotal: postsRes.total,
  };
}

export async function fetchHomeEditorialPosts(): Promise<Post[]> {
  const res = await fetchPublicPosts({ page: 1, limit: 8, sort: "desc" });
  return res.items;
}

export function mapPostToEditorialItem(
  post: Post,
  kind: "news" | "article"
): EditorialItem {
  const cover = getPrimaryAsset(post);
  const typeMeta = getPostTypeMeta(post.post_type);
  const rawSummary = post.description?.trim() || post.content?.trim() || "";
  const summary =
    rawSummary.length > 220
      ? `${rawSummary.slice(0, 217).trimEnd()}...`
      : rawSummary;

  return {
    id: post.id,
    kind,
    title: post.title,
    summary,
    category: typeMeta.label,
    publishedAt: formatDateVi(post.published_at ?? post.created_at),
    imageUrl: cover?.url,
    imageAlt: cover?.description ?? post.title,
    href: `/activities/${post.id}`,
    metaLabel: post.is_external
      ? (getExternalDomain(post.source_url) ?? post.source_author ?? undefined)
      : undefined,
  };
}
