export type OverviewStatIcon = "species" | "datasets" | "books" | "articles";

export interface HomeBannerSlide {
  id: string;
  imageUrl?: string;
  imageAlt: string;
  photoCredit?: string;
}

export interface HomeBannerData {
  eyebrow?: string;
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  ctaLabel: string;
  ctaHref: string;
  slides: HomeBannerSlide[];
}

export interface OverviewStatItem {
  id: string;
  value: string;
  label: string;
  description: string;
  icon: OverviewStatIcon;
}

export interface ForewordData {
  eyebrow: string;
  title: string;
  paragraphs: string[];
  highlights?: string[];
  closingNote?: string;
  signature: string;
  ctaLabel: string;
  ctaHref: string;
}

export type EditorialKind = "news" | "article";

export interface EditorialItem {
  id: string;
  kind: EditorialKind;
  title: string;
  summary: string;
  category: string;
  publishedAt: string;
  href: string;
  imageUrl?: string;
  imageAlt?: string;
  metaLabel?: string;
}

export interface SupportingOrganization {
  id: string;
  name: string;
  shortName: string;
  role: string;
  websiteUrl: string;
  logoUrl?: string;
}

export interface HomePageData {
  banner: HomeBannerData;
  stats: OverviewStatItem[];
  foreword: ForewordData;
  news: EditorialItem[];
  articles: EditorialItem[];
  partners: SupportingOrganization[];
}
