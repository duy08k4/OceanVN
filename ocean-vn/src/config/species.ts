import type {
  SpeciesFilterOption,
  SpeciesMobileLayoutOption,
  ThreatenedSpeciesLevel,
  ThreatenedSymbol,
  VietnamMapLabel,
} from "@/src/types";

export const SPECIES_PAGE_SIZE = 120;

export const SPECIES_MOBILE_LAYOUT_OPTIONS: SpeciesMobileLayoutOption[] = [
  {
    columns: 1,
    shortLabel: "1",
    label: "1 thẻ / dòng (đầy đủ thông tin)",
    imageOnly: false,
  },
  {
    columns: 2,
    shortLabel: "2",
    label: "2 thẻ / dòng (kèm thông tin)",
    imageOnly: false,
  },
  {
    columns: 4,
    shortLabel: "4 ảnh",
    label: "4 thẻ / dòng (chỉ hình ảnh)",
    imageOnly: true,
  },
  {
    columns: 5,
    shortLabel: "5 ảnh",
    label: "5 thẻ / dòng (chỉ hình ảnh)",
    imageOnly: true,
  },
];

/**
 * Thang 9 mức độ đe dọa theo chuẩn IUCN Red List.
 */
export const THREATENED_SPECIES_LEVELS: ThreatenedSpeciesLevel[] = [
  {
    level: "0",
    color: "bg-[#FFFFFF]",
    hex: "#FFFFFF",
    code: "NE",
    label: "Chưa được đánh giá",
  },
  {
    level: "1",
    color: "bg-[#D1D1C6]",
    hex: "#D1D1C6",
    code: "DD",
    label: "Thiếu dữ liệu",
  },
  {
    level: "2",
    color: "bg-[#60C659]",
    hex: "#60C659",
    code: "LC",
    label: "Ít quan tâm",
  },
  {
    level: "3",
    color: "bg-[#CCE226]",
    hex: "#CCE226",
    code: "NT",
    label: "Sắp bị đe dọa",
  },
  {
    level: "4",
    color: "bg-[#F9E814]",
    hex: "#F9E814",
    code: "VU",
    label: "Sắp nguy cấp",
  },
  {
    level: "5",
    color: "bg-[#FC7F3F]",
    hex: "#FC7F3F",
    code: "EN",
    label: "Nguy cấp",
  },
  {
    level: "6",
    color: "bg-[#D81E05]",
    hex: "#D81E05",
    code: "CR",
    label: "Cực kỳ nguy cấp",
  },
  {
    level: "7",
    color: "bg-[#542344]",
    hex: "#542344",
    code: "EW",
    label: "Tuyệt chủng trong tự nhiên",
  },
  {
    level: "8",
    color: "bg-[#000000]",
    hex: "#000000",
    code: "EX",
    label: "Tuyệt chủng",
  },
];

export const THREATENED_SPECIES_MAP: Record<
  ThreatenedSymbol,
  ThreatenedSpeciesLevel
> = Object.fromEntries(
  THREATENED_SPECIES_LEVELS.map((item) => [item.code, item])
) as Record<ThreatenedSymbol, ThreatenedSpeciesLevel>;

/**
 * Các bộ lọc bổ sung đang chờ danh sách giá trị chính thức từ người dùng.
 * TODO: Cập nhật các giá trị bộ lọc chính thức khi hoàn thiện danh mục.
 */
export const SPECIES_GROUP_PLACEHOLDER_OPTIONS: SpeciesFilterOption[] = [
  { value: "all", label: "Tất cả nhóm loài (chờ cập nhật)" },
];

export const SPECIES_REGION_PLACEHOLDER_OPTIONS: SpeciesFilterOption[] = [
  { value: "all", label: "Tất cả vùng biển (chờ cập nhật)" },
];

/**
 * Cấu hình bản đồ vector OpenFreeMap Positron (miễn phí, không cần API key),
 * lọc bỏ toàn bộ nhãn bên thứ 3 và chỉ gắn nhãn chủ quyền Việt Nam.
 */
export const VIETNAM_MARINE_MAP_CONFIG = {
  center: [109.8, 14.5] as [number, number],
  zoom: 4.8,
  minZoom: 2,
  maxZoom: 13,
  styleUrl: "https://tiles.openfreemap.org/styles/positron",
};

export const VIETNAM_SOVEREIGNTY_LABELS: VietnamMapLabel[] = [
  {
    id: "bien-dong",
    name: "BIỂN ĐÔNG",
    longitude: 113.4,
    latitude: 14.3,
    kind: "sea",
  },
  {
    id: "hoang-sa",
    name: "Quần đảo Hoàng Sa",
    sublabel: "Đà Nẵng, Việt Nam",
    longitude: 112.0,
    latitude: 16.5,
    kind: "archipelago",
  },
  {
    id: "truong-sa",
    name: "Quần đảo Trường Sa",
    sublabel: "Khánh Hòa, Việt Nam",
    longitude: 114.2,
    latitude: 10.1,
    kind: "archipelago",
  },
  {
    id: "vinh-bac-bo",
    name: "Vịnh Bắc Bộ",
    longitude: 107.6,
    latitude: 19.8,
    kind: "sea",
  },
];
