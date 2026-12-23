/**
 * Ký hiệu mức độ đe dọa theo danh mục IUCN (quản trị được trong `threatened_levels`).
 */
export type ThreatenedSymbol = string;

/**
 * Bản ghi mức độ đe dọa IUCN trả về từ bảng `threatened_levels`.
 */
export interface ThreatenedLevelRecord {
  id: string;
  level: number | null;
  hex_color: string | null;
  threatened_code: string;
  label: string | null;
}

/**
 * Cấu hình hiển thị cho từng bậc trong thang mức độ đe dọa IUCN.
 */
export interface ThreatenedSpeciesLevel {
  id?: string;
  level: string;
  color?: string;
  hex: string;
  code: ThreatenedSymbol;
  label: string;
}

/**
 * Tên gọi phổ thông / địa phương của loài (`common_names`).
 */
export interface SpeciesCommonName {
  id: string;
  species_id: string;
  name: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Tọa độ ghi nhận phân bố của loài (`species_coordinates`).
 */
export interface SpeciesCoordinate {
  id: string;
  species_id: string;
  latitude: number;
  longitude: number;
  location_name?: string | null;
  created_at?: string;
  updated_at?: string;
}

/**
 * Tài liệu tham khảo của loài (`references`).
 */
export interface SpeciesReference {
  id: string;
  species_id: string;
  path: string;
  created_at?: string;
  updated_at?: string;
}

/**
 * Hình ảnh thu nhỏ / đại diện của loài (`species_thumbnails`).
 */
export interface SpeciesThumbnail {
  id: string;
  species_id: string;
  description: string | null;
  thumbnail: string;
  is_primary: boolean;
  cloudinary_public_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SpeciesListCounts {
  common_names: number;
  coordinates: number;
  references: number;
  thumbnails: number;
}

/**
 * Dữ liệu danh sách rút gọn từ `GET /species` (public `view=card` hoặc admin `view=admin`).
 */
export interface SpeciesListItem {
  id: string;
  group: string | null;
  family: string | null;
  genus: string | null;
  species: string | null;
  threatened_symbol: ThreatenedSymbol | null;
  common_names: SpeciesCommonName[];
  thumbnails: SpeciesThumbnail[];
  counts?: SpeciesListCounts;
}

export type SpeciesTaxonomyRank =
  | "phylum"
  | "class"
  | "order"
  | "family"
  | "genus";

export type SpeciesTaxonomyCounts = Partial<
  Record<SpeciesTaxonomyRank, number | null>
>;

export type SpeciesTaxonomyFilters = Partial<
  Record<SpeciesTaxonomyRank, string>
>;

export interface SpeciesSummary {
  species_total: number;
  coordinates_total: number;
  mapped_species_total: number;
}

/**
 * Tên gọi phổ thông tối giản cho bản đồ (`GET /species/map`).
 */
export interface SpeciesMapCommonName {
  name: string;
}

/**
 * Tọa độ tối giản cho bản đồ (`GET /species/map`).
 */
export interface SpeciesMapCoordinate {
  latitude: number;
  longitude: number;
}

/**
 * Ảnh đại diện tối giản cho bản đồ (`GET /species/map`, tối đa 1 ảnh/loài).
 */
export interface SpeciesMapThumbnail {
  thumbnail: string;
}

/**
 * Dữ liệu rút gọn cho chế độ bản đồ phân bố (`GET /species/map`),
 * chỉ giữ các trường thực sự hiển thị/lọc trên bản đồ để tối ưu băng thông mobile.
 */
export interface SpeciesMapItem {
  id: string;
  group: string | null;
  family: string | null;
  genus: string | null;
  species: string | null;
  threatened_symbol: ThreatenedSymbol | null;
  common_names: SpeciesMapCommonName[];
  coordinates: SpeciesMapCoordinate[];
  thumbnails: SpeciesMapThumbnail[];
}

/**
 * Bản ghi loài sinh vật biển (`species`) kèm các bảng quan hệ.
 */
export interface Species {
  id: string;
  group: string | null;
  phylum: string | null;
  class: string | null;
  order: string | null;
  family: string | null;
  genus: string | null;
  species: string | null;
  threatened_symbol: ThreatenedSymbol | null;
  common_names: SpeciesCommonName[];
  coordinates: SpeciesCoordinate[];
  thumbnails: SpeciesThumbnail[];
  impact: string | null;
  description: string | null;
  characteristic: string | null;
  habitat?: string | null;
  vietnam_distribution?: string | null;
  global_distribution?: string | null;
  created_at?: string;
  updated_at?: string;
  references: SpeciesReference[];
  taxonomy_counts?: SpeciesTaxonomyCounts | null;
}

export type SpeciesThreatenedFilter = "all" | ThreatenedSymbol;

export type SpeciesMobileColumns = 1 | 2 | 4 | 5;

export interface SpeciesMobileLayoutOption {
  columns: SpeciesMobileColumns;
  shortLabel: string;
  label: string;
  imageOnly: boolean;
}

export interface SpeciesFilterOption {
  value: string;
  label: string;
}

export interface VietnamMapLabel {
  id: string;
  name: string;
  sublabel?: string;
  longitude: number;
  latitude: number;
  kind: "archipelago" | "sea";
}
