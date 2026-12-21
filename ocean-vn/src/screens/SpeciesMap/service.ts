import { apiGet, buildQueryString } from "@/src/lib/apiClient";
import type { SpeciesMapItem, SpeciesThreatenedFilter } from "@/src/types";

export interface PublicSpeciesMapParams {
  search?: string;
  group?: string;
  threatened_symbol?: SpeciesThreatenedFilter;
}

export const PUBLIC_SPECIES_MAP_QUERY_KEYS = {
  all: ["public", "species-map"] as const,
  filtered: (params: PublicSpeciesMapParams) =>
    ["public", "species-map", params] as const,
};

export async function fetchSpeciesForMap(
  params?: PublicSpeciesMapParams,
  options?: { cache?: RequestCache }
): Promise<SpeciesMapItem[]> {
  const qs = buildQueryString({
    search: params?.search,
    group: params?.group && params?.group !== "all" ? params.group : undefined,
    threatened_symbol:
      params?.threatened_symbol && params?.threatened_symbol !== "all"
        ? params.threatened_symbol
        : undefined,
  });
  const res = await apiGet<{ items: SpeciesMapItem[] }>(`/species/map${qs}`, {
    auth: false,
    cache: options?.cache,
  });
  return res.items;
}
