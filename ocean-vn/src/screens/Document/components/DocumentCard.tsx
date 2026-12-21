"use client";

import React, { useState } from "react";
import {
  ArrowUpRight,
  ChevronDown,
  ChevronUp,
  MapPin,
  Users,
} from "lucide-react";
import { cn } from "@/src/lib/cn";
import type { DocumentItem } from "@/src/types";

interface DocumentCardProps {
  doc: DocumentItem;
}

const ABSTRACT_COLLAPSE_THRESHOLD = 210;

export default function DocumentCard({ doc }: DocumentCardProps) {
  const [expanded, setExpanded] = useState(false);

  const abstractText = doc.abstract?.trim() ?? "";
  const isLongAbstract = abstractText.length > ABSTRACT_COLLAPSE_THRESHOLD;

  return (
    <article className="motion-card group relative h-full rounded-xl border border-border bg-background p-5 hover:border-brand-sky/70 focus-within:border-brand-sky focus-within:ring-2 focus-within:ring-brand-sky/30">
      <div className="space-y-3">
        {/* Hàng nhãn metadata: Năm phát hành, Vùng nghiên cứu & biểu tượng mở liên kết */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {doc.release_year && (
              <span className="inline-flex items-center rounded border border-brand-sky/35 bg-brand-sky-soft px-2 py-0.5 font-mono text-xs font-bold text-brand-sky-dark">
                {doc.release_year}
              </span>
            )}

            {doc.locality && (
              <span className="inline-flex items-center gap-1 rounded border border-brand-steel/25 bg-brand-steel-soft px-2 py-0.5 text-xs font-medium text-brand-steel-dark">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{doc.locality}</span>
              </span>
            )}
          </div>

          <ArrowUpRight
            className="mt-0.5 h-4 w-4 shrink-0 text-foreground-subtle transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand-sky-dark"
            aria-hidden="true"
          />
        </div>

        {/* Tên tài liệu (stretched link phủ toàn bộ thẻ) */}
        <h2 className="text-pretty text-base font-bold leading-snug text-foreground sm:text-lg">
          <a
            href={doc.path}
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors group-hover:text-brand-sky-dark focus-visible:outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']"
          >
            {doc.name}
          </a>
        </h2>

        {/* Tác giả */}
        {doc.author && (
          <p className="flex items-start gap-2 text-xs font-medium text-brand-steel-dark sm:text-sm">
            <Users className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{doc.author}</span>
          </p>
        )}

        {/* Tóm tắt (Abstract) */}
        {abstractText && (
          <div>
            <p
              className={cn(
                "text-pretty text-justify text-xs leading-relaxed text-foreground-secondary sm:text-sm",
                !expanded && isLongAbstract && "line-clamp-3"
              )}
            >
              {abstractText}
            </p>

            {isLongAbstract && (
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="relative z-10 mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-sky-dark transition-colors hover:text-brand-steel-dark"
              >
                {expanded ? (
                  <>
                    <span>Thu gọn tóm tắt</span>
                    <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span>Xem đầy đủ tóm tắt</span>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
