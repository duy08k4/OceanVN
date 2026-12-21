import {
  apiGet,
  buildQueryString,
  type NextFetchCacheConfig,
} from "@/src/lib/apiClient";
import type {
  Species,
  SpeciesListItem,
  SpeciesSummary,
  SpeciesThreatenedFilter,
  ThreatenedLevelRecord,
  ThreatenedSpeciesLevel,
} from "@/src/types";
import { mapThreatenedLevelRecords } from "./speciesHelpers";

export interface PublicSpeciesListParams {
  page?: number;
  limit?: number;
  search?: string;
  group?: string;
  threatened_symbol?: SpeciesThreatenedFilter;
  phylum?: string;
  class?: string;
  order?: string;
  family?: string;
  genus?: string;
}

export interface PaginatedPublicSpeciesResponse {
  items: SpeciesListItem[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}

export const PUBLIC_SPECIES_QUERY_KEYS = {
  all: ["public", "species"] as const,
  list: (params: PublicSpeciesListParams) =>
    ["public", "species", "list", params] as const,
  summary: ["public", "species", "summary"] as const,
  groups: ["public", "species", "groups"] as const,
  threatenedLevels: ["public", "species", "threatened-levels"] as const,
  detail: (id: string) => ["public", "species", "detail", id] as const,
};

export interface PublicFetchOptions {
  cache?: RequestCache;
  next?: NextFetchCacheConfig;
  auth?: boolean;
}

export function fetchPublicSpeciesList(
  params: PublicSpeciesListParams,
  options?: PublicFetchOptions
): Promise<PaginatedPublicSpeciesResponse> {
  const qs = buildQueryString({
    page: params.page,
    limit: params.limit,
    view: "card",
    search: params.search,
    group: params.group && params.group !== "all" ? params.group : undefined,
    threatened_symbol:
      params.threatened_symbol && params.threatened_symbol !== "all"
        ? params.threatened_symbol
        : undefined,
    phylum: params.phylum,
    class: params.class,
    order: params.order,
    family: params.family,
    genus: params.genus,
  });
  return apiGet<PaginatedPublicSpeciesResponse>(`/species${qs}`, {
    auth: options?.auth ?? false,
    cache: options?.cache,
    next: options?.next,
  });
}

export async function fetchPublicSpeciesSummary(
  options?: PublicFetchOptions
): Promise<SpeciesSummary> {
  return apiGet<SpeciesSummary>("/species/summary", {
    auth: options?.auth ?? false,
    cache: options?.cache,
    next: options?.next,
  });
}

export async function fetchPublicSpeciesGroups(
  options?: PublicFetchOptions
): Promise<string[]> {
  const res = await apiGet<{ groups: string[] }>("/species/groups", {
    auth: options?.auth ?? false,
    cache: options?.cache,
    next: options?.next,
  });
  return res.groups;
}

export async function fetchRawThreatenedLevels(
  options?: PublicFetchOptions
): Promise<ThreatenedLevelRecord[]> {
  const res = await apiGet<{ levels: ThreatenedLevelRecord[] }>(
    "/species/threatened-levels",
    {
      auth: options?.auth ?? false,
      cache: options?.cache,
      next: options?.next,
    }
  );
  return res.levels;
}

export async function fetchPublicThreatenedLevels(
  options?: PublicFetchOptions
): Promise<ThreatenedSpeciesLevel[]> {
  const rows = await fetchRawThreatenedLevels(options);
  return mapThreatenedLevelRecords(rows);
}

export async function fetchPublicSpeciesDetail(
  id: string,
  options?: PublicFetchOptions
): Promise<Species> {
  const res = await apiGet<{ species: Species }>(
    `/species/${encodeURIComponent(id)}`,
    {
      auth: options?.auth ?? false,
      cache: options?.cache,
      next: options?.next,
    }
  );
  return res.species;
}
