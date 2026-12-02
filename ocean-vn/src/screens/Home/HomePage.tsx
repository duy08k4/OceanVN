import React from "react";
import type { HomePageData } from "@/src/types";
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

export default function HomePage({ data = DEFAULT_HOME_DATA }: HomePageProps) {
  return (
    <div className="bg-background text-foreground">
      {/* 1. Banner chuyển slide + Hộp kính tìm kiếm */}
      <HeroBannerSection banner={data.banner} />

      {/* 2. Dải số liệu tổng quan */}
      <OverviewStatsSection stats={data.stats} />

      {/* 3. Lời ngỏ */}
      <ForewordSection foreword={data.foreword} />

      {/* 4a. Hoạt động & Tin mới (1 nổi bật + danh sách) */}
      <NewsSection items={data.news} />

      {/* 4b. Ghi chép & Kiến thức biển (lưới 3 cột) */}
      <ArticlesSection items={data.articles} />

      {/* 5. Những nhà tài trợ & đồng hành */}
      <PartnersSection partners={data.partners} />
    </div>
  );
}
