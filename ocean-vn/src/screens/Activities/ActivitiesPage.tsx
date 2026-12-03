"use client";

import React, { useMemo, useRef, useState } from "react";
import { FileSearch } from "lucide-react";
import type {
  ActivitySortOrder,
  ActivityTimeRange,
  ActivityTypeFilter,
  Post,
} from "@/src/types";
import { MOCK_POSTS } from "./activitiesData";
import { isPublicPost } from "./activityUtils";
import ActivitiesPagination from "./components/ActivitiesPagination";
import ActivitiesToolbar from "./components/ActivitiesToolbar";
import ActivityCard from "./components/ActivityCard";
import FeaturedActivityCard from "./components/FeaturedActivityCard";

interface ActivitiesPageProps {
  posts?: Post[];
}

const PAGE_SIZE = 9;

function normalizeText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function getTimeThreshold(timeRange: ActivityTimeRange, nowMs: number): number | null {
  if (timeRange === "all") return null;
  if (timeRange === "year") {
    return new Date(new Date(nowMs).getFullYear(), 0, 1).getTime();
  }
  const daysMap: Record<Exclude<ActivityTimeRange, "all" | "year">, number> = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
  };
  return nowMs - daysMap[timeRange] * 24 * 60 * 60 * 1000;
}

export default function ActivitiesPage({
  posts = MOCK_POSTS,
}: ActivitiesPageProps) {
  const [searchInput, setSearchInput] = useState("");
  const [postType, setPostType] = useState<ActivityTypeFilter>("all");
  const [timeRange, setTimeRange] = useState<ActivityTimeRange>("all");
  const [sort, setSort] = useState<ActivitySortOrder>("desc");
  const [page, setPage] = useState(1);
  const [nowMs] = useState(() => Date.now());
  const listTopRef = useRef<HTMLDivElement | null>(null);

  const { items, total, totalPages, safePage, countsByType } = useMemo(() => {
    const normalizedQuery = normalizeText(searchInput);
    const thresholdMs = getTimeThreshold(timeRange, nowMs);

    const baseMatched = posts.filter((post) => {
      if (!isPublicPost(post)) return false;

      if (thresholdMs !== null && post.published_at) {
        const publishedMs = new Date(post.published_at).getTime();
        if (Number.isNaN(publishedMs) || publishedMs < thresholdMs) {
          return false;
        }
      }

      if (!normalizedQuery) return true;
      return [
        post.title,
        post.description ?? "",
        post.content ?? "",
        post.source_author ?? "",
      ].some((field) => normalizeText(field).includes(normalizedQuery));
    });

    const counts: Record<ActivityTypeFilter, number> = {
      all: baseMatched.length,
      news: 0,
      activity: 0,
      event: 0,
      announcement: 0,
      project: 0,
    };
    for (const post of baseMatched) {
      if (post.post_type !== "draft") {
        counts[post.post_type] += 1;
      }
    }

    const typeFiltered =
      postType === "all"
        ? baseMatched
        : baseMatched.filter((post) => post.post_type === postType);

    const sorted = [...typeFiltered].sort((a, b) => {
      const timeA = a.published_at ? new Date(a.published_at).getTime() : 0;
      const timeB = b.published_at ? new Date(b.published_at).getTime() : 0;
      return sort === "desc" ? timeB - timeA : timeA - timeB;
    });

    const computedTotal = sorted.length;
    const computedTotalPages = Math.max(1, Math.ceil(computedTotal / PAGE_SIZE));
    const currentPage = Math.min(Math.max(1, page), computedTotalPages);
    const startIndex = (currentPage - 1) * PAGE_SIZE;

    return {
      items: sorted.slice(startIndex, startIndex + PAGE_SIZE),
      total: computedTotal,
      totalPages: computedTotalPages,
      safePage: currentPage,
      countsByType: counts,
    };
  }, [nowMs, page, postType, posts, searchInput, sort, timeRange]);

  const appliedQuery = searchInput.trim();
  const hasActiveFilters =
    appliedQuery !== "" ||
    postType !== "all" ||
    timeRange !== "all" ||
    sort !== "desc";

  const showFeaturedLayout =
    !hasActiveFilters && safePage === 1 && items.length > 0;

  const featuredPost = showFeaturedLayout ? items[0] : null;
  const gridPosts = showFeaturedLayout ? items.slice(1) : items;

  function handleResetFilters() {
    setSearchInput("");
    setPostType("all");
    setTimeRange("all");
    setSort("desc");
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="bg-background text-foreground">
      {/* Header giới thiệu trang Hoạt động */}
      <section
        aria-labelledby="activities-page-heading"
        className="border-b border-border bg-background py-10 sm:py-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl border-l-4 border-brand-sky pl-4">
            <h1
              id="activities-page-heading"
              className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Hoạt động &amp; Tin tức
            </h1>
            <p className="mt-2 text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
              Cập nhật các đợt khảo sát thực địa, tin tức sinh học biển, sự kiện
              cộng đồng, thông báo dữ liệu và các dự án bảo tồn do OceanVN thực
              hiện hoặc tổng hợp từ nguồn khoa học uy tín.
            </p>
          </div>
        </div>
      </section>

      {/* Thanh tìm kiếm, bộ lọc & danh sách bài viết */}
      <section
        ref={listTopRef}
        aria-label="Danh sách hoạt động và bộ lọc"
        className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:pb-16"
      >
        <ActivitiesToolbar
          searchInput={searchInput}
          onSearchInputChange={(value) => {
            setSearchInput(value);
            setPage(1);
          }}
          onSearchSubmit={(e) => {
            e.preventDefault();
            setPage(1);
          }}
          onClearSearch={() => {
            setSearchInput("");
            setPage(1);
          }}
          postType={postType}
          onPostTypeChange={(nextType) => {
            setPostType(nextType);
            setPage(1);
          }}
          timeRange={timeRange}
          onTimeRangeChange={(nextRange) => {
            setTimeRange(nextRange);
            setPage(1);
          }}
          sort={sort}
          onSortToggle={() => {
            setSort((prev) => (prev === "desc" ? "asc" : "desc"));
            setPage(1);
          }}
          countsByType={countsByType}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
        />

        {/* Trạng thái kết quả */}
        <div
          aria-live="polite"
          className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-muted"
        >
          <span>
            Tìm thấy{" "}
            <strong className="font-mono font-semibold text-foreground">
              {total}
            </strong>{" "}
            bài viết
            {appliedQuery ? (
              <>
                {" "}
                cho từ khóa{" "}
                <span className="font-medium text-foreground">
                  &ldquo;{appliedQuery}&rdquo;
                </span>
              </>
            ) : null}
          </span>
        </div>

        {/* Nội dung danh sách */}
        {items.length === 0 ? (
          <div className="mt-10 flex flex-col items-center justify-center rounded-xl border border-border bg-surface px-6 py-16 text-center">
            <FileSearch
              className="h-10 w-10 text-foreground-subtle"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold text-foreground">
              Không tìm thấy bài viết phù hợp
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-foreground-muted">
              Thử thay đổi từ khóa tìm kiếm, chọn loại hoạt động khác hoặc mở
              rộng mốc thời gian đăng bài.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 inline-flex items-center rounded-md bg-brand-sky px-4 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-brand-sky-dark hover:text-white"
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8">
            {featuredPost && <FeaturedActivityCard post={featuredPost} />}

            {gridPosts.length > 0 && (
              <div
                className={
                  featuredPost
                    ? "mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"
                    : "grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"
                }
              >
                {gridPosts.map((post) => (
                  <ActivityCard key={post.id} post={post} />
                ))}
              </div>
            )}

            <ActivitiesPagination
              page={safePage}
              pageSize={PAGE_SIZE}
              total={total}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </section>
    </div>
  );
}
