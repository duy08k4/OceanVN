export type ContributionFormKind = "media" | "document";

export interface ContributionQr {
  id: string;
  group_name: string;
  representative: string;
  account_number: string;
  bank_name: string;
  qr_url: string;
  cloudinary_public_id?: string | null;
  note: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContributionForm {
  id: string;
  kind: ContributionFormKind;
  title: string;
  form_url: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ContributionFormPresentation {
  description: string;
  note: string;
  ctaLabel: string;
}
