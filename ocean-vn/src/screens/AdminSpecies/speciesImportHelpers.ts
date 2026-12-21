import { THREATENED_SPECIES_LEVELS } from "@/src/config";
import type {
  SpeciesImportCoordinate,
  SpeciesImportExtraImage,
  SpeciesImportImageCandidate,
  SpeciesImportMatchResult,
  SpeciesImportParseResult,
  SpeciesImportPreviewItem,
  SpeciesImportRowIssue,
} from "@/src/types";

export type SpreadsheetCellValue = string | number | boolean | Date | null | undefined;
export type SpreadsheetRow = SpreadsheetCellValue[];

export interface ImageFileCandidateInput {
  fileName: string;
  sizeBytes: number;
  previewUrl: string;
  relativePath?: string;
  file?: File;
}

type ImportColumnKey =
  | "species"
  | "common_names"
  | "group"
  | "description"
  | "characteristic"
  | "habitat"
  | "impact"
  | "threatened_symbol"
  | "vietnam_distribution"
  | "global_distribution"
  | "phylum"
  | "class"
  | "order"
  | "family"
  | "genus"
  | "references"
  | "latitude"
  | "longitude";

const MAX_SPECIES_NAME_CHARS = 255;
const MAX_TAXONOMY_CHARS = 100;
const MAX_COMMON_NAME_CHARS = 100;
const MAX_THREATENED_SYMBOL_CHARS = 5;

const VALID_THREATENED_SYMBOLS = new Set<string>(
  THREATENED_SPECIES_LEVELS.map((item) => item.code)
);

const HEADER_ALIASES: Record<string, ImportColumnKey> = {
  species: "species",
  "ten khoa hoc": "species",
  name: "common_names",
  "common name": "common_names",
  common_name: "common_names",
  common_names: "common_names",
  "ten tieng viet": "common_names",
  "ten pho thong": "common_names",
  group: "group",
  nhom: "group",
  description: "description",
  "mo ta": "description",
  characteristic: "characteristic",
  "dac diem": "characteristic",
  habitat: "habitat",
  habitas: "habitat",
  "noi song": "habitat",
  "moi truong song": "habitat",
  impact: "impact",
  "vai tro": "impact",
  threatened_symbol: "threatened_symbol",
  "ky hieu tinh trang bao ton": "threatened_symbol",
  vietnam_distribution: "vietnam_distribution",
  "phan bo viet nam": "vietnam_distribution",
  global_distribution: "global_distribution",
  "phan bo the gioi": "global_distribution",
  phylum: "phylum",
  nganh: "phylum",
  class: "class",
  lop: "class",
  order: "order",
  bo: "order",
  family: "family",
  familia: "family",
  ho: "family",
  genus: "genus",
  giong: "genus",
  reference: "references",
  references: "references",
  "tai lieu tham khao": "references",
  lat: "latitude",
  latitude: "latitude",
  vi_do: "latitude",
  long: "longitude",
  lon: "longitude",
  lng: "longitude",
  longitude: "longitude",
  kinh_do: "longitude",
};

const SCALAR_FIELD_LABELS: Array<[keyof Pick<
  SpeciesImportPreviewItem,
  | "group"
  | "phylum"
  | "class"
  | "order"
  | "family"
  | "genus"
  | "threatened_symbol"
  | "impact"
  | "description"
  | "characteristic"
  | "habitat"
  | "vietnam_distribution"
  | "global_distribution"
>, ImportColumnKey]> = [
  ["group", "group"],
  ["phylum", "phylum"],
  ["class", "class"],
  ["order", "order"],
  ["family", "family"],
  ["genus", "genus"],
  ["threatened_symbol", "threatened_symbol"],
  ["impact", "impact"],
  ["description", "description"],
  ["characteristic", "characteristic"],
  ["habitat", "habitat"],
  ["vietnam_distribution", "vietnam_distribution"],
  ["global_distribution", "global_distribution"],
];

