export type ContactChannelKind = "facebook" | "email" | "youtube";

export interface ContactChannelItem {
  id: string;
  kind: ContactChannelKind;
  name: string;
  handleOrValue: string;
  href: string;
  ctaLabel: string;
  description: string;
  priority: "primary" | "secondary" | "tertiary";
  badge?: string;
}

export interface ContactOrganizationLocation {
  organizationName: string;
  shortName: string;
  englishName: string;
  address: string;
  relationNote: string;
  latitude: number;
  longitude: number;
  zoom: number;
  googleMapsUrl: string;
}

export interface ContactPageData {
  title: string;
  subtitle: string;
  channels: ContactChannelItem[];
  location: ContactOrganizationLocation;
}
