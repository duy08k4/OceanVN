import React from "react";
import { Mail } from "lucide-react";
import type { AboutPageData } from "@/src/types";

interface AboutIntroSectionProps {
  data: Pick<
    AboutPageData,
    "title" | "subtitle" | "introParagraphs" | "contactEmail" | "signature"
  >;
}

export default function AboutIntroSection({ data }: AboutIntroSectionProps) {
  return (
    <section
      aria-labelledby="about-page-heading"
      className="border-b border-border bg-background py-12 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <h1
            id="about-page-heading"
            className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
          >
            {data.title}
          </h1>
          <p className="mt-2 text-sm font-medium text-brand-steel">
            {data.subtitle}
          </p>
        </div>

        <div className="mt-6 space-y-4">
          {data.introParagraphs.map((paragraph, index) => (
            <p
              key={index}
              className="text-justify text-base leading-relaxed text-foreground-secondary"
            >
              {paragraph}
            </p>
          ))}

          {(data.contactEmail || data.signature) && (
            <div className="flex flex-col gap-2 pt-2 text-sm text-foreground-muted sm:flex-row sm:items-center sm:justify-between">
              {data.contactEmail && (
                <a
                  href={`mailto:${data.contactEmail}`}
                  className="inline-flex items-center gap-2 font-medium text-brand-steel transition-colors hover:text-brand-sky-dark"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{data.contactEmail}</span>
                </a>
              )}

              {data.signature && (
                <p className="font-medium text-foreground">{data.signature}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
