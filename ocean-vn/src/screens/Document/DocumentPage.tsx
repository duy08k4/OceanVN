"use client";

import React, { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { BookOpen } from "lucide-react";
import Pagination from "@/src/components/Pagination";
import {
  PublicErrorNotice,
  PublicUpdatingBadge,
} from "@/src/components/PublicSectionState";
import ScrollReveal from "@/src/components/ScrollReveal";
import ScrollToTopButton from "@/src/components/ScrollToTopButton";
import { DOCUMENTS_PAGE_SIZE } from "@/src/config";
import { cn } from "@/src/lib/cn";
import { formatPublicErrorMessage } from "@/src/lib/errorMessages";
import type { DocumentSortOption, DocumentYearPeriod } from "@/src/types";
import DocumentCard from "./components/DocumentCard";
import DocumentToolbar from "./components/DocumentToolbar";
import {
  fetchPublicDocumentLocalities,
  fetchPublicDocuments,
  PUBLIC_DOCUMENTS_QUERY_KEYS,
} from "./service";

export default function DocumentPage() {
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [localityFilter, setLocalityFilter] = useState("all");
  const [yearPeriod, setYearPeriod] = useState<DocumentYearPeriod>("all");
  const [sort, setSort] = useState<DocumentSortOption>("year-desc");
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
    limit: DOCUMENTS_PAGE_SIZE,
    search: debouncedSearch || undefined,
    locality: localityFilter,
    year_period: yearPeriod,
    sort,
  };

  const documentsQuery = useQuery({
    queryKey: PUBLIC_DOCUMENTS_QUERY_KEYS.list(listParams),
    queryFn: () => fetchPublicDocuments(listParams),
    placeholderData: (prev) => prev,
    retry: 1,
  });

  const localitiesQuery = useQuery({
    queryKey: PUBLIC_DOCUMENTS_QUERY_KEYS.localities,
    queryFn: fetchPublicDocumentLocalities,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const paginatedItems = documentsQuery.data?.items ?? [];
  const total = documentsQuery.data?.total ?? 0;
  const totalPages = documentsQuery.data?.total_pages ?? 1;
  const safePage = documentsQuery.data?.page ?? page;
  const localities = localitiesQuery.data ?? [];
  const documentsErrorMessage = documentsQuery.isError
    ? formatPublicErrorMessage(documentsQuery.error, "thư viện tài liệu")
    : null;

  useEffect(() => {
    if (
      documentsQuery.isError &&
      !documentsQuery.isFetching &&
      documentsErrorMessage
    ) {
      toast.error(documentsErrorMessage, { id: "public-documents-load-error" });
    }
  }, [
    documentsQuery.isError,
    documentsQuery.isFetching,
    documentsErrorMessage,
  ]);

  const appliedQuery = debouncedSearch;
  const hasActiveFilters =
    appliedQuery !== "" ||
    localityFilter !== "all" ||
    yearPeriod !== "all" ||
    sort !== "year-desc";

  function handleResetFilters() {
    setSearchInput("");
    setDebouncedSearch("");
    setLocalityFilter("all");
    setYearPeriod("all");
    setSort("year-desc");
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    listTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="bg-background text-foreground">
      {/* Header giới thiệu Thư viện tài liệu */}
      <section
        aria-labelledby="document-page-heading"
        className="border-b border-border bg-background py-10 sm:py-12"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl border-l-4 border-brand-steel pl-4">
            <h1
              id="document-page-heading"
              className="motion-enter-up text-balance text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
            >
              Tài liệu &amp; Thư viện khoa học biển
            </h1>
            <p
              style={{ "--m-delay": "110ms" } as React.CSSProperties}
              className="motion-enter-up mt-2 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base"
            >
              Kho sách chuyên khảo, báo cáo đa dạng sinh học và công trình
              nghiên cứu về vùng biển Việt&nbsp;Nam phục vụ học tập, tra cứu
              trích dẫn và bảo tồn thiên nhiên biển.
            </p>
          </div>
        </div>
      </section>

      {/* Thanh tìm kiếm/bộ lọc Sticky & Danh mục tài liệu */}
      <section
        ref={listTopRef}
        aria-label="Danh mục tài liệu khoa học biển"
        className="mx-auto max-w-7xl scroll-mt-[84px] space-y-6 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:pb-16"
      >
        <div
          style={{ "--m-delay": "180ms" } as React.CSSProperties}
          className="motion-enter-up"
        >
          <DocumentToolbar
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
          localityFilter={localityFilter}
          localities={localities}
          onLocalityFilterChange={(nextLocality) => {
            setLocalityFilter(nextLocality);
            setPage(1);
          }}
          yearPeriod={yearPeriod}
          onYearPeriodChange={(nextPeriod) => {
            setYearPeriod(nextPeriod);
            setPage(1);
          }}
          sort={sort}
          onSortChange={(nextSort) => {
            setSort(nextSort);
            setPage(1);
          }}
          hasActiveFilters={hasActiveFilters}
          onResetFilters={handleResetFilters}
        />
        </div>

        {/* Dòng trạng thái kết quả */}
        <div
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 text-xs text-foreground-muted"
        >
          <span>
            Tìm thấy{" "}
            <strong className="font-mono font-semibold text-foreground">
              {total}
            </strong>{" "}
            tài liệu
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

          <div className="flex items-center gap-2">
            {documentsQuery.isFetching && !documentsQuery.isPending && (
              <PublicUpdatingBadge label="Đang tải tài liệu..." />
            )}
            <span className="font-mono text-foreground-muted">
              Trang {safePage}/{totalPages} • Tối đa {DOCUMENTS_PAGE_SIZE} tài liệu/trang
            </span>
          </div>
        </div>

        {/* Danh sách tài liệu */}
        {documentsQuery.isPending ? (
          <div className="space-y-4">
            <PublicUpdatingBadge label="Đang tải thư viện tài liệu..." />
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-xl border border-border bg-background p-5"
                >
                  <div className="flex gap-2">
                    <div className="h-5 w-14 animate-pulse rounded bg-surface-muted" />
                    <div className="h-5 w-24 animate-pulse rounded bg-surface-muted" />
                  </div>
                  <div className="h-5 w-4/5 animate-pulse rounded bg-surface-muted" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-surface-muted" />
                  <div className="h-12 w-full animate-pulse rounded bg-surface-muted" />
                </div>
              ))}
            </div>
          </div>
        ) : documentsQuery.isError && paginatedItems.length === 0 ? (
          <PublicErrorNotice
            title="Không thể tải danh mục tài liệu"
            message={
              documentsErrorMessage ??
              "Kết nối tới máy chủ đang gián đoạn. Vui lòng thử lại sau."
            }
            isRetrying={documentsQuery.isFetching}
            onRetry={() => void documentsQuery.refetch()}
          />
        ) : total === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface px-6 py-16 text-center">
            <BookOpen
              className="h-10 w-10 text-foreground-subtle"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-semibold text-foreground">
              Không tìm thấy tài liệu phù hợp
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-foreground-muted">
              Thử thay đổi từ khóa tìm kiếm, vùng nghiên cứu hoặc mở rộng mốc
              năm phát hành.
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
          <div key={safePage} className="space-y-4">
            {documentsQuery.isError && documentsErrorMessage && (
              <PublicErrorNotice
                compact
                title="Không thể cập nhật dữ liệu mới"
                message={documentsErrorMessage}
                isRetrying={documentsQuery.isFetching}
                onRetry={() => void documentsQuery.refetch()}
              />
            )}
            <div
              className={cn(
                "grid grid-cols-1 gap-5 transition-opacity duration-150 lg:grid-cols-2",
                documentsQuery.isFetching && !documentsQuery.isPending && "pointer-events-none opacity-60"
              )}
            >
              {paginatedItems.map((doc, idx) => (
                <ScrollReveal
                  key={doc.id}
                  delayMs={(idx % 2) * 115}
                  distance="lg"
                  className="flex flex-col"
                >
                  <DocumentCard doc={doc} />
                </ScrollReveal>
              ))}
            </div>

            <Pagination
              page={safePage}
              pageSize={DOCUMENTS_PAGE_SIZE}
              total={total}
              totalPages={totalPages}
              itemLabel="tài liệu"
              ariaLabel="Phân trang thư viện tài liệu"
              onPageChange={handlePageChange}
            />
          </div>
        )}
      </section>

      <ScrollToTopButton className="fixed right-4 bottom-5 z-40 sm:right-6 sm:bottom-6" />
    </div>
  );
}
