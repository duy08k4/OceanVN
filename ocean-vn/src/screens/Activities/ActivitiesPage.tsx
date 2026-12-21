"use client";

import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileSearch } from "lucide-react";
import {
  PublicErrorNotice,
  PublicUpdatingBadge,
} from "@/src/components/PublicSectionState";
import ScrollReveal from "@/src/components/ScrollReveal";
import { ACTIVITIES_PAGE_SIZE } from "@/src/config";
import { cn } from "@/src/lib/cn";
import { formatPublicErrorMessage } from "@/src/lib/errorMessages";
import type {
  ActivitySortOrder,
  ActivityTimeRange,
  ActivityTypeFilter,
} from "@/src/types";
import ActivitiesPagination from "./components/ActivitiesPagination";
import ActivitiesToolbar from "./components/ActivitiesToolbar";
import ActivityCard from "./components/ActivityCard";
import FeaturedActivityCard from "./components/FeaturedActivityCard";
import { fetchPublicPosts, PUBLIC_POSTS_QUERY_KEYS } from "./service";

const EMPTY_COUNTS_BY_TYPE: Record<ActivityTypeFilter, number> = {
  all: 0,
  news: 0,
  activity: 0,
  event: 0,
  announcement: 0,
  project: 0,
};

export default function ActivitiesPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [postType, setPostType] = useState<ActivityTypeFilter>("all");
  const [timeRange, setTimeRange] = useState<ActivityTimeRange>("all");
  const [sort, setSort] = useState<ActivitySortOrder>("desc");
  const [page, setPage] = useState(1);
  const listTopRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listParams = {
    page,
    limit: ACTIVITIES_PAGE_SIZE,
    search: debouncedSearch || undefined,
    post_type: postType,
    time_range: timeRange,
    sort,
  };

  const postsQuery = useQuery({
    queryKey: PUBLIC_POSTS_QUERY_KEYS.list(listParams),
    queryFn: () => fetchPublicPosts(listParams),
    placeholderData: (prev) => prev,
    retry: 1,
  });

  const items = postsQuery.data?.items ?? [];
  const total = postsQuery.data?.total ?? 0;
  const totalPages = postsQuery.data?.total_pages ?? 1;
  const safePage = postsQuery.data?.page ?? page;
  const countsByType = postsQuery.data?.counts_by_type ?? EMPTY_COUNTS_BY_TYPE;
  const postsErrorMessage = postsQuery.isError
    ? formatPublicErrorMessage(postsQuery.error, "danh sách hoạt động")
    : null;

  useEffect(() => {
    if (postsQuery.isError && !postsQuery.isFetching && postsErrorMessage) {
      toast.error(postsErrorMessage, { id: "public-posts-load-error" });
    }
  }, [postsQuery.isError, postsQuery.isFetching, postsErrorMessage]);

  const appliedQuery = debouncedSearch;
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
    setDebouncedSearch("");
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
              className="motion-enter-up text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Hoạt động &amp; Tin tức
            </h1>
            <p
              style={{ "--m-delay": "110ms" } as React.CSSProperties}
              className="motion-enter-up mt-2 text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base"
            >
              Cập nhật các đợt khảo sát thực địa, tin tức sinh học biển, sự kiện
              cộng đồng, thông báo dữ liệu và các dự án bảo tồn do SVBVN thực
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
        <div
          style={{ "--m-delay": "180ms" } as React.CSSProperties}
          className="motion-enter-up"
        >
          <ActivitiesToolbar
          searchInput={searchInput}
          onSearchInputChange={(value) => {
            setSearchInput(value);
            setPage(1);
          }}
          onSearchSubmit={(e) => {
            e.preventDefault();
            setDebouncedSearch(searchInput.trim());
            setPage(1);
          }}
          onClearSearch={() => {
            setSearchInput("");
            setDebouncedSearch("");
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
        </div>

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
          {postsQuery.isFetching && !postsQuery.isPending && (
            <PublicUpdatingBadge label="Đang tải bài viết..." />
          )}
        </div>

        {/* Nội dung danh sách */}
        {postsQuery.isPending ? (
          <div className="mt-8 space-y-5">
            <PublicUpdatingBadge label="Đang tải danh sách bài viết..." />
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-3">
                  <div className="aspect-[16/10] w-full animate-pulse rounded-xl bg-surface-muted" />
                  <div className="h-3.5 w-24 animate-pulse rounded bg-surface-muted" />
                  <div className="h-5 w-4/5 animate-pulse rounded bg-surface-muted" />
                  <div className="h-4 w-full animate-pulse rounded bg-surface-muted" />
                </div>
              ))}
            </div>
          </div>
        ) : postsQuery.isError && items.length === 0 ? (
          <PublicErrorNotice
            className="mt-10"
            title="Không thể tải danh sách hoạt động"
            message={
              postsErrorMessage ??
              "Kết nối tới máy chủ đang gián đoạn. Vui lòng thử lại sau."
            }
            isRetrying={postsQuery.isFetching}
            onRetry={() => void postsQuery.refetch()}
          />
        ) : items.length === 0 ? (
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
                className="motion-btn mt-5 inline-flex items-center rounded-md bg-brand-sky px-4 py-2 text-sm font-semibold text-white hover:bg-brand-sky-dark"
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div key={safePage} className="mt-8 space-y-6">
            {postsQuery.isError && postsErrorMessage && (
              <PublicErrorNotice
                compact
                title="Không thể cập nhật danh sách mới"
                message={postsErrorMessage}
                isRetrying={postsQuery.isFetching}
                onRetry={() => void postsQuery.refetch()}
              />
            )}
            <div
              className={cn(
                "transition-opacity duration-150",
                postsQuery.isFetching && !postsQuery.isPending && "pointer-events-none opacity-60"
              )}
            >
            {featuredPost && (
              <ScrollReveal distance="lg" delayMs={80}>
                <FeaturedActivityCard post={featuredPost} />
              </ScrollReveal>
            )}

            {gridPosts.length > 0 && (
              <div
                className={
                  featuredPost
                    ? "mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"
                    : "grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"
                }
              >
                {gridPosts.map((post, idx) => (
                  <ScrollReveal
                    key={post.id}
                    delayMs={(idx % 3) * 110}
                    distance="lg"
                    className="flex flex-col"
                  >
                    <ActivityCard post={post} />
                  </ScrollReveal>
                ))}
              </div>
            )}

            <ActivitiesPagination
              page={safePage}
              pageSize={ACTIVITIES_PAGE_SIZE}
              total={total}
              totalPages={totalPages}
              onPageChange={handlePageChange}
            />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
