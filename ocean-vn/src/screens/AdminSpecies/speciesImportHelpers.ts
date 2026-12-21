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

export function normalizeScientificNameKey(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/\u00A0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeImageStem(fileName: string): string {
  const baseName = fileName.split(/[\\/]/).pop() ?? fileName;
  const stem = baseName.replace(/\.[^.]+$/, "");
  return normalizeScientificNameKey(stem);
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

export async function parseSpeciesSpreadsheetFile(
  file: File,
  validThreatenedCodes?: string[]
): Promise<SpeciesImportParseResult> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith(".xlsx")) {
    const { readSheet } = await import("read-excel-file/browser");
    const rows = await readSheet(file);
    return parseSpeciesSheetRows(rows, validThreatenedCodes);
  }

  if (lowerName.endsWith(".csv")) {
    const text = await file.text();
    return parseSpeciesSheetRows(parseCsvRows(text), validThreatenedCodes);
  }

  if (lowerName.endsWith(".xls")) {
    throw new Error(
      "Định dạng .xls cũ chưa được hỗ trợ trực tiếp trên trình duyệt. Vui lòng lưu file sang .xlsx hoặc .csv."
    );
  }

  throw new Error("Vui lòng chọn file dữ liệu loài định dạng .xlsx hoặc .csv.");
}

function isMatchBoundary(nextChar: string | undefined, key: string): boolean {
  if (nextChar === undefined) return true;
  if (key.endsWith(")")) return true;
  return /[\s_.\-(\[,/]/.test(nextChar);
}

/**
 * So khớp danh sách ảnh với danh sách loài theo nguyên tắc:
 * `<tên khoa học đầy đủ của loài> + <phần mở rộng tùy ý>`.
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

  const sortedCandidates = [...clonedItems]
    .filter((item) => item.normalizedKey.length > 0)
    .sort((a, b) => b.normalizedKey.length - a.normalizedKey.length);

  const sortedImages = [...imageFiles].sort((a, b) =>
    (a.relativePath ?? a.fileName).localeCompare(
      b.relativePath ?? b.fileName,
      undefined,
      { numeric: true, sensitivity: "base" }
    )
  );

  const extraImages: SpeciesImportExtraImage[] = [];

  sortedImages.forEach((img, index) => {
    const stem = normalizeImageStem(img.fileName);
    const matchedTarget = sortedCandidates.find((candidate) => {
      if (stem === candidate.normalizedKey) return true;
      if (!stem.startsWith(candidate.normalizedKey)) return false;
      return isMatchBoundary(stem[candidate.normalizedKey.length], candidate.normalizedKey);
    });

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
