"use client";

import React, { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatPublicErrorMessage } from "@/src/lib/errorMessages";
import {
  fetchOrganizationInfo,
  fetchOrgPartners,
  ORG_QUERY_KEYS,
} from "@/src/screens/AdminOrg/service";
import type {
  EditorialItem,
  ForewordData,
  HomePageData,
  OrgPartnerItem,
  OverviewStatItem,
  SupportingOrganization,
} from "@/src/types";
import ArticlesSection from "./components/ArticlesSection";
import ForewordSection from "./components/ForewordSection";
import HeroBannerSection from "./components/HeroBannerSection";
import NewsSection from "./components/NewsSection";
import OverviewStatsSection from "./components/OverviewStatsSection";
import PartnersSection from "./components/PartnersSection";
import { DEFAULT_HOME_DATA } from "./homeData";
import {
  fetchHomeEditorialPosts,
  fetchHomeSummaryStats,
  HOME_PUBLIC_QUERY_KEYS,
  mapPostToEditorialItem,
} from "./service";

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
    queryFn: () => fetchOrganizationInfo(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const partnersQuery = useQuery({
    queryKey: ORG_QUERY_KEYS.partners,
    queryFn: () => fetchOrgPartners(),
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const statsQuery = useQuery({
    queryKey: HOME_PUBLIC_QUERY_KEYS.stats,
    queryFn: fetchHomeSummaryStats,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const editorialPostsQuery = useQuery({
    queryKey: HOME_PUBLIC_QUERY_KEYS.editorialPosts,
    queryFn: fetchHomeEditorialPosts,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const stats = useMemo<OverviewStatItem[]>(() => {
    const live = statsQuery.data;
    const isPending = statsQuery.isPending;

    return [
      {
        id: "species-count",
        value: live
          ? live.speciesTotal.toLocaleString("vi-VN")
          : isPending
            ? "..."
            : "—",
        label: "Loài sinh vật biển",
        description:
          "Cung cấp thông tin các loài sinh vật biển, các loài nguy cấp và quý hiếm ở biển Việt Nam.",
        icon: "species",
      },
      {
        id: "biodiversity-datasets",
        value: live
          ? live.coordinatesTotal.toLocaleString("vi-VN")
          : isPending
            ? "..."
            : "—",
        label: "Điểm ghi nhận phân bố",
        description:
          "Hệ thống tọa độ ghi nhận phân bố thực địa của các loài trên vùng biển Việt Nam.",
        icon: "datasets",
      },
      {
        id: "marine-books",
        value: live
          ? live.documentsTotal.toLocaleString("vi-VN")
          : isPending
            ? "..."
            : "—",
        label: "Tài liệu khoa học",
        description:
          "Các sách chuyên khảo, báo cáo và công trình nghiên cứu về hệ sinh thái, bảo tồn biển.",
        icon: "books",
      },
      {
        id: "news-and-articles",
        value: live
          ? live.postsTotal.toLocaleString("vi-VN")
          : isPending
            ? "..."
            : "—",
        label: "Tin tức & bài viết",
        description:
          "Cập nhật các tin tức về sinh học sinh thái biển và là nơi chia sẻ các kiến thức về biển.",
        icon: "articles",
      },
    ];
  }, [statsQuery.data, statsQuery.isPending]);

  const foreword = useMemo<ForewordData>(() => {
    const dynamicParagraphs = splitOrgParagraphs(orgQuery.data?.foreword);
    if (dynamicParagraphs.length === 0) return data.foreword;
    return {
      ...data.foreword,
      paragraphs: dynamicParagraphs,
      signature: orgQuery.data?.name?.trim() || data.foreword.signature,
    };
  }, [orgQuery.data, data.foreword]);

  const { newsItems, articleItems } = useMemo<{
    newsItems: EditorialItem[];
    articleItems: EditorialItem[];
  }>(() => {
    if (!editorialPostsQuery.isSuccess) {
      return { newsItems: [], articleItems: [] };
    }

    const posts = editorialPostsQuery.data;
    const pickedNews = posts
      .filter((p) => p.post_type !== "project")
      .slice(0, 4);
    const newsFinal =
      pickedNews.length > 0 ? pickedNews : posts.slice(0, 4);
    const newsIds = new Set(newsFinal.map((p) => p.id));

    const remaining = posts.filter((p) => !newsIds.has(p.id));
    const pickedArticles = remaining.slice(0, 3);

    return {
      newsItems: newsFinal.map((p) => mapPostToEditorialItem(p, "news")),
      articleItems: pickedArticles.map((p) =>
        mapPostToEditorialItem(p, "article")
      ),
    };
  }, [editorialPostsQuery.isSuccess, editorialPostsQuery.data]);

  const partners = useMemo<SupportingOrganization[]>(() => {
    if (partnersQuery.isSuccess) {
      return partnersQuery.data.map(mapPartnerToSupportingOrg);
    }
    return [];
  }, [partnersQuery.isSuccess, partnersQuery.data]);

  return (
    <div className="bg-background text-foreground">
      {/* 1. Banner chuyển slide + Hộp kính tìm kiếm */}
      <HeroBannerSection banner={data.banner} />

      {/* 2. Dải số liệu tổng quan */}
      <OverviewStatsSection
        stats={stats}
        isLoading={statsQuery.isPending}
        isError={statsQuery.isError}
        errorMessage={
          statsQuery.isError
            ? formatPublicErrorMessage(statsQuery.error, "số liệu thống kê")
            : undefined
        }
        onRetry={() => void statsQuery.refetch()}
      />

      {/* 3. Lời ngỏ */}
      <ForewordSection foreword={foreword} />

      {/* 4a. Hoạt động & Tin mới (1 nổi bật + danh sách) */}
      <NewsSection
        items={newsItems}
        isLoading={editorialPostsQuery.isPending}
        isError={editorialPostsQuery.isError}
        errorMessage={
          editorialPostsQuery.isError
            ? formatPublicErrorMessage(editorialPostsQuery.error, "bài viết")
            : undefined
        }
        onRetry={() => void editorialPostsQuery.refetch()}
      />

      {/* 4b. Chia sẻ kiến thức (lưới 3 cột) */}
      <ArticlesSection
        items={articleItems}
        isLoading={editorialPostsQuery.isPending}
      />

      {/* 5. Những nhà tài trợ & đồng hành */}
      <PartnersSection
        partners={partners}
        isLoading={partnersQuery.isPending}
        isError={partnersQuery.isError}
        errorMessage={
          partnersQuery.isError
            ? formatPublicErrorMessage(partnersQuery.error, "đơn vị đồng hành")
            : undefined
        }
        onRetry={() => void partnersQuery.refetch()}
      />
    </div>
  );
}
