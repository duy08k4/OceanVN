export interface TeamMember {
  id: string;
  name: string;
  affiliation: string;
  avatarUrl?: string;
  description?: string;
}

export interface AboutPageData {
  title: string;
  subtitle: string;
  introParagraphs: string[];
  contactEmail?: string;
  signature?: string;
  membersTitle: string;
  members: TeamMember[];
  contributorsTitle?: string;
  contributors?: TeamMember[];
}
