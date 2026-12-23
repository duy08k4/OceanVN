import { THREATENED_SPECIES_LEVELS, THREATENED_SPECIES_MAP } from "@/src/config";
import { normalizeVietnameseText } from "@/src/lib/format";
import type {
  Species,
  SpeciesMapItem,
  SpeciesTaxonomyRank,
  SpeciesThreatenedFilter,
  SpeciesThumbnail,
  ThreatenedLevelRecord,
  ThreatenedSpeciesLevel,
  ThreatenedSymbol,
} from "@/src/types";

export const SPECIES_TAXONOMY_RANKS: Array<{
  key: SpeciesTaxonomyRank;
  label: string;
}> = [
  { key: "phylum", label: "Ngành" },
  { key: "class", label: "Lớp" },
  { key: "order", label: "Bộ" },
  { key: "family", label: "Họ" },
  { key: "genus", label: "Chi" },
];

export interface TaxonomicTrailItem {
  rank: SpeciesTaxonomyRank;
  rankLabel: string;
  value: string;
  count: number | null;
  tooltipText: string;
  href: string;
}

export function buildTaxonomicTrail(item: Species): TaxonomicTrailItem[] {
  return SPECIES_TAXONOMY_RANKS.reduce<TaxonomicTrailItem[]>(
    (acc, { key, label }) => {
      const rawValue = item[key]?.trim();
      if (!rawValue) return acc;
      const rawCount = item.taxonomy_counts?.[key];
      const count = typeof rawCount === "number" ? rawCount : null;
      const tooltipText =
        count !== null
          ? `Có ${count} loài thuộc bậc ${label} ${rawValue}`
          : `Xem các loài thuộc bậc ${label} ${rawValue}`;
      acc.push({
        rank: key,
        rankLabel: label,
        value: rawValue,
        count,
        tooltipText,
        href: `/species?${key}=${encodeURIComponent(rawValue)}`,
      });
      return acc;
    },
    []
  );
}

export interface ScientificNameSegment {
  text: string;
  italic: boolean;
}

export interface ScientificNameSource {
  genus?: string | null;
  species?: string | null;
}

interface RawPiece {
  text: string;
  italic: boolean;
  gluePrev?: boolean;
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
  "ex",
  "s.l.",
  "s.s.",
  "s.str.",
  "agg.",
  "×",
]);

const AUTHOR_PARTICLES = new Set([
  "de",
  "del",
  "van",
  "von",
  "la",
  "le",
  "du",
  "da",
  "do",
  "dos",
  "der",
  "di",
]);

const SYNONYM_MARKERS = new Set([
  "=",
  "[=",
  "(=",
  "syn.",
  "syn:",
  "synonym:",
  "(syn.",
  "(syn:",
  "(synonym:",
  "[syn.",
  "[syn:",
  "[synonym:",
]);

const BARE_SYNONYM_WORDS = new Set(["syn", "(syn", "[syn", "synonym"]);

