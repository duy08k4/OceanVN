"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, Mail } from "lucide-react";
import type { ContactChannelItem } from "@/src/types";

interface ContactChannelsSectionProps {
  channels: ContactChannelItem[];
}

function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M13.5 21v-7.6h2.55l.38-2.96H13.5V8.55c0-.86.24-1.44 1.47-1.44h1.57V4.46c-.27-.04-1.2-.12-2.29-.12-2.27 0-3.82 1.38-3.82 3.92v2.18H7.86v2.96h2.57V21h3.07Z" />
    </svg>
  );
}

function YoutubeIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.2 28.7 28.7 0 0 0 2 12a28.7 28.7 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22 12a28.7 28.7 0 0 0-.42-4.81ZM10 15.08V8.92L15.33 12 10 15.08Z" />
    </svg>
  );
}

export default function ContactChannelsSection({
  channels,
}: ContactChannelsSectionProps) {
  const [copiedEmailId, setCopiedEmailId] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  async function handleCopyEmail(channel: ContactChannelItem) {
    try {
      await navigator.clipboard.writeText(channel.handleOrValue);
      setCopiedEmailId(channel.id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedEmailId(null);
      }, 2000);
    } catch {
      // Bỏ qua nếu trình duyệt chặn quyền clipboard
    }
  }

  return (
    <div className="space-y-4">
      <h2
        style={{ "--m-delay": "150ms" } as React.CSSProperties}
        className="motion-enter-up text-lg font-bold tracking-tight text-foreground sm:text-xl"
      >
        Kênh kết nối chính thức
      </h2>

      <div className="space-y-4">
        {channels.map((channel, index) => {
          const itemDelayStyle = {
            "--m-delay": `${220 + index * 115}ms`,
          } as React.CSSProperties;

          if (channel.kind === "facebook") {
            return (
              <div
                key={channel.id}
                style={itemDelayStyle}
                className="motion-enter-up"
              >
                <article className="motion-card rounded-xl border border-brand-sky/60 bg-brand-sky-soft/45 p-5 hover:border-brand-sky sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-brand-sky/35 bg-background text-brand-sky-dark">
                      <FacebookIcon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-base font-bold text-foreground sm:text-lg">
                        {channel.name}
                      </h3>
                      <p className="text-xs font-medium text-brand-steel-dark sm:text-sm">
                        {channel.handleOrValue}
                      </p>
                    </div>
                  </div>

                  {channel.badge && (
                    <span className="inline-flex items-center rounded border border-brand-sky/40 bg-background px-2.5 py-0.5 text-xs font-semibold text-brand-sky-dark">
                      {channel.badge}
                    </span>
                  )}
                </div>

                <p className="mt-3.5 text-pretty text-justify text-sm leading-relaxed text-foreground-secondary">
                  {channel.description}
                </p>

                <div className="mt-4">
                  <a
                    href={channel.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="motion-btn group inline-flex items-center gap-1.5 rounded-md bg-brand-sky px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-sky-dark"
                  >
                    <span>{channel.ctaLabel}</span>
                    <ArrowUpRight
                      className="h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                      aria-hidden="true"
                    />
                  </a>
                </div>
                </article>
              </div>
            );
          }

          if (channel.kind === "email") {
            const isCopied = copiedEmailId === channel.id;

            return (
              <div
                key={channel.id}
                style={itemDelayStyle}
                className="motion-enter-up"
              >
                <article className="motion-card rounded-xl border border-border bg-background p-5 hover:border-brand-steel/60">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-steel/30 bg-brand-steel-soft text-brand-steel-dark">
                    <Mail className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">
                      {channel.name}
                    </h3>
                    <p className="truncate font-mono text-xs font-medium text-brand-steel-dark sm:text-sm">
                      {channel.handleOrValue}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-pretty text-justify text-xs leading-relaxed text-foreground-secondary sm:text-sm">
                  {channel.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <a
                    href={channel.href}
                    className="motion-btn inline-flex items-center gap-1.5 rounded-md bg-brand-steel px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-steel-dark sm:text-sm"
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{channel.ctaLabel}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleCopyEmail(channel)}
                    className="motion-btn inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-3 py-2 text-xs font-medium text-foreground-secondary hover:border-brand-steel hover:bg-brand-steel-soft hover:text-brand-steel-dark sm:text-sm"
                  >
                    {isCopied ? (
                      <>
                        <Check
                          className="h-3.5 w-3.5 shrink-0 text-status-safe"
                          aria-hidden="true"
                        />
                        <span className="text-status-safe">Đã sao chép</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Sao chép email</span>
                      </>
                    )}
                  </button>
                </div>
                </article>
              </div>
            );
          }

          return (
            <div
              key={channel.id}
              style={itemDelayStyle}
              className="motion-enter-up"
            >
              <article className="motion-card rounded-xl border border-border bg-background p-4 hover:border-brand-coral/50 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-brand-coral/25 bg-brand-coral-soft text-brand-coral">
                    <YoutubeIcon className="h-4 w-4" />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-foreground sm:text-base">
                      {channel.name}
                    </h3>
                    <p className="font-mono text-xs text-foreground-muted">
                      {channel.handleOrValue}
                    </p>
                  </div>
                </div>

                <a
                  href={channel.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="motion-btn group inline-flex items-center gap-1 rounded-md border border-border-strong bg-surface px-3 py-1.5 text-xs font-semibold text-foreground-secondary hover:border-brand-coral hover:bg-brand-coral-soft hover:text-brand-coral-dark"
                >
                  <span>{channel.ctaLabel}</span>
                  <ArrowUpRight
                    className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </a>
              </div>

              <p className="mt-2.5 text-pretty text-justify text-xs leading-relaxed text-foreground-secondary sm:text-sm">
                {channel.description}
              </p>
              </article>
            </div>
          );
        })}
      </div>
    </div>
  );
}
