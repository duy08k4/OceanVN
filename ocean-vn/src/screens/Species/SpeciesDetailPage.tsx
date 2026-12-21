import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Compass,
  MapPin,
} from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";
import { formatDateVi } from "@/src/lib/format";
import type { Species, SpeciesListItem, ThreatenedSpeciesLevel } from "@/src/types";
import {
  buildTaxonomicTrail,
  getPrimaryThumbnail,
  getScientificName,
  getSecondaryThumbnails,
  getTaxonomyRows,
} from "./speciesHelpers";
import ScientificName from "./components/ScientificName";
import SpeciesCard from "./components/SpeciesCard";
import SpeciesMediaGallery from "./components/SpeciesMediaGallery";
import ThreatenedLevelBar from "./components/ThreatenedLevelBar";

interface SpeciesDetailPageProps {
  species: Species;
  relatedSpecies: Array<Species | SpeciesListItem>;
  threatenedLevels?: ThreatenedSpeciesLevel[];
}

function isExternalUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim());
}

export default function SpeciesDetailPage({
  species,
  relatedSpecies,
  threatenedLevels,
}: SpeciesDetailPageProps) {
  const scientificName = getScientificName(species);
  const primaryThumb = getPrimaryThumbnail(species);
  const secondaryThumbs = getSecondaryThumbnails(species);
  const taxonomyRows = getTaxonomyRows(species);
  const taxonomicTrail = buildTaxonomicTrail(species);
  const trailByLabel = new Map(
    taxonomicTrail.map((item) => [item.rankLabel, item])
  );
  const updatedDate = formatDateVi(species.updated_at ?? null);

  return (
    <div className="bg-background text-foreground">
      <article className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        {/* Breadcrumb chuẩn SEO */}
        <nav
          aria-label="Đường dẫn trang"
          className="motion-enter-up flex flex-wrap items-center gap-1.5 text-xs text-foreground-muted sm:text-sm"
        >
          <Link href="/" className="transition-colors hover:text-brand-sky-dark">
            Trang chủ
          </Link>
          <ChevronRight
            className="h-3.5 w-3.5 text-foreground-subtle"
            aria-hidden="true"
          />
          <Link
            href="/species"
            className="transition-colors hover:text-brand-sky-dark"
          >
            Dữ liệu sinh vật
          </Link>
          <ChevronRight
            className="h-3.5 w-3.5 text-foreground-subtle"
            aria-hidden="true"
          />
          <span className="line-clamp-1 font-medium text-foreground">
            <ScientificName item={species} />
          </span>
        </nav>

        {/* Chuỗi phân cấp phân loại học (Taxonomic Breadcrumb) bấm để xem danh sách loài cùng bậc */}
        {taxonomicTrail.length > 0 && (
          <nav
            aria-label="Phân cấp phân loại học"
            style={{ "--m-delay": "90ms" } as React.CSSProperties}
            className="motion-enter-up mt-3 flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface px-3.5 py-2 text-xs text-foreground-secondary sm:text-sm"
          >
            <span className="mr-1 font-medium text-foreground-muted">
              Phân loại:
            </span>
            {taxonomicTrail.map((node, index) => (
              <React.Fragment key={`${node.rank}-${node.value}`}>
                {index > 0 && (
                  <ChevronRight
                    className="h-3.5 w-3.5 shrink-0 text-foreground-subtle"
                    aria-hidden="true"
                  />
                )}
                <span className="group/taxon relative inline-flex items-center">
                  <Link
                    href={node.href}
                    aria-label={node.tooltipText}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium text-foreground transition-colors hover:bg-brand-sky-soft hover:text-brand-sky-dark focus-visible:outline-2 focus-visible:outline-brand-sky"
                  >
                    {node.rank === "genus" ? (
                      <ScientificName
                        item={{ genus: null, species: node.value }}
                      />
                    ) : (
                      <span>{node.value}</span>
                    )}
                    {node.count !== null && (
                      <span className="font-mono text-[11px] text-foreground-muted group-hover/taxon:text-brand-sky-dark">
                        ({node.count})
                      </span>
                    )}
                  </Link>
                  <span
                    role="tooltip"
                    className={`pointer-events-none invisible absolute bottom-full z-40 mb-2 whitespace-nowrap rounded-md bg-foreground px-2.5 py-1 text-[11px] font-medium text-background opacity-0 shadow-md transition-all duration-150 group-hover/taxon:visible group-hover/taxon:opacity-100 group-focus-within/taxon:visible group-focus-within/taxon:opacity-100 ${
                      index === 0 ? "left-0" : "left-1/2 -translate-x-1/2"
                    }`}
                  >
                    {node.tooltipText}
                  </span>
                </span>
              </React.Fragment>
            ))}
          </nav>
        )}

        {/* Bố cục 2 cột: Ảnh & Mô tả sinh học bên trái | Định danh, Phân loại & Tọa độ bên phải */}
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Cột trái (7/12): Thư viện ảnh thực địa + Mô tả chi tiết */}
          <div className="space-y-8 lg:col-span-7">
            <SpeciesMediaGallery
              scientificName={scientificName}
              primaryThumbnail={primaryThumb}
              secondaryThumbnails={secondaryThumbs}
            />

            {species.description && (
              <ScrollReveal distance="sm">
                <section aria-labelledby="species-description-heading">
                  <h2
                    id="species-description-heading"
                    className="border-l-4 border-brand-sky pl-3 text-lg font-bold text-foreground sm:text-xl"
                  >
                    Mô tả tổng quan
                  </h2>
                  <p className="mt-3 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
                    {species.description}
                  </p>
                </section>
              </ScrollReveal>
            )}

            {species.characteristic && (
              <ScrollReveal distance="sm">
                <section aria-labelledby="species-characteristic-heading">
                  <h2
                    id="species-characteristic-heading"
                    className="border-l-4 border-brand-steel pl-3 text-lg font-bold text-foreground sm:text-xl"
                  >
                    Đặc điểm nhận dạng
                  </h2>
                  <p className="mt-3 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
                    {species.characteristic}
                  </p>
                </section>
              </ScrollReveal>
            )}

            {species.impact && (
              <ScrollReveal distance="sm">
                <section
                  aria-labelledby="species-impact-heading"
                  className="rounded-xl border border-brand-coral/25 bg-brand-coral-soft/60 p-4 sm:p-5"
                >
                  <h2
                    id="species-impact-heading"
                    className="flex items-center gap-2 text-base font-bold text-brand-coral-dark sm:text-lg"
                  >
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Tác động &amp; Mối đe dọa</span>
                  </h2>
                  <p className="mt-2 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary sm:text-base">
                    {species.impact}
                  </p>
                </section>
              </ScrollReveal>
            )}
          </div>

          {/* Cột phải (5/12): Tên khoa học, IUCN, Phân loại học, Tọa độ & Tài liệu tham khảo */}
          <aside
            style={{ "--m-delay": "220ms" } as React.CSSProperties}
            className="motion-enter-up space-y-6 lg:col-span-5"
          >
            <header className="rounded-xl border border-border bg-surface p-5">
              {species.group && (
                <span className="inline-flex items-center rounded border border-brand-sky/30 bg-brand-sky-soft px-2.5 py-0.5 text-xs font-semibold text-brand-sky-dark">
                  {species.group}
                </span>
              )}

              <h1 className="mt-3 text-balance font-sans text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
                <ScientificName item={species} />
              </h1>

              {species.common_names.length > 0 && (
                <div className="mt-2.5">
                  <p className="text-xs font-medium text-foreground-muted">
                    Tên thường gọi:
                  </p>
                  <p className="mt-0.5 text-base font-semibold text-foreground-secondary">
                    {species.common_names.map((cn) => cn.name).join(" • ")}
                  </p>
                </div>
              )}

              <div className="mt-4 border-t border-border pt-4">
                <p className="mb-2 text-xs font-semibold text-foreground">
                  Mức độ đe dọa theo chuẩn IUCN
                </p>
                <ThreatenedLevelBar
                  symbol={species.threatened_symbol}
                  levels={threatenedLevels}
                />
              </div>

              {updatedDate && (
                <p className="mt-4 border-t border-border pt-3 font-mono text-[11px] text-foreground-muted">
                  Cập nhật hồ sơ: {updatedDate}
                </p>
              )}
            </header>

            {/* Bảng phân loại học */}
            {taxonomyRows.length > 0 && (
              <section
                aria-labelledby="species-taxonomy-heading"
                className="rounded-xl border border-border bg-background p-5"
              >
                <h2
                  id="species-taxonomy-heading"
                  className="text-sm font-bold text-foreground sm:text-base"
                >
                  Hệ thống phân loại học
                </h2>
                <dl className="mt-3 divide-y divide-border text-sm">
                  {taxonomyRows.map((row) => {
                    const trailItem = trailByLabel.get(row.label);
                    const valueNode =
                      row.label === "Chi" ? (
                        <ScientificName
                          item={{ genus: null, species: row.value }}
                        />
                      ) : row.label === "Loài" ? (
                        <ScientificName item={{ ...species, genus: null }} />
                      ) : (
                        row.value
                      );

                    return (
                      <div
                        key={row.label}
                        className="flex items-center justify-between gap-4 py-2"
                      >
                        <dt className="text-xs font-medium text-foreground-muted">
                          {row.label}
                        </dt>
                        <dd
                          className={
                            row.label === "Chi" || row.label === "Loài"
                              ? "font-sans font-semibold text-foreground"
                              : "font-medium text-foreground"
                          }
                        >
                          {trailItem ? (
                            <Link
                              href={trailItem.href}
                              title={trailItem.tooltipText}
                              className="inline-flex items-center gap-1 underline-offset-4 transition-colors hover:text-brand-sky-dark hover:underline"
                            >
                              {valueNode}
                              {trailItem.count !== null && (
                                <span className="font-mono text-xs text-foreground-muted">
                                  ({trailItem.count})
                                </span>
                              )}
                            </Link>
                          ) : (
                            valueNode
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            )}

            {/* Tọa độ ghi nhận phân bố */}
            <section
              aria-labelledby="species-coordinates-heading"
              className="rounded-xl border border-border bg-background p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="species-coordinates-heading"
                  className="text-sm font-bold text-foreground sm:text-base"
                >
                  Tọa độ ghi nhận phân bố
                </h2>
                <span className="font-mono text-xs text-foreground-muted">
                  {species.coordinates.length} vị trí
                </span>
              </div>

              {species.coordinates.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {species.coordinates.map((coord, index) => (
                    <li
                      key={coord.id}
                      className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 font-mono text-xs text-foreground-secondary"
                    >
                      <span className="inline-flex items-center gap-2">
                        <MapPin
                          className="h-3.5 w-3.5 text-brand-sky-dark"
                          aria-hidden="true"
                        />
                        <span>Điểm #{index + 1}</span>
                      </span>
                      <span className="font-semibold text-foreground">
                        {coord.latitude.toFixed(4)}°N,{" "}
                        {coord.longitude.toFixed(4)}°E
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-foreground-muted">
                  Chưa có dữ liệu tọa độ ghi nhận cho loài này.
                </p>
              )}

              <Link
                href="/species/map"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-md border border-brand-sky/40 bg-brand-sky-soft px-4 py-2 text-xs font-semibold text-brand-sky-dark transition-colors hover:bg-brand-sky hover:text-white sm:text-sm"
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Xem trên bản đồ phân bố</span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </section>

            {/* Tài liệu tham khảo */}
            {species.references.length > 0 && (
              <section
                aria-labelledby="species-references-heading"
                className="rounded-xl border border-border bg-background p-5"
              >
                <h2
                  id="species-references-heading"
                  className="flex items-center gap-2 text-sm font-bold text-foreground sm:text-base"
                >
                  <BookOpen
                    className="h-4 w-4 text-brand-steel"
                    aria-hidden="true"
                  />
                  <span>Tài liệu tham khảo</span>
                </h2>
                <ul className="mt-3 space-y-2 text-xs sm:text-sm">
                  {species.references.map((ref) => {
                    const external = isExternalUrl(ref.path);
                    return (
                      <li
                        key={ref.id}
                        className="rounded-lg border border-border bg-surface px-3 py-2"
                      >
                        {external ? (
                          <a
                            href={ref.path}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-start gap-1.5 break-all font-medium text-brand-steel-dark transition-colors hover:text-brand-sky-dark"
                          >
                            <span>{ref.path}</span>
                            <ArrowUpRight
                              className="mt-0.5 h-3.5 w-3.5 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                        ) : (
                          <span className="text-foreground-secondary">
                            {ref.path}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </aside>
        </div>

        <div className="mt-10 border-t border-border pt-6">
          <Link
            href="/species"
            className="motion-btn group inline-flex items-center gap-2 rounded-md border border-border-strong bg-surface px-4 py-2 text-sm font-semibold text-foreground hover:border-brand-sky hover:bg-brand-sky-soft hover:text-brand-sky-dark"
          >
            <ArrowLeft
              className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
              aria-hidden="true"
            />
            <span>Quay lại danh sách sinh vật</span>
          </Link>
        </div>
      </article>

      {/* Loài liên quan */}
      {relatedSpecies.length > 0 && (
        <section
          aria-labelledby="related-species-heading"
          className="border-t border-border bg-surface py-12 sm:py-16"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <ScrollReveal
              distance="sm"
              className="flex items-baseline justify-between gap-4"
            >
              <h2
                id="related-species-heading"
                className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
              >
                Các loài sinh vật khác
              </h2>
              <Link
                href="/species"
                className="text-sm font-semibold text-brand-sky-dark transition-colors hover:text-brand-steel-dark"
              >
                Xem tất cả
              </Link>
            </ScrollReveal>

            <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {relatedSpecies.map((item, idx) => (
                <ScrollReveal
                  key={item.id}
                  delayMs={(idx % 4) * 105}
                  distance="lg"
                  className="flex flex-col"
                >
                  <SpeciesCard
                    item={item}
                    threatenedLevels={threatenedLevels}
                  />
                </ScrollReveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
