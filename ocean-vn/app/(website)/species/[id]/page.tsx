import type { Metadata } from "next";
import { notFound } from "next/navigation";
import SpeciesDetailPage from "@/src/screens/Species/SpeciesDetailPage";
import { MOCK_SPECIES } from "@/src/screens/Species/speciesData";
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

function findSpeciesById(id: string) {
  return MOCK_SPECIES.find((item) => item.id === id) ?? null;
}

export async function generateMetadata({
  params,
}: SpeciesDetailRouteProps): Promise<Metadata> {
  const { id } = await params;
  const species = findSpeciesById(id);

  if (!species) {
    return {
      title: "Không tìm thấy loài sinh vật | OceanVN",
      robots: { index: false, follow: false },
    };
  }

  const scientificName = getScientificName(species);
  const commonNames = species.common_names.map((c) => c.name).join(", ");
  const iucn = getThreatenedLevel(species.threatened_symbol);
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
    title: `${titlePrefix} | Dữ liệu sinh vật biển | OceanVN`,
    description,
    keywords: [
      scientificName,
      ...species.common_names.map((c) => c.name),
      species.group ?? "",
      species.family ?? "",
      "sinh vật biển Việt Nam",
      "OceanVN",
    ].filter(Boolean),
    alternates: {
      canonical: `/species/${species.id}`,
    },
    openGraph: {
      title: `${titlePrefix} | OceanVN`,
      description,
      type: "article",
      images: primaryThumb ? [{ url: primaryThumb.thumbnail }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title: `${titlePrefix} | OceanVN`,
      description,
      images: primaryThumb ? [primaryThumb.thumbnail] : undefined,
    },
  };
}

export default async function SpeciesDetailRoute({
  params,
}: SpeciesDetailRouteProps) {
  const { id } = await params;
  const species = findSpeciesById(id);

  if (!species) {
    notFound();
  }

  const scientificName = getScientificName(species);
  const primaryThumb = getPrimaryThumbnail(species);
  const iucn = getThreatenedLevel(species.threatened_symbol);

  // Ưu tiên 4 loài khác biệt về tên khoa học để mục liên quan luôn đa dạng
  const seenNames = new Set([scientificName]);
  const relatedSpecies = MOCK_SPECIES.filter((candidate) => {
    if (candidate.id === species.id) return false;
    const candidateName = getScientificName(candidate);
    if (seenNames.has(candidateName)) return false;
    seenNames.add(candidateName);
    return true;
  })
    .sort((a, b) => {
      const aSameGroup = a.group === species.group ? 1 : 0;
      const bSameGroup = b.group === species.group ? 1 : 0;
      return bSameGroup - aSameGroup;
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
      mainEntityOfPage: `/species/${species.id}`,
      dateModified: species.updated_at,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Trang chủ",
          item: "/",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Dữ liệu sinh vật",
          item: "/species",
        },
        {
          "@type": "ListItem",
          position: 3,
          name: scientificName,
          item: `/species/${species.id}`,
        },
      ],
    },
  ];

  // Đảm bảo primaryThumb được đọc sạch trong scope (tránh cảnh báo unused nếu có)
  void primaryThumb;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <SpeciesDetailPage species={species} relatedSpecies={relatedSpecies} />
    </>
  );
}
