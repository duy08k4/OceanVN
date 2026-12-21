"use client";

import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { PublicErrorNotice } from "@/src/components/PublicSectionState";
import { formatPublicErrorMessage } from "@/src/lib/errorMessages";
import {
  fetchOrganizationInfo,
  fetchOrgContributors,
  fetchOrgMembers,
  ORG_QUERY_KEYS,
} from "@/src/screens/AdminOrg/service";
import type { AboutPageData, OrgPersonItem, TeamMember } from "@/src/types";
import { DEFAULT_ABOUT_DATA } from "./aboutData";
import AboutIntroSection from "./components/AboutIntroSection";
import ContributorsSection from "./components/ContributorsSection";
import TeamMembersGrid from "./components/TeamMembersGrid";

interface AboutPageProps {
  data?: AboutPageData;
}

function splitOrgParagraphs(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function mapPersonToTeamMember(item: OrgPersonItem): TeamMember {
  return {
    id: item.id,
    name: item.name,
    affiliation: item.affiliation ?? "",
    avatarUrl: item.thumbnail ?? undefined,
    description: item.description ?? undefined,
  };
}

export default function AboutPage({ data = DEFAULT_ABOUT_DATA }: AboutPageProps) {
  const orgQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.organization,
    queryFn: () => fetchOrganizationInfo(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const membersQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.members,
    queryFn: () => fetchOrgMembers(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const contributorsQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.contributors,
    queryFn: () => fetchOrgContributors(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const introParagraphs = useMemo(() => {
    const dynamic = splitOrgParagraphs(orgQuery.data?.introduction);
    return dynamic.length > 0 ? dynamic : data.introParagraphs;
  }, [orgQuery.data?.introduction, data.introParagraphs]);

  const subtitle = orgQuery.data?.name?.trim() || data.subtitle;

  const members = useMemo(() => {
    if (membersQuery.isSuccess) {
      return membersQuery.data.map(mapPersonToTeamMember);
    }
    return [];
  }, [membersQuery.isSuccess, membersQuery.data]);

  const contributors = useMemo(() => {
    if (contributorsQuery.isSuccess) {
      return contributorsQuery.data.map(mapPersonToTeamMember);
    }
    return [];
  }, [contributorsQuery.isSuccess, contributorsQuery.data]);

  return (
    <div className="bg-background text-foreground">
      <AboutIntroSection
        data={{
          title: data.title,
          subtitle,
          introParagraphs,
          contactEmail: data.contactEmail,
          signature: data.signature,
        }}
      />

      {membersQuery.isPending ? (
        <section className="bg-background py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                {data.membersTitle}
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-sky-dark" aria-hidden="true" />
                <span>Đang tải danh sách thành viên...</span>
              </span>
            </div>
            <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="space-y-3">
                  <div className="aspect-[4/5] w-full animate-pulse rounded-xl bg-surface-muted" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-surface-muted" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : membersQuery.isError ? (
        <section
          aria-labelledby="about-members-heading"
          className="bg-background py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
            <h2
              id="about-members-heading"
              className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
            >
              {data.membersTitle}
            </h2>
            <PublicErrorNotice
              compact
              title="Không thể tải danh sách thành viên nhóm"
              message={formatPublicErrorMessage(
                membersQuery.error,
                "danh sách thành viên"
              )}
              isRetrying={membersQuery.isFetching}
              onRetry={() => void membersQuery.refetch()}
            />
          </div>
        </section>
      ) : (
        <TeamMembersGrid
          sectionId="about-members-heading"
          title={data.membersTitle}
          countLabel="thành viên"
          members={members}
        />
      )}

      {contributorsQuery.isPending ? (
        <section
          aria-labelledby="about-contributors-heading"
          className="border-t border-border bg-surface/60 py-11 sm:py-14"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="about-contributors-heading"
                className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
              >
                {data.contributorsTitle ?? "Cá nhân đóng góp"}
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground-muted">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-brand-sky-dark" aria-hidden="true" />
                <span>Đang tải danh sách cá nhân đóng góp...</span>
              </span>
            </div>
            <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-background p-4"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="h-[68px] w-[56px] shrink-0 animate-pulse rounded-md bg-surface-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-4 w-2/3 animate-pulse rounded bg-surface-muted" />
                      <div className="h-3 w-1/2 animate-pulse rounded bg-surface-muted" />
                    </div>
                  </div>
                  <div className="mt-3.5 h-10 w-full animate-pulse rounded-lg bg-surface-muted" />
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : contributorsQuery.isError ? (
        <section
          aria-labelledby="about-contributors-heading"
          className="border-t border-border bg-surface/60 py-11 sm:py-14"
        >
          <div className="mx-auto max-w-7xl space-y-5 px-4 sm:px-6 lg:px-8">
            <h2
              id="about-contributors-heading"
              className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
            >
              {data.contributorsTitle ?? "Cá nhân đóng góp"}
            </h2>
            <PublicErrorNotice
              compact
              title="Không thể tải danh sách cá nhân đóng góp"
              message={formatPublicErrorMessage(
                contributorsQuery.error,
                "danh sách cá nhân đóng góp"
              )}
              isRetrying={contributorsQuery.isFetching}
              onRetry={() => void contributorsQuery.refetch()}
            />
          </div>
        </section>
      ) : contributors.length > 0 ? (
        <ContributorsSection
          sectionId="about-contributors-heading"
          title={data.contributorsTitle ?? "Cá nhân đóng góp"}
          countLabel="cá nhân đóng góp"
          contributors={contributors}
        />
      ) : null}
    </div>
  );
}
