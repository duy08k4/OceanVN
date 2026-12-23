export type UserRole =
  | "lead_developer"
  | "superadmin"
  | "developer"
  | "operator"
  | "member"
  | "user";

export type CreatableUserRole = Exclude<UserRole, "lead_developer">;

export type AccountStatus = "pending_verification" | "active" | "blocked";

export type UserSex = "male" | "female" | "other";

export interface AdminUserListItem {
  id: string;
  name: string;
  email: string | null;
  role: UserRole | null;
  account_status: AccountStatus | null;
  permission_group_name: string | null;
  last_login_at: string | null;
  created_at: string;
}

export interface AdminUser {
  id: string;
  account_id: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  sex: UserSex | null;
  role: UserRole | null;
  avatar_media_id?: string | null;
  account_status: AccountStatus | null;
  email_verified_at?: string | null;
  phone_verified_at?: string | null;
  last_login_at: string | null;
  failed_login_attempts?: number;
  locked_until?: string | null;
  permission_group_id: string | null;
  permission_group_name: string | null;
  direct_permissions: string[];
  created_at: string;
  updated_at: string;
}

export type PermissionModuleGroup =
  | "org"
  | "species"
  | "documents"
  | "posts"
  | "users"
  | "audit"
  | "media";

export interface PermissionDefinition {
  code: string;
  group: PermissionModuleGroup;
  description: string;
}

export interface PermissionGroup {
  id: string;
  group_name: string;
  description: string | null;
  permissions: string[];
}

export interface AuditLogListItem {
  id: string;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  target_table: string;
  target_id: string;
  ip_address: string | null;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  account_id: string | null;
  user_id: string | null;
  actor_name: string | null;
  actor_email: string | null;
  action: string;
  target_table: string;
  target_id: string;
  before_state: Record<string, unknown> | null;
  after_state: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface OrganizationInfo {
  id: string;
  name: string;
  foreword: string | null;
  introduction: string | null;
}

export interface OrgPersonItem {
  id: string;
  name: string;
  thumbnail: string | null;
  cloudinary_public_id?: string | null;
  affiliation: string | null;
  description: string | null;
}

export interface OrgPartnerItem {
  id: string;
  name: string;
  logo_url: string;
  cloudinary_public_id?: string | null;
  website_url: string;
}

export type SpeciesImportMatchGroup = "matched" | "data_only" | "extra_image";

export interface SpeciesImportCoordinate {
  latitude: number;
  longitude: number;
}

export interface SpeciesImportRowIssue {
  rowNumber: number;
  message: string;
}

export interface SpeciesImportImageCandidate {
  id: string;
  fileName: string;
  previewUrl: string;
  isPrimary: boolean;
  sizeLabel: string;
  normalizedStem?: string;
  file?: File;
}

export interface SpeciesImportPreviewItem {
  id: string;
  rowNumber: number;
  sourceRows: number[];
  species: string;
  normalizedKey: string;
  group: string | null;
  phylum: string | null;
  class: string | null;
  order: string | null;
  family: string | null;
  genus: string | null;
  threatened_symbol: string | null;
  impact: string | null;
  description: string | null;
  characteristic: string | null;
  habitat: string | null;
  vietnam_distribution: string | null;
  global_distribution: string | null;
  common_names: string[];
  coordinates: SpeciesImportCoordinate[];
  references: string[];
  issues: string[];
  images: SpeciesImportImageCandidate[];
}

export interface SpeciesImportExtraImage {
  id: string;
  fileName: string;
  normalizedStem: string;
  previewUrl: string;
  sizeLabel: string;
  file?: File;
}

export interface SpeciesImportParseResult {
  items: SpeciesImportPreviewItem[];
  totalDataRows: number;
  warnings: SpeciesImportRowIssue[];
}

export interface SpeciesImportMatchResult {
  matchedItems: SpeciesImportPreviewItem[];
  dataOnlyItems: SpeciesImportPreviewItem[];
  extraImages: SpeciesImportExtraImage[];
}
