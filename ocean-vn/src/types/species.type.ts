/**
 * Ký hiệu mức độ đe dọa theo chuẩn IUCN Red List.
 */
export type ThreatenedSymbol =
  | "NE"
  | "DD"
  | "LC"
  | "NT"
  | "VU"
  | "EN"
  | "CR"
  | "EW"
  | "EX";

/**
 * Cấu hình hiển thị cho từng bậc trong thang mức độ đe dọa IUCN.
 */
export interface ThreatenedSpeciesLevel {
  level: string;
  color: string;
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
  created_at: string;
  updated_at: string;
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
  created_at: string;
  updated_at: string;
}

/**
 * Tài liệu tham khảo của loài (`references`).
 */
export interface SpeciesReference {
  id: string;
  species_id: string;
  path: string;
  created_at: string;
  updated_at: string;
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
  created_at: string;
  updated_at: string;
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
  threatened_symbol: ThreatenedSymbol;
  impact: string | null;
  description: string | null;
  characteristic: string | null;
  habitat?: string | null;
  vietnam_distribution?: string | null;
  global_distribution?: string | null;
  created_at: string;
  updated_at: string;
  common_names: SpeciesCommonName[];
  coordinates: SpeciesCoordinate[];
  references: SpeciesReference[];
  thumbnails: SpeciesThumbnail[];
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
