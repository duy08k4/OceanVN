import { normalizeVietnameseText } from "@/src/lib/format";
import type {
  DocumentItem,
  DocumentSortOption,
  DocumentYearPeriod,
} from "@/src/types";

export function parseReleaseYear(releaseYear: string | null): number | null {
  if (!releaseYear) return null;
  const matches = releaseYear.match(/\d{4}/g);
  if (!matches || matches.length === 0) return null;
  const parsed = Number(matches[matches.length - 1]);
  return Number.isNaN(parsed) ? null : parsed;
}

export function getUniqueLocalities(documents: DocumentItem[]): string[] {
  const set = new Set<string>();
  for (const doc of documents) {
    const loc = doc.locality?.trim();
    if (loc) set.add(loc);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "vi"));
}

function matchesYearPeriod(
  releaseYear: string | null,
  period: DocumentYearPeriod
): boolean {
  if (period === "all") return true;
  const year = parseReleaseYear(releaseYear);
  if (year === null) return false;

  if (period === "2020-now") return year >= 2020;
  if (period === "2010-2019") return year >= 2010 && year <= 2019;
  return year < 2010;
}

export function filterAndSortDocuments(
  documents: DocumentItem[],
  options: {
    query: string;
    locality: string;
    yearPeriod: DocumentYearPeriod;
    sort: DocumentSortOption;
  }
): DocumentItem[] {
  const normalizedQuery = normalizeVietnameseText(options.query);

  const filtered = documents.filter((doc) => {
    if (
      options.locality !== "all" &&
      (doc.locality?.trim() ?? "") !== options.locality
    ) {
      return false;
    }

    if (!matchesYearPeriod(doc.release_year, options.yearPeriod)) {
      return false;
    }

    if (!normalizedQuery) return true;

    return [
      doc.name,
      doc.author ?? "",
      doc.locality ?? "",
      doc.abstract ?? "",
      doc.release_year ?? "",
    ].some((field) => normalizeVietnameseText(field).includes(normalizedQuery));
  });

  return [...filtered].sort((a, b) => {
    if (options.sort === "name-asc") {
      return a.name.localeCompare(b.name, "vi");
    }

    const yearA = parseReleaseYear(a.release_year) ?? -1;
    const yearB = parseReleaseYear(b.release_year) ?? -1;

    if (yearA !== yearB) {
      return options.sort === "year-desc" ? yearB - yearA : yearA - yearB;
    }
    return a.name.localeCompare(b.name, "vi");
  });
}
