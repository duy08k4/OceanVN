import React from "react";
import type { AboutPageData } from "@/src/types";
import { DEFAULT_ABOUT_DATA } from "./aboutData";
import AboutIntroSection from "./components/AboutIntroSection";
import TeamMembersGrid from "./components/TeamMembersGrid";

interface AboutPageProps {
  data?: AboutPageData;
}

export default function AboutPage({ data = DEFAULT_ABOUT_DATA }: AboutPageProps) {
  return (
    <div className="bg-background text-foreground">
      <AboutIntroSection
        data={{
          title: data.title,
          subtitle: data.subtitle,
          introParagraphs: data.introParagraphs,
          contactEmail: data.contactEmail,
          signature: data.signature,
        }}
      />
      <TeamMembersGrid title={data.membersTitle} members={data.members} />
    </div>
  );
}
