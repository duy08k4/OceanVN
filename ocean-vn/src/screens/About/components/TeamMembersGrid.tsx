import React from "react";
import Image from "next/image";
import { User } from "lucide-react";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import type { TeamMember } from "@/src/types";

interface TeamMembersGridProps {
  sectionId?: string;
  title: string;
  countLabel?: string;
  members: TeamMember[];
  borderedTop?: boolean;
}

export default function TeamMembersGrid({
  sectionId = "about-members-heading",
  title,
  countLabel = "thành viên",
  members,
  borderedTop = false,
}: TeamMembersGridProps) {
  if (members.length === 0) return null;

  return (
    <section
      aria-labelledby={sectionId}
      className={
        borderedTop
          ? "border-t border-border bg-background py-12 sm:py-16"
          : "bg-background py-12 sm:py-16"
      }
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2
            id={sectionId}
            className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl"
          >
            {title}
          </h2>
          <span className="font-mono text-xs text-foreground-muted">
            {members.length} {countLabel}
          </span>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {members.map((member) => (
            <article key={member.id} className="group flex flex-col">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-border bg-surface">
                {member.avatarUrl ? (
                  <Image
                    src={getOptimizedCloudinaryUrl(member.avatarUrl, "card")}
                    alt={member.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                    className="object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div
                    role="img"
                    aria-label={`Ảnh chân dung ${member.name}`}
                    className="flex h-full w-full flex-col items-center justify-center gap-2 bg-surface-muted text-foreground-subtle"
                  >
                    <User className="h-10 w-10 stroke-[1.5]" aria-hidden="true" />
                    <span className="font-mono text-[11px] font-medium">
                      Ảnh thành viên
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-3.5">
                <h3 className="text-base font-semibold leading-snug text-foreground">
                  {member.name}
                </h3>
                {member.affiliation && (
                  <p className="mt-1 text-sm leading-snug text-brand-steel">
                    {member.affiliation}
                  </p>
                )}
                {member.description && (
                  <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-foreground-muted">
                    {member.description}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
