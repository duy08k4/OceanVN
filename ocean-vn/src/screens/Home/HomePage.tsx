"use client";

import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  fetchOrganizationInfo,
  fetchOrgPartners,
  ORG_QUERY_KEYS,
} from "@/src/screens/AdminOrg/service";
import type {
  ForewordData,
  HomePageData,
  OrgPartnerItem,
  SupportingOrganization,
} from "@/src/types";
import ArticlesSection from "./components/ArticlesSection";
import ForewordSection from "./components/ForewordSection";
import HeroBannerSection from "./components/HeroBannerSection";
import NewsSection from "./components/NewsSection";
import OverviewStatsSection from "./components/OverviewStatsSection";
import PartnersSection from "./components/PartnersSection";
import { DEFAULT_HOME_DATA } from "./homeData";

interface HomePageProps {
  data?: HomePageData;
}

function splitOrgParagraphs(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function mapPartnerToSupportingOrg(
  partner: OrgPartnerItem
): SupportingOrganization {
  const initials = partner.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((word) => word[0] ?? "")
    .join("")
    .toUpperCase();

  return {
    id: partner.id,
    name: partner.name,
    shortName: initials || partner.name.slice(0, 4).toUpperCase(),
    role: "",
    websiteUrl: partner.website_url,
    logoUrl: partner.logo_url || undefined,
  };
}

export default function HomePage({ data = DEFAULT_HOME_DATA }: HomePageProps) {
  const orgQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.organization,
    queryFn: fetchOrganizationInfo,
    retry: 1,
  });

  const partnersQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.partners,
    queryFn: fetchOrgPartners,
    retry: 1,
  });

  const foreword = useMemo<ForewordData>(() => {
    const dynamicParagraphs = splitOrgParagraphs(orgQuery.data?.foreword);
    if (dynamicParagraphs.length === 0) return data.foreword;
    return {
      ...data.foreword,
      paragraphs: dynamicParagraphs,
      signature: orgQuery.data?.name?.trim() || data.foreword.signature,
    };
  }, [orgQuery.data, data.foreword]);

  const partners = useMemo<SupportingOrganization[]>(() => {
    if (partnersQuery.isSuccess) {
      return partnersQuery.data.map(mapPartnerToSupportingOrg);
    }
    if (partnersQuery.isError) {
      return data.partners;
    }
    return [];
  }, [
    partnersQuery.isSuccess,
    partnersQuery.isError,
    partnersQuery.data,
    data.partners,
  ]);

  return (
    <div className="bg-background text-foreground">
      {/* 1. Banner chuyển slide + Hộp kính tìm kiếm */}
      <HeroBannerSection banner={data.banner} />

      {/* 2. Dải số liệu tổng quan */}
      <OverviewStatsSection stats={data.stats} />

      {/* 3. Lời ngỏ */}
      <ForewordSection foreword={foreword} />

      {/* 4a. Hoạt động & Tin mới (1 nổi bật + danh sách) */}
      <NewsSection items={data.news} />

      {/* 4b. Ghi chép & Kiến thức biển (lưới 3 cột) */}
      <ArticlesSection items={data.articles} />

      {/* 5. Những nhà tài trợ & đồng hành */}
      <PartnersSection partners={partners} />
    </div>
  );
}