function normalizeScientificSpacing(raw: string): string {
  return raw
    .trim()
    .replace(/([^\s(\[])\(/g, "$1 (")
    .replace(/([(\[])\s*=\s*/g, "$1= ")
    .replace(/([^\s(\[=])=(?=[A-ZÀ-Ỹ(\[\s])/g, "$1 =")
    .replace(/(\s|^)=\s*([A-ZÀ-Ỹ(\[])/g, "$1= $2")
    .replace(/([(\[])\s*(synonym:?|syn\.?:?)\s*/gi, "$1$2 ");
}

function isSynonymMarker(lower: string, nextToken: string): boolean {
  if (SYNONYM_MARKERS.has(lower)) {
    return true;
  }
  return (
    BARE_SYNONYM_WORDS.has(lower) &&
    nextToken.length > 0 &&
    /^[A-ZÀ-Ỹ([]/.test(nextToken)
  );
}

export function getScientificName(item: ScientificNameSource): string {
  const genus = item.genus?.trim() ?? "";
  const species = item.species?.trim() ?? "";

  if (genus && species) {
    const genusLower = genus.toLowerCase();
    const speciesLower = species.toLowerCase();
    const restAfterGenus = species.slice(genus.length);
    const hasExactOrPrefixedGenus =
      (species.startsWith(genus) &&
        (species.length === genus.length || /^[\s(]/.test(restAfterGenus))) ||
      (speciesLower.startsWith(genusLower) &&
        /^\s+[a-zà-ỹ]/.test(restAfterGenus));
    if (hasExactOrPrefixedGenus) {
      return species;
    }
    return `${genus} ${species}`;
  }

  return genus || species || "Chưa rõ tên khoa học";
}

/**
 * Tách tên khoa học theo chuẩn danh pháp sinh học quốc tế (ICZN / ICN):
 * - Chi (Genus), Phân chi (Subgenus trong ngoặc đơn), Loài (species), Phân loài/Thứ
 *   và tên khoa học của biệt tên (synonym) viết nghiêng.
 * - Dấu ngoặc, ký hiệu định danh mở (sp., spp., cf., aff., subsp., var., ...),
 *   ký hiệu biệt tên (syn., [= ...], =), tác giả & năm công bố viết đứng.
 */
export function getScientificNameSegments(
  item: ScientificNameSource
): ScientificNameSegment[] {
  const fullName = getScientificName(item);
  if (fullName === "Chưa rõ tên khoa học") {
    return [{ text: fullName, italic: false }];
  }

  const normalizedName = normalizeScientificSpacing(fullName);
  const tokens = normalizedName.split(/\s+/).filter(Boolean);
  const pieces: RawPiece[] = [];
  let inAuthorCitation = false;
  let inSynonymSection = false;
  let taxonPos = 0;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const lower = token.toLowerCase();
    const nextToken = tokens[i + 1] ?? "";
    const afterNextToken = tokens[i + 2] ?? "";

    // Ký hiệu biệt tên (syn., [= ...], =) mở đầu một tên đồng nghĩa mới
    if (isSynonymMarker(lower, nextToken)) {
      inSynonymSection = true;
      inAuthorCitation = false;
      taxonPos = 0;
      pieces.push({ text: token, italic: false });
      continue;
    }

    // Trong chuỗi nhiều biệt tên ngăn cách bởi ';', cho phép reset sang tên Chi tiếp theo
    if (
      inSynonymSection &&
      i > 0 &&
      tokens[i - 1].endsWith(";") &&
      /^[A-ZÀ-Ỹ]/.test(token) &&
      nextToken.length > 0 &&
      (/^[a-zà-ỹ]/.test(nextToken) ||
        /^\([A-ZÀ-Ỹ][a-zà-ỹ-]+\)$/.test(nextToken) ||
        (taxonPos === 0 && afterNextToken.length > 0))
    ) {
      inAuthorCitation = false;
      taxonPos = 0;
    }

    if (inAuthorCitation) {
      pieces.push({ text: token, italic: false });
      continue;
    }

    // Phân chi (Subgenus) ngay sau Chi: Acropora (Isopora) palifera -> chỉ "Isopora" nghiêng
    if (taxonPos === 1) {
      const subgenusMatch = token.match(
        /^\(([A-ZÀ-Ỹ][a-zà-ỹ-]+)(\)[)\],;]*)$/
      );
      if (
        subgenusMatch &&
        (nextToken === "" || /^[a-zà-ỹ([]/.test(nextToken))
      ) {
        pieces.push({ text: "(", italic: false });
        pieces.push({ text: subgenusMatch[1], italic: true, gluePrev: true });
        pieces.push({ text: subgenusMatch[2], italic: false, gluePrev: true });
        continue;
      }
    }

    // Bảo vệ trường hợp đầu chuỗi đã là trích dẫn tác giả "(Author, 1816)"
    if (taxonPos === 0 && token.startsWith("(") && /[,0-9]/.test(token)) {
      inAuthorCitation = true;
      pieces.push({ text: token, italic: false });
      continue;
    }

    // Tách ngoặc mở đầu ở vị trí Chi (vd "(Acropora" hoặc "[Acropora")
    let openPrefix = "";
    let working = token;
    if (taxonPos === 0 && !/[,0-9]/.test(token)) {
      const leadMatch = token.match(/^([(\[]+)(.+)$/);
      if (leadMatch) {
        openPrefix = leadMatch[1];
        working = leadMatch[2];
      }
    }

    // Nếu không phải vị trí Chi, kiểm tra mốc bắt đầu phần Tác giả & Năm công bố
    if (taxonPos >= 1) {
      const workingCoreLower = working.replace(/[)\],;]+$/, "").toLowerCase();
      const nextLower = nextToken.toLowerCase();
      const startsAuthorParticle =
        AUTHOR_PARTICLES.has(workingCoreLower) &&
        (/^[A-ZÀ-Ỹ(0-9]/.test(nextToken) ||
          AUTHOR_PARTICLES.has(nextLower) ||
          nextToken === "");

      const isAuthorStart =
        working.startsWith("(") ||
        /^\d/.test(working) ||
        working === "&" ||
        startsAuthorParticle ||
        (!NON_ITALIC_QUALIFIERS.has(workingCoreLower) &&
          /^[A-ZÀ-Ỹ]/.test(working));

      if (isAuthorStart) {
        inAuthorCitation = true;
        pieces.push({ text: token, italic: false });
        continue;
      }
    }

    // Tách dấu đóng ngoặc/ngăn câu cuối token (giữ nguyên dấu '.' cho sp., var., I.)
    const trailMatch = working.match(/^(.*?)([)\],;]+)$/);
    const core = trailMatch && trailMatch[1].length > 0 ? trailMatch[1] : working;
    const closeSuffix =
      trailMatch && trailMatch[1].length > 0 ? trailMatch[2] : "";
    const coreLower = core.toLowerCase();
    const isQualifier = NON_ITALIC_QUALIFIERS.has(coreLower);

    if (openPrefix) {
      pieces.push({ text: openPrefix, italic: false });
    }

    pieces.push({
      text: core,
      italic: !isQualifier,
      gluePrev: Boolean(openPrefix),
    });

    if (closeSuffix) {
      pieces.push({ text: closeSuffix, italic: false, gluePrev: true });
    }

    if (!isQualifier) {
      taxonPos += 1;
    }
  }

  // Gộp các mảnh liền kề cùng trạng thái in nghiêng/đứng để DOM gọn và giữ đúng khoảng trắng
  const merged: ScientificNameSegment[] = [];
  for (const piece of pieces) {
    const last = merged[merged.length - 1];
    if (!last) {
      merged.push({ text: piece.text, italic: piece.italic });
      continue;
    }

    if (last.italic === piece.italic) {
      last.text = piece.gluePrev ? `${last.text}${piece.text}` : `${last.text} ${piece.text}`;
      continue;
    }

    if (piece.gluePrev) {
      merged.push({ text: piece.text, italic: piece.italic });
      continue;
    }

    if (!last.italic) {
      last.text = `${last.text} `;
      merged.push({ text: piece.text, italic: piece.italic });
    } else {
      merged.push({ text: ` ${piece.text}`, italic: false });
    }
  }

  return merged;
}

export function getPrimaryCommonName(
  item: Pick<SpeciesMapItem, "common_names">
): string | null {
  const first = item.common_names.find((cn) => cn.name.trim().length > 0);
  return first ? first.name.trim() : null;
}

export function getPrimaryThumbnail<
  T extends { thumbnail: string; is_primary?: boolean },
>(item: { thumbnails: T[] }): T | null {
  if (!item.thumbnails || item.thumbnails.length === 0) {
    return null;
  }
  return item.thumbnails.find((t) => t.is_primary) ?? item.thumbnails[0];
}

export function getSecondaryThumbnails(
  item: Pick<Species, "thumbnails">
): SpeciesThumbnail[] {
  const primary = getPrimaryThumbnail(item);
  if (!primary) return [];
  return item.thumbnails.filter((t) => t.id !== primary.id);
}

export function getTaxonomyRows(
  item: Partial<
    Pick<
      Species,
      "group" | "phylum" | "class" | "order" | "family" | "genus" | "species"
    >
  >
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

export function isLightHexColor(hex: string): boolean {
  const normalized = hex.trim().replace(/^#/, "");
  const full =
    normalized.length === 3
      ? normalized
          .split("")
          .map((c) => `${c}${c}`)
          .join("")
      : normalized;

  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return true;
  }

  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6;
}

export function mapThreatenedLevelRecords(
  records: ThreatenedLevelRecord[]
): ThreatenedSpeciesLevel[] {
  if (!records.length) return THREATENED_SPECIES_LEVELS;

  return [...records]
    .sort((a, b) => {
      const rankA = a.level ?? Number.MAX_SAFE_INTEGER;
      const rankB = b.level ?? Number.MAX_SAFE_INTEGER;
      if (rankA !== rankB) return rankA - rankB;
      return a.threatened_code.localeCompare(b.threatened_code);
    })
    .map((item) => {
      const code = item.threatened_code.trim().toUpperCase();
      return {
        id: item.id,
        level: String(item.level ?? 0),
        hex: item.hex_color?.trim() || "#FFFFFF",
        code,
        label: item.label?.trim() || code,
      };
    });
}

export function getThreatenedLevel(
  symbol: ThreatenedSymbol | null | undefined,
  levels: ThreatenedSpeciesLevel[] = THREATENED_SPECIES_LEVELS
): ThreatenedSpeciesLevel {
  const activeLevels = levels.length > 0 ? levels : THREATENED_SPECIES_LEVELS;
  const code = (symbol ?? "").trim().toUpperCase();

  if (code) {
    const matched = activeLevels.find(
      (item) => item.code.trim().toUpperCase() === code
    );
    if (matched) return matched;
    if (THREATENED_SPECIES_MAP[code]) return THREATENED_SPECIES_MAP[code];

    return {
      level: "0",
      hex: "#E4E4E7",
      code,
      label: code,
    };
  }

  return (
    activeLevels.find((item) => item.code === "NE") ??
    THREATENED_SPECIES_MAP.NE ??
    activeLevels[0]
  );
}

export function buildSpeciesSearchText(
  item: Pick<
    SpeciesMapItem,
    "group" | "family" | "genus" | "species" | "common_names"
  > &
    Partial<Pick<Species, "phylum" | "class" | "order">>
): string {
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
  return searchableFields
    .map((field) => normalizeVietnameseText(field))
    .filter(Boolean)
    .join(" ");
}

export function filterSpeciesList<T extends SpeciesMapItem>(
  speciesList: T[],
  filters: {
    query: string;
    threatenedFilter: SpeciesThreatenedFilter;
    groupFilter: string;
  }
): T[] {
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
    return buildSpeciesSearchText(item).includes(normalizedQuery);
  });
}