const CHAR_LIMIT_RULES: Array<{
  key: keyof Pick<
    SpeciesImportPreviewItem,
    "group" | "phylum" | "class" | "order" | "family" | "genus"
  >;
  label: string;
}> = [
  { key: "group", label: "Nhóm (group)" },
  { key: "phylum", label: "Ngành (phylum)" },
  { key: "class", label: "Lớp (class)" },
  { key: "order", label: "Bộ (order)" },
  { key: "family", label: "Họ (family)" },
  { key: "genus", label: "Giống (genus)" },
];

function stripVietnameseAccents(text: string): string {
  return text
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function normalizeHeaderLookup(text: string): string {
  return stripVietnameseAccents(text)
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function stripImageExtension(fileName: string): string {
  const baseName = fileName.split(/[\\/]/).pop() ?? fileName;
  const withoutKnownExt = baseName.replace(
    /(?:\.(?:jpe?g|jfif|png|webp|avif|bmp|gif|tiff?|heic|heif))+$/i,
    ""
  );
  if (withoutKnownExt !== baseName && withoutKnownExt.trim().length > 0) {
    return withoutKnownExt;
  }
  // Chỉ cắt đuôi mở rộng thực sự ngắn ở cuối (2-5 ký tự chữ/số), tránh cắt nhầm chuỗi sau "15. Ten loai"
  return baseName.replace(/\.[a-z0-9]{2,5}$/i, "");
}

export function stripLeadingIndexPrefix(raw: string): string {
  return raw.replace(/^\d+\s*(?:[.)_\-]+\s*|\s+)/, "").trim();
}

export function normalizeScientificNameKey(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeLooseScientificKey(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u00A0_]+/g, " ")
    .replace(/[(),;:\[\]\-.]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const TAXONOMIC_PARTICLES = new Set(["de", "du", "la", "van", "von", "der", "den", "da", "do", "dos"]);
const FOUR_DIGIT_YEAR_TAIL = /\b(?:1[789]\d{2}|20\d{2})\b[.)]*$/;

export function stripTaxonomicAuthority(raw: string): string {
  let cleaned = raw
    .normalize("NFC")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Bỏ phần tác giả (+ năm) trong ngoặc ở cuối, ví dụ "(Lamarck, 1816)" hoặc "(Lamarck)"
  cleaned = cleaned
    .replace(
      /\s*\((?:[^()]*\b(?:1[789]\d{2}|20\d{2})\b[^()]*|[A-ZÀ-Ý][^()]*)\)\s*$/,
      ""
    )
    .trim();

  // Bỏ phần tác giả (+ năm) không ngoặc ở cuối, ví dụ "Dana, 1846", "Dana", "Milne Edwards & Haime"
  const tokens = cleaned.split(" ");
  const hasYearTail = FOUR_DIGIT_YEAR_TAIL.test(cleaned);
  const secondTokenLower = (tokens[1] ?? "").toLowerCase();
  const isUndescribedSp = secondTokenLower === "sp." || secondTokenLower === "spp." || secondTokenLower === "sp";

  if (tokens.length > 2 && (!isUndescribedSp || hasYearTail)) {
    for (let i = 2; i < tokens.length; i++) {
      const token = tokens[i];
      if (!token) continue;
      const firstChar = token.charAt(0);
      const isUppercaseStart =
        firstChar !== firstChar.toLowerCase() &&
        firstChar === firstChar.toUpperCase();
      const nextToken = tokens[i + 1] ?? "";
      const nextFirstChar = nextToken.charAt(0);
      const isParticleBeforeUppercase =
        TAXONOMIC_PARTICLES.has(token.toLowerCase()) &&
        nextFirstChar !== nextFirstChar.toLowerCase() &&
        nextFirstChar === nextFirstChar.toUpperCase();

      if (isUppercaseStart || token.startsWith("(") || isParticleBeforeUppercase) {
        cleaned = tokens.slice(0, i).join(" ").replace(/[,;:\s]+$/, "").trim();
        break;
      }
    }
  }

  return cleaned;
}

export function normalizeImageStem(fileName: string): string {
  return normalizeScientificNameKey(stripImageExtension(fileName));
}

export function formatFileSizeLabel(sizeBytes: number): string {
  if (sizeBytes < 1024) {
    return `${Math.max(1, sizeBytes)} B`;
  }
  const kb = Math.round(sizeBytes / 1024);
  if (kb < 1024) {
    return `${kb} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toCleanCellString(value: SpreadsheetCellValue): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  const trimmed = String(value).replace(/\u00A0/g, " ").trim();
  return trimmed.length > 0 ? trimmed : null;
}

function resolveHeaderColumnKey(rawHeader: string): ImportColumnKey | null {
  const parenthesized = rawHeader.match(/\(([^)]+)\)\s*$/);
  if (parenthesized?.[1]) {
    const innerKey = HEADER_ALIASES[normalizeHeaderLookup(parenthesized[1])];
    if (innerKey) return innerKey;
  }

  const normalizedFull = normalizeHeaderLookup(rawHeader);
  if (HEADER_ALIASES[normalizedFull]) {
    return HEADER_ALIASES[normalizedFull];
  }

  const withoutParens = normalizeHeaderLookup(rawHeader.replace(/\([^)]*\)/g, " "));
  return HEADER_ALIASES[withoutParens] ?? null;
}

function detectHeaderRow(
  rows: SpreadsheetRow[]
): { headerRowIndex: number; columnMap: Partial<Record<ImportColumnKey, number>> } {
  const scanLimit = Math.min(rows.length, 10);

  for (let rowIndex = 0; rowIndex < scanLimit; rowIndex++) {
    const row = rows[rowIndex] ?? [];
    const columnMap: Partial<Record<ImportColumnKey, number>> = {};

    row.forEach((cell, colIndex) => {
      const headerText = toCleanCellString(cell);
      if (!headerText) return;
      const key = resolveHeaderColumnKey(headerText);
      if (key && columnMap[key] === undefined) {
        columnMap[key] = colIndex;
      }
    });

    if (columnMap.species !== undefined && Object.keys(columnMap).length >= 2) {
      return { headerRowIndex: rowIndex, columnMap };
    }
  }

  throw new Error(
    "Không tìm thấy cột 'Tên khoa học (species)' trong dòng tiêu đề của bảng dữ liệu."
  );
}

function parseCoordinateValue(raw: string): number | null {
  const cleaned = raw.replace(/°/g, "").replace(/\u00A0/g, "").trim();
  if (!cleaned) return null;

  const normalizedDecimal =
    cleaned.includes(",") && !cleaned.includes(".")
      ? cleaned.replace(",", ".")
      : cleaned;

  if (!/^[+-]?\d+(\.\d+)?$/.test(normalizedDecimal)) {
    return null;
  }

  const parsed = Number(normalizedDecimal);
  return Number.isFinite(parsed) ? parsed : null;
}

function pushRowIssue(
  itemIssues: string[],
  warnings: SpeciesImportRowIssue[],
  rowNumber: number,
  message: string
): void {
  const rowPrefixed = `Dòng ${rowNumber}: ${message}`;
  if (!itemIssues.includes(rowPrefixed)) {
    itemIssues.push(rowPrefixed);
  }
  warnings.push({ rowNumber, message });
}

function extractCoordinateForRow(
  row: SpreadsheetRow,
  columnMap: Partial<Record<ImportColumnKey, number>>,
  rowNumber: number,
  itemIssues: string[],
  warnings: SpeciesImportRowIssue[]
): SpeciesImportCoordinate | null {
  const latRaw =
    columnMap.latitude !== undefined ? toCleanCellString(row[columnMap.latitude]) : null;
  const lngRaw =
    columnMap.longitude !== undefined ? toCleanCellString(row[columnMap.longitude]) : null;

  if (latRaw === null && lngRaw === null) {
    return null;
  }

  if (latRaw === null || lngRaw === null) {
    pushRowIssue(
      itemIssues,
      warnings,
      rowNumber,
      "Thiếu Lat hoặc Long nên tọa độ ở dòng này bị bỏ qua."
    );
    return null;
  }

  const latitude = parseCoordinateValue(latRaw);
  const longitude = parseCoordinateValue(lngRaw);

  if (
    latitude === null ||
    longitude === null ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    pushRowIssue(
      itemIssues,
      warnings,
      rowNumber,
      `Tọa độ không hợp lệ (${latRaw}, ${lngRaw}).`
    );
    return null;
  }

  return { latitude, longitude };
}

function mergeRowIntoSpeciesItem(
  item: SpeciesImportPreviewItem,
  row: SpreadsheetRow,
  columnMap: Partial<Record<ImportColumnKey, number>>,
  rowNumber: number,
  warnings: SpeciesImportRowIssue[]
): void {
  if (!item.sourceRows.includes(rowNumber)) {
    item.sourceRows.push(rowNumber);
  }

  for (const [fieldKey, columnKey] of SCALAR_FIELD_LABELS) {
    const colIdx = columnMap[columnKey];
    if (colIdx === undefined) continue;
    const raw = toCleanCellString(row[colIdx]);
    if (raw === null) continue;

    const normalizedValue =
      fieldKey === "threatened_symbol" ? raw.toUpperCase() : raw;
    if (item[fieldKey] === null) {
      item[fieldKey] = normalizedValue;
    }
  }

  if (columnMap.common_names !== undefined) {
    const commonName = toCleanCellString(row[columnMap.common_names]);
    if (commonName !== null) {
      if (Array.from(commonName).length > MAX_COMMON_NAME_CHARS) {
        pushRowIssue(
          item.issues,
          warnings,
          rowNumber,
          `Tên tiếng Việt vượt quá ${MAX_COMMON_NAME_CHARS} ký tự.`
        );
      } else if (
        !item.common_names.some(
          (existing) => existing.toLowerCase() === commonName.toLowerCase()
        )
      ) {
        item.common_names.push(commonName);
      }
    }
  }

  if (columnMap.references !== undefined) {
    const referencePath = toCleanCellString(row[columnMap.references]);
    if (
      referencePath !== null &&
      !item.references.some((existing) => existing === referencePath)
    ) {
      item.references.push(referencePath);
    }
  }

  const coordinate = extractCoordinateForRow(
    row,
    columnMap,
    rowNumber,
    item.issues,
    warnings
  );
  if (
    coordinate &&
    !item.coordinates.some(
      (existing) =>
        existing.latitude === coordinate.latitude &&
        existing.longitude === coordinate.longitude
    )
  ) {
    item.coordinates.push(coordinate);
  }
}

function validateSpeciesConstraints(
  item: SpeciesImportPreviewItem,
  warnings: SpeciesImportRowIssue[],
  validThreatenedSymbols: Set<string> = VALID_THREATENED_SYMBOLS
): void {
  if (Array.from(item.species).length > MAX_SPECIES_NAME_CHARS) {
    pushRowIssue(
      item.issues,
      warnings,
      item.rowNumber,
      `Tên khoa học vượt quá ${MAX_SPECIES_NAME_CHARS} ký tự.`
    );
  }

  for (const rule of CHAR_LIMIT_RULES) {
    const value = item[rule.key];
    if (value && Array.from(value).length > MAX_TAXONOMY_CHARS) {
      pushRowIssue(
        item.issues,
        warnings,
        item.rowNumber,
        `${rule.label} vượt quá ${MAX_TAXONOMY_CHARS} ký tự.`
      );
    }
  }

  if (item.threatened_symbol) {
    if (
      Array.from(item.threatened_symbol).length > MAX_THREATENED_SYMBOL_CHARS ||
      !validThreatenedSymbols.has(item.threatened_symbol)
    ) {
      const allowedList = Array.from(validThreatenedSymbols).join(", ");
      pushRowIssue(
        item.issues,
        warnings,
        item.rowNumber,
        `Ký hiệu bảo tồn '${item.threatened_symbol}' không thuộc danh mục IUCN hiện hành (${allowedList}).`
      );
    }
  }
}

/**
 * Chuyển ma trận ô của sheet Excel/CSV thành danh sách loài đã gộp theo tên khoa học.
 * Chỉ những ô trống hoặc toàn khoảng trắng mới được xem là không có dữ liệu.
 */
export function parseSpeciesSheetRows(
  rows: SpreadsheetRow[],
  validThreatenedCodes?: string[]
): SpeciesImportParseResult {
  const validCodesSet = validThreatenedCodes?.length
    ? new Set(
        validThreatenedCodes
          .map((c) => c.trim().toUpperCase())
          .filter(Boolean)
      )
    : VALID_THREATENED_SYMBOLS;
  const { headerRowIndex, columnMap } = detectHeaderRow(rows);
  const mappedColIndices = Object.values(columnMap).filter(
    (idx): idx is number => idx !== undefined
  );
  const speciesColIndex = columnMap.species!;

  const groupedByKey = new Map<string, SpeciesImportPreviewItem>();
  const orderedItems: SpeciesImportPreviewItem[] = [];
  const warnings: SpeciesImportRowIssue[] = [];
  let totalDataRows = 0;

  for (let i = headerRowIndex + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const rowNumber = i + 1;

    const hasAnyMappedCell = mappedColIndices.some(
      (colIdx) => toCleanCellString(row[colIdx]) !== null
    );
    if (!hasAnyMappedCell) {
      continue;
    }

    totalDataRows++;
    const speciesName = toCleanCellString(row[speciesColIndex]);
    if (speciesName === null) {
      warnings.push({
        rowNumber,
        message: "Dòng có dữ liệu nhưng thiếu Tên khoa học (species) nên bị bỏ qua.",
      });
      continue;
    }

    const normalizedKey = normalizeScientificNameKey(speciesName);
    let item = groupedByKey.get(normalizedKey);

    if (!item) {
      item = {
        id: `species-row-${rowNumber}`,
        rowNumber,
        sourceRows: [],
        species: speciesName,
        normalizedKey,
        group: null,
        phylum: null,
        class: null,
        order: null,
        family: null,
        genus: null,
        threatened_symbol: null,
        impact: null,
        description: null,
        characteristic: null,
        habitat: null,
        vietnam_distribution: null,
        global_distribution: null,
        common_names: [],
        coordinates: [],
        references: [],
        issues: [],
        images: [],
      };
      groupedByKey.set(normalizedKey, item);
      orderedItems.push(item);
    }

    mergeRowIntoSpeciesItem(item, row, columnMap, rowNumber, warnings);
  }

  for (const item of orderedItems) {
    validateSpeciesConstraints(item, warnings, validCodesSet);
  }

  return {
    items: orderedItems,
    totalDataRows,
    warnings,
  };
}

export function parseCsvRows(text: string): SpreadsheetRow[] {
  const cleanText = text.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && cleanText[i + 1] === "\n") {
        i++;
      }
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = "";
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export interface ParsedSpreadsheetSheetOption {
  name: string;
  parseResult: SpeciesImportParseResult | null;
  errorMessage: string | null;
}

export interface ParsedSpreadsheetWorkbook {
  isMultiSheetCapable: boolean;
  sheets: ParsedSpreadsheetSheetOption[];
  defaultSheetName: string | null;
}

export async function parseSpeciesWorkbookSheets(
  file: File,
  validThreatenedCodes?: string[]
): Promise<ParsedSpreadsheetWorkbook> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".xlsx")) {
    const { default: readXlsxFile } = await import("read-excel-file/browser");
    const rawSheets = await readXlsxFile(file);
    if (!rawSheets || rawSheets.length === 0) {
      throw new Error("File Excel không có sheet dữ liệu nào.");
    }

    const sheets: ParsedSpreadsheetSheetOption[] = rawSheets.map((entry) => {
      try {
        const parsed = parseSpeciesSheetRows(
          entry.data as SpreadsheetRow[],
          validThreatenedCodes
        );
        return {
          name: entry.sheet,
          parseResult: parsed,
          errorMessage: null,
        };
      } catch (err) {
        return {
          name: entry.sheet,
          parseResult: null,
          errorMessage:
            err instanceof Error
              ? err.message
              : `Sheet "${entry.sheet}" chưa đúng cấu trúc bảng loài.`,
        };
      }
    });

    const firstValid = sheets.find((sheet) => sheet.parseResult !== null);
    return {
      isMultiSheetCapable: true,
      sheets,
      defaultSheetName: firstValid ? firstValid.name : sheets[0].name,
    };
  }

  if (lowerName.endsWith(".csv")) {
    const text = await file.text();
    const parsed = parseSpeciesSheetRows(parseCsvRows(text), validThreatenedCodes);
    return {
      isMultiSheetCapable: false,
      sheets: [{ name: "CSV", parseResult: parsed, errorMessage: null }],
      defaultSheetName: "CSV",
    };
  }

  if (lowerName.endsWith(".xls")) {
    throw new Error(
      "Định dạng .xls cũ chưa được hỗ trợ trực tiếp trên trình duyệt. Vui lòng lưu file sang .xlsx hoặc .csv."
    );
  }

  throw new Error("Vui lòng chọn file dữ liệu loài định dạng .xlsx hoặc .csv.");
}

export async function parseSpeciesSpreadsheetFile(
  file: File,
  validThreatenedCodes?: string[]
): Promise<SpeciesImportParseResult> {
  const workbook = await parseSpeciesWorkbookSheets(file, validThreatenedCodes);
  const selected =
    workbook.sheets.find((s) => s.name === workbook.defaultSheetName) ??
    workbook.sheets[0];
  if (!selected?.parseResult) {
    throw new Error(
      selected?.errorMessage ??
        "Không tìm thấy bảng dữ liệu loài hợp lệ trong file."
    );
  }
  return selected.parseResult;
}

function isWordBoundaryChar(ch: string | undefined): boolean {
  if (ch === undefined) return true;
  return /[\s_.\-(\[),/\d]/.test(ch);
}

function containsTokenPhraseWithBoundary(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  if (haystack === needle) return true;

  let searchFrom = 0;
  while (searchFrom <= haystack.length - needle.length) {
    const idx = haystack.indexOf(needle, searchFrom);
    if (idx === -1) return false;

    const beforeChar = idx === 0 ? undefined : haystack[idx - 1];
    const afterIdx = idx + needle.length;
    const afterChar = afterIdx >= haystack.length ? undefined : haystack[afterIdx];

    if (isWordBoundaryChar(beforeChar) && isWordBoundaryChar(afterChar)) {
      return true;
    }

    searchFrom = idx + 1;
  }

  return false;
}

interface PreparedMatchCandidate {
  item: SpeciesImportPreviewItem;
  fullKey: string;
  fullLooseKey: string;
  taxonKey: string;
  taxonLooseKey: string;
}

function findMatchingCandidate(
  stem: string,
  looseStem: string,
  candidatesByFullLength: PreparedMatchCandidate[],
  candidatesByTaxonLength: PreparedMatchCandidate[]
): SpeciesImportPreviewItem | null {
  // Ưu tiên 1: tên file chứa cụm tên khoa học đầy đủ (bất kể tiền tố/hậu tố)
  for (const c of candidatesByFullLength) {
    if (containsTokenPhraseWithBoundary(stem, c.fullKey)) return c.item;
  }

  // Ưu tiên 2: chứa tên đầy đủ theo dạng chuẩn hóa dấu `_`, `-`, `.`, `,`, ngoặc
  for (const c of candidatesByFullLength) {
    if (containsTokenPhraseWithBoundary(looseStem, c.fullLooseKey)) return c.item;
  }

  // Ưu tiên 3: chứa tên khoa học đã bỏ tác giả/năm (ví dụ "Isopora palifera"), ưu tiên tên dài hơn trước
  for (const c of candidatesByTaxonLength) {
    if (containsTokenPhraseWithBoundary(stem, c.taxonKey)) return c.item;
  }
  for (const c of candidatesByTaxonLength) {
    if (containsTokenPhraseWithBoundary(looseStem, c.taxonLooseKey)) return c.item;
  }

  return null;
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const curr = new Array<number>(n + 1);
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    prev = curr;
  }
  return prev[n];
}

function findFuzzyTaxonMatch(
  rawNameWithoutExt: string,
  candidatesByTaxonLength: PreparedMatchCandidate[]
): SpeciesImportPreviewItem | null {
  const imgWords = normalizeLooseScientificKey(rawNameWithoutExt)
    .split(" ")
    .filter(Boolean);
  if (imgWords.length === 0) return null;

  let bestCandidate: SpeciesImportPreviewItem | null = null;
  let bestDist = Infinity;
  let secondBestDist = Infinity;

  for (const c of candidatesByTaxonLength) {
    if (c.taxonLooseKey.length < 10) continue;
    const candWords = c.taxonLooseKey.split(" ").filter(Boolean);
    if (imgWords.length < candWords.length) continue;

    let minSpeciesDist = Infinity;
    for (let start = 0; start <= imgWords.length - candWords.length; start++) {
      const windowText = imgWords.slice(start, start + candWords.length).join(" ");
      if (Math.abs(windowText.length - c.taxonLooseKey.length) > 2) continue;
      const dist = levenshteinDistance(windowText, c.taxonLooseKey);
      const maxLen = Math.max(windowText.length, c.taxonLooseKey.length);
      if (dist <= 2 && 1 - dist / maxLen >= 0.88 && dist < minSpeciesDist) {
        minSpeciesDist = dist;
      }
    }

    if (minSpeciesDist > 2) continue;

    if (minSpeciesDist < bestDist) {
      secondBestDist = bestDist;
      bestDist = minSpeciesDist;
      bestCandidate = c.item;
    } else if (minSpeciesDist < secondBestDist) {
      secondBestDist = minSpeciesDist;
    }
  }

  return bestCandidate && bestDist < secondBestDist ? bestCandidate : null;
}

function findMatchForImage(
  img: ImageFileCandidateInput,
  rawNameWithoutExt: string,
  candidatesByFullLength: PreparedMatchCandidate[],
  candidatesByTaxonLength: PreparedMatchCandidate[]
): SpeciesImportPreviewItem | null {
  const stem = normalizeScientificNameKey(rawNameWithoutExt);
  const looseStem = normalizeLooseScientificKey(rawNameWithoutExt);
  const direct = findMatchingCandidate(
    stem,
    looseStem,
    candidatesByFullLength,
    candidatesByTaxonLength
  );
  if (direct) return direct;

  // Ưu tiên 4: fallback kiểm tra tên thư mục cha trực tiếp nếu ảnh được chia theo folder loài
  if (img.relativePath) {
    const segments = img.relativePath
      .split(/[\\/]/)
      .map((s) => s.trim())
      .filter(Boolean);
    for (let i = segments.length - 2; i >= 0; i--) {
      const folderName = segments[i];
      const folderStem = normalizeScientificNameKey(folderName);
      const folderLoose = normalizeLooseScientificKey(folderName);
      const folderMatch = findMatchingCandidate(
        folderStem,
        folderLoose,
        candidatesByFullLength,
        candidatesByTaxonLength
      );
      if (folderMatch) return folderMatch;
    }
  }

  // Ưu tiên 5: cho phép sai khác tối đa 1-2 ký tự đánh máy duy nhất (vd Acopora vs Acropora)
  return findFuzzyTaxonMatch(rawNameWithoutExt, candidatesByTaxonLength);
}

/**
 * So khớp danh sách ảnh với danh sách loài theo nguyên tắc:
 * ưu tiên tên khoa học đầy đủ -> tên bỏ tác giả/năm -> tên thư mục chứa ảnh -> khớp gần đúng 1-2 ký tự lỗi đánh máy,
 * tự bỏ đuôi mở rộng ảnh, bỏ số thứ tự đầu file (vd "10. ") và chuẩn hóa dấu `_`, `-`, `.`, khoảng trắng.
 * Ảnh đầu tiên khớp với mỗi loài sẽ mặc định là ảnh đại diện.
 */
export function matchSpeciesWithImages(
  speciesItems: SpeciesImportPreviewItem[],
  imageFiles: ImageFileCandidateInput[]
): SpeciesImportMatchResult {
  const clonedItems: SpeciesImportPreviewItem[] = speciesItems.map((item) => ({
    ...item,
    images: [],
  }));

  const preparedCandidates: PreparedMatchCandidate[] = clonedItems
    .filter((item) => item.normalizedKey.length > 0)
    .map((item) => {
      const strippedAuthor = stripTaxonomicAuthority(item.species);
      const taxonKey = normalizeScientificNameKey(strippedAuthor);
      const taxonLooseKey = normalizeLooseScientificKey(strippedAuthor);
      return {
        item,
        fullKey: item.normalizedKey,
        fullLooseKey: normalizeLooseScientificKey(item.species),
        taxonKey,
        taxonLooseKey,
      };
    });

  const candidatesByFullLength = [...preparedCandidates].sort(
    (a, b) => b.fullKey.length - a.fullKey.length
  );
  const candidatesByTaxonLength = [...preparedCandidates].sort(
    (a, b) => b.taxonKey.length - a.taxonKey.length
  );

  const sortedImages = [...imageFiles].sort((a, b) =>
    (a.relativePath ?? a.fileName).localeCompare(
      b.relativePath ?? b.fileName,
      undefined,
      { numeric: true, sensitivity: "base" }
    )
  );

  const extraImages: SpeciesImportExtraImage[] = [];

  sortedImages.forEach((img, index) => {
    const rawWithoutExt = stripImageExtension(img.fileName);
    const stem = normalizeScientificNameKey(rawWithoutExt);
    const matchedTarget = findMatchForImage(
      img,
      rawWithoutExt,
      candidatesByFullLength,
      candidatesByTaxonLength
    );

    const sizeLabel = formatFileSizeLabel(img.sizeBytes);

    if (matchedTarget) {
      const candidateImage: SpeciesImportImageCandidate = {
        id: `matched-img-${index}-${matchedTarget.id}`,
        fileName: img.fileName,
        previewUrl: img.previewUrl,
        isPrimary: matchedTarget.images.length === 0,
        sizeLabel,
        normalizedStem: stem,
        file: img.file,
      };
      matchedTarget.images.push(candidateImage);
    } else {
      extraImages.push({
        id: `extra-img-${index}`,
        fileName: img.fileName,
        normalizedStem: stem,
        previewUrl: img.previewUrl,
        sizeLabel,
        file: img.file,
      });
    }
  });

  return {
    matchedItems: clonedItems.filter((item) => item.images.length > 0),
    dataOnlyItems: clonedItems.filter((item) => item.images.length === 0),
    extraImages,
  };
}
