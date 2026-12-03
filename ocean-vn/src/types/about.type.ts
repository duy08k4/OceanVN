export interface TeamMember {
  id: string;
  name: string;
  affiliation: string;
  avatarUrl?: string;
}

export interface AboutPageData {
  title: string;
  subtitle: string;
  introParagraphs: string[];
  contactEmail?: string;
  signature?: string;
  membersTitle: string;
  members: TeamMember[];
}
