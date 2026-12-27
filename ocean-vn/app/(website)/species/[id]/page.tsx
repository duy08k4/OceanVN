import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import { ApiError } from "@/src/lib/apiClient";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";
import SpeciesDetailPage from "@/src/screens/Species/SpeciesDetailPage";
import {
  fetchPublicSpeciesDetail,
  fetchPublicSpeciesList,
  fetchPublicThreatenedLevels,
} from "@/src/screens/Species/service";
import {
  getPrimaryThumbnail,
  getScientificName,
  getThreatenedLevel,
} from "@/src/screens/Species/speciesHelpers";

// Bắt buộc render SSR trên server mỗi request để tối ưu SEO & GEO khi kết nối DB thật
export const dynamic = "force-dynamic";

interface SpeciesDetailRouteProps {
  params: Promise<{ id: string }>;
}

const getCachedSpeciesDetail = cache(async (id: string) => {
  try {
    return await fetchPublicSpeciesDetail(id, {
      next: { revalidate: 300, tags: ["species", `species:${id}`] },
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) {
      return null;
    }
    throw err;
  }
});

const getCachedThreatenedLevels = cache(async () => {
  return fetchPublicThreatenedLevels({
    next: { revalidate: 900, tags: ["species"] },
  }).catch(() => THREATENED_SPECIES_LEVELS);
});

export async function generateMetadata({
  params,
}: SpeciesDetailRouteProps): Promise<Metadata> {
  const { id } = await params;
  const [species, threatenedLevels] = await Promise.all([
    getCachedSpeciesDetail(id).catch(() => null),
    getCachedThreatenedLevels(),
  ]);

  if (!species) {
    return {
      title: "Không tìm thấy loài sinh vật | SVBVN",
      robots: { index: false, follow: false },
    };
  }

  const scientificName = getScientificName(species);
  const commonNames = species.common_names.map((c) => c.name).join(", ");
  const iucn = getThreatenedLevel(species.threatened_symbol, threatenedLevels);
  const primaryThumb = getPrimaryThumbnail(species);

  const titlePrefix = commonNames
    ? `${scientificName} (${commonNames})`
    : scientificName;

  const summaryParts = [
    species.description,
    species.characteristic,
    `Mức độ bảo tồn IUCN: ${iucn.code} (${iucn.label}).`,
  ].filter(Boolean);
  const description = summaryParts.join(" ");

  return {
    title: `${titlePrefix} | Dữ liệu sinh vật biển | SVBVN`,
    description,
    keywords: [
      scientificName,
      ...species.common_names.map((c) => c.name),
      species.group ?? "",
      species.family ?? "",
      "sinh vật biển Việt Nam",
      "SVBVN",
    ].filter(Boolean),
    alternates: {
      canonical: toAbsoluteUrl(`/species/${species.id}`),
    },
    openGraph: {
      title: `${titlePrefix} | SVBVN`,
      description,
      url: toAbsoluteUrl(`/species/${species.id}`),
      type: "article",
      images: primaryThumb ? [{ url: primaryThumb.thumbnail }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${titlePrefix} | SVBVN`,
      description,
      images: primaryThumb ? [primaryThumb.thumbnail] : undefined,
    },
  };
}

export default async function SpeciesDetailRoute({
  params,
}: SpeciesDetailRouteProps) {
  const { id } = await params;
  const [species, threatenedLevels] = await Promise.all([
    getCachedSpeciesDetail(id),
    getCachedThreatenedLevels(),
  ]);

  if (!species) {
    notFound();
  }

  const scientificName = getScientificName(species);
  const iucn = getThreatenedLevel(species.threatened_symbol, threatenedLevels);

  // Lấy tối đa 4 loài khác trong cùng nhóm (hoặc danh sách gần nhất) làm gợi ý liên quan
  const seenNames = new Set([scientificName]);
  const candidates = await fetchPublicSpeciesList(
    {
      page: 1,
      limit: 12,
      group: species.group ?? undefined,
    },
    { next: { revalidate: 300, tags: ["species"] } }
  )
    .then((res) => res.items)
    .catch(() => []);

  const relatedSpecies = candidates
    .filter((candidate) => {
      if (candidate.id === species.id) return false;
      const candidateName = getScientificName(candidate);
      if (seenNames.has(candidateName)) return false;
      seenNames.add(candidateName);
      return true;
    })
    .slice(0, 4);

  const externalReferenceUrls = species.references
    .map((r) => r.path.trim())
    .filter((path) => /^https?:\/\//i.test(path));

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Taxon",
      name: scientificName,
      alternateName: species.common_names.map((cn) => cn.name),
      taxonRank: "species",
      description: [species.description, species.characteristic]
        .filter(Boolean)
        .join(" "),
      image: species.thumbnails.map((t) => t.thumbnail),
      parentTaxon: species.genus
        ? {
            "@type": "Taxon",
            name: species.genus,
            taxonRank: "genus",
          }
        : undefined,
      sameAs:
        externalReferenceUrls.length > 0 ? externalReferenceUrls : undefined,
      additionalProperty: [
        {
          "@type": "PropertyValue",
          name: "IUCN Conservation Status",
          value: `${iucn.code} - ${iucn.label}`,
        },
        ...species.coordinates.map((coord, idx) => ({
          "@type": "PropertyValue",
          name: `Observed Coordinate #${idx + 1}`,
          value: `${coord.latitude}, ${coord.longitude}`,
        })),
      ],
      mainEntityOfPage: toAbsoluteUrl(`/species/${species.id}`),
      ...(species.updated_at ? { dateModified: species.updated_at } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Trang chủ",
          item: toAbsoluteUrl("/"),
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Dữ liệu sinh vật",
          item: toAbsoluteUrl("/species"),
        },
        {
          "@type": "ListItem",
          position: 3,
          name: scientificName,
          item: toAbsoluteUrl(`/species/${species.id}`),
        },
      ],
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <SpeciesDetailPage
        species={species}
        relatedSpecies={relatedSpecies}
        threatenedLevels={threatenedLevels}
      />
    </>
  );
}
