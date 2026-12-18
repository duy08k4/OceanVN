import { THREATENED_SPECIES_MAP } from "@/src/config";
import { normalizeVietnameseText } from "@/src/lib/format";
import type {
  Species,
  SpeciesThreatenedFilter,
  SpeciesThumbnail,
  ThreatenedSpeciesLevel,
  ThreatenedSymbol,
} from "@/src/types";

export interface ScientificNameSegment {
  text: string;
  italic: boolean;
}

const NON_ITALIC_QUALIFIERS = new Set([
  "sp.",
  "spp.",
  "cf.",
  "aff.",
  "nr.",
  "gr.",
  "subsp.",
  "ssp.",
  "var.",
  "f.",
  "forma",
  "sensu",
  "auct.",
]);

const AUTHOR_PARTICLES = new Set(["de", "del", "van", "von", "la", "le", "du", "da"]);

export function getScientificName(item: Species): string {
  const genus = item.genus?.trim() ?? "";
  const species = item.species?.trim() ?? "";

  if (genus && species) {
    if (species.toLowerCase().startsWith(genus.toLowerCase())) {
      return species;
    }
    return `${genus} ${species}`;
  }

  return genus || species || "Chưa rõ tên khoa học";
}

/**
 * Tách tên khoa học theo chuẩn danh pháp sinh học quốc tế (ICZN):
 * - Chi (Genus), loài (species) và phân loài (subspecies) viết nghiêng.
 * - Từ viết tắt định danh mở (sp., spp., cf., aff., subsp., var.) và tên tác giả/năm công bố viết đứng.
 */
export function getScientificNameSegments(
  item: Species
): ScientificNameSegment[] {
  const fullName = getScientificName(item);
  if (fullName === "Chưa rõ tên khoa học") {
    return [{ text: fullName, italic: false }];
  }

  const tokens = fullName.split(/\s+/).filter(Boolean);
  const segments: ScientificNameSegment[] = [];
  let inAuthorCitation = false;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const lower = token.toLowerCase();

    if (inAuthorCitation) {
      segments.push({ text: token, italic: false });
      continue;
    }

    if (i === 0) {
      // Bậc Chi (Genus) luôn viết hoa chữ đầu và in nghiêng
      const isQualifier = NON_ITALIC_QUALIFIERS.has(lower);
      segments.push({ text: token, italic: !isQualifier });
      continue;
    }

    if (NON_ITALIC_QUALIFIERS.has(lower)) {
      segments.push({ text: token, italic: false });
      continue;
    }

    const nextToken = tokens[i + 1] ?? "";
    const startsAuthorParticle =
      AUTHOR_PARTICLES.has(lower) &&
      (/^[A-ZÀ-Ỹ(0-9]/.test(nextToken) || nextToken === "");

    const isAuthorStart =
      token.startsWith("(") ||
      /^\d/.test(token) ||
      token === "&" ||
      startsAuthorParticle ||
      /^[A-ZÀ-Ỹ]/.test(token);

    if (isAuthorStart) {
      inAuthorCitation = true;
      segments.push({ text: token, italic: false });
      continue;
    }

    // Tính từ loài / phân loài (specific / subspecific epithet) viết thường và in nghiêng
    segments.push({ text: token, italic: true });
  }

  // Gộp các token liền kề có cùng kiểu italic/non-italic để DOM gọn nhẹ
  const merged: ScientificNameSegment[] = [];
  for (const seg of segments) {
    const last = merged[merged.length - 1];
    if (last && last.italic === seg.italic) {
      last.text = `${last.text} ${seg.text}`;
    } else if (last) {
      merged.push({ text: " ", italic: false });
      merged.push({ ...seg });
    } else {
      merged.push({ ...seg });
    }
  }

  return merged;
}

export function getPrimaryCommonName(item: Species): string | null {
  const first = item.common_names.find((cn) => cn.name.trim().length > 0);
  return first ? first.name.trim() : null;
}

export function getPrimaryThumbnail(item: Species): SpeciesThumbnail | null {
  if (!item.thumbnails || item.thumbnails.length === 0) {
    return null;
  }
  return item.thumbnails.find((t) => t.is_primary) ?? item.thumbnails[0];
}

export function getSecondaryThumbnails(item: Species): SpeciesThumbnail[] {
  const primary = getPrimaryThumbnail(item);
  if (!primary) return [];
  return item.thumbnails.filter((t) => t.id !== primary.id);
}

export function getTaxonomyRows(
  item: Species
): { label: string; value: string }[] {
  return [
    { label: "Nhóm", value: item.group },
    { label: "Ngành", value: item.phylum },
    { label: "Lớp", value: item.class },
    { label: "Bộ", value: item.order },
    { label: "Họ", value: item.family },
    { label: "Chi", value: item.genus },
    { label: "Loài", value: item.species },
  ].filter((row): row is { label: string; value: string } =>
    Boolean(row.value && row.value.trim().length > 0)
  );
}

export function getThreatenedLevel(
  symbol: ThreatenedSymbol
): ThreatenedSpeciesLevel {
  return THREATENED_SPECIES_MAP[symbol] ?? THREATENED_SPECIES_MAP.NE;
}

export function filterSpeciesList(
  speciesList: Species[],
  filters: {
    query: string;
    threatenedFilter: SpeciesThreatenedFilter;
    groupFilter: string;
  }
): Species[] {
  const normalizedQuery = normalizeVietnameseText(filters.query);

  return speciesList.filter((item) => {
    if (
      filters.threatenedFilter !== "all" &&
      item.threatened_symbol !== filters.threatenedFilter
    ) {
      return false;
    }

    if (filters.groupFilter !== "all" && item.group !== filters.groupFilter) {
      return false;
    }

    if (!normalizedQuery) return true;

    const searchableFields = [
      getScientificName(item),
      item.group ?? "",
      item.phylum ?? "",
      item.class ?? "",
      item.order ?? "",
      item.family ?? "",
      item.genus ?? "",
      item.species ?? "",
      ...item.common_names.map((cn) => cn.name),
    ];

    return searchableFields.some((field) =>
      normalizeVietnameseText(field).includes(normalizedQuery)
    );
  });
}
