import type { Metadata } from "next";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";
import SpeciesPage from "@/src/screens/Species/SpeciesPage";
import { SPECIES_TAXONOMY_RANKS } from "@/src/screens/Species/speciesHelpers";
import type { SpeciesTaxonomyFilters } from "@/src/types";

export const metadata: Metadata = {
  title: "Dữ liệu sinh vật biển | SVBVN",
  description:
    "Tra cứu danh mục các loài sinh vật biển Việt Nam theo tên khoa học, mức độ đe dọa IUCN và bản đồ phân bố tổng quan.",
  alternates: {
    canonical: toAbsoluteUrl("/species"),
  },
};

interface SpeciesPageAppProps {
  searchParams?: Promise<{
    q?: string;
    phylum?: string;
    class?: string;
    order?: string;
    family?: string;
    genus?: string;
  }>;
}

export default async function SpeciesPageApp({
  searchParams,
}: SpeciesPageAppProps) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const initialQuery = resolvedParams?.q?.trim() ?? "";

  const initialTaxonomyFilters: SpeciesTaxonomyFilters = {};
  for (const { key } of SPECIES_TAXONOMY_RANKS) {
    const val = resolvedParams?.[key]?.trim();
    if (val) {
      initialTaxonomyFilters[key] = val;
    }
  }

  const routeFilterKey = JSON.stringify({
    q: initialQuery,
    ...initialTaxonomyFilters,
  });

  return (
    <SpeciesPage
      key={routeFilterKey}
      initialQuery={initialQuery}
      initialTaxonomyFilters={initialTaxonomyFilters}
    />
  );
}
