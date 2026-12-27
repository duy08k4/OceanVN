import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Database, Mail } from "lucide-react";
import ScrollReveal from "@/src/components/ScrollReveal";

const EXPLORE_LINKS = [
  { label: "Trang chủ", href: "/" },
  { label: "Dữ liệu sinh vật", href: "/species" },
  { label: "Tài liệu", href: "/document" },
  { label: "Hoạt động", href: "/activities" },
];

const ORGANIZATION_LINKS = [
  { label: "Về chúng tôi", href: "/about" },
  { label: "Đóng góp dữ liệu", href: "/contribution" },
  { label: "Liên hệ", href: "/contact" },
];

const SOCIAL_LINKS = {
  email: "sinhvatbienvietnam@gmail.com",
  facebookUrl: "https://www.facebook.com/MarineBiologyOfVietnam/",
  youtubeUrl: "https://www.youtube.com/@SinhvatbienVietNam",
};

const DEVELOPER_CREDIT = {
  name: "WallDy",
  githubUrl: "https://github.com/duy08k4",
};

function GithubIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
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

export default function PublicFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface text-foreground">
      <ScrollReveal distance="sm" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Cột 1: Thông tin tổ chức */}
          <div className="space-y-4 md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <Image
                src="/OceanVN.png"
                alt="Logo SVBVN - Sinh vật biển Việt Nam"
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 object-contain"
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-wide text-foreground uppercase">
                  Sinh vật biển Việt Nam
                </span>
                <span className="text-xs font-medium text-brand-steel">
                  SVBVN Open Marine Data
                </span>
              </div>
            </Link>

            <p className="max-w-md text-justify text-sm leading-relaxed text-foreground-secondary">
              Nền tảng dữ liệu mở miễn phí về đa dạng sinh học biển Việt Nam,
              kết nối tri thức phổ thông với nguồn tư liệu thực địa phục vụ
              nghiên cứu khoa học và bảo tồn.
            </p>

            <div className="inline-flex items-center gap-2 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground-muted">
              <Database className="h-3.5 w-3.5 text-brand-sky" aria-hidden="true" />
              <span>Dữ liệu mở • Phi lợi nhuận • Khoa học & Cộng đồng</span>
            </div>
          </div>

          {/* Cột 2: Khám phá */}
          <div className="md:col-span-2">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Khám phá
            </h2>
            <ul className="mt-4 space-y-2.5">
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-block text-sm text-foreground-muted transition-all duration-150 hover:translate-x-0.5 hover:text-brand-sky-dark"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột 3: Tổ chức */}
          <div className="md:col-span-2">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Tổ chức
            </h2>
            <ul className="mt-4 space-y-2.5">
              {ORGANIZATION_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-block text-sm text-foreground-muted transition-all duration-150 hover:translate-x-0.5 hover:text-brand-sky-dark"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột 4: Kênh liên lạc */}
          <div className="md:col-span-3">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Kênh liên lạc
            </h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <a
                  href={`mailto:${SOCIAL_LINKS.email}`}
                  className="group/foot inline-flex items-center gap-2 font-medium text-foreground-secondary transition-colors hover:text-brand-sky-dark"
                >
                  <Mail className="h-4 w-4 shrink-0 text-brand-steel" aria-hidden="true" />
                  <span className="break-all">{SOCIAL_LINKS.email}</span>
                </a>
              </li>

              <li>
                <a
                  href={SOCIAL_LINKS.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/foot inline-flex items-center gap-2 font-medium text-foreground-secondary transition-colors hover:text-brand-sky-dark"
                >
                  <FacebookIcon className="h-4 w-4 shrink-0 text-brand-steel" />
                  <span>Facebook</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-foreground-subtle transition-transform duration-150 group-hover/foot:translate-x-0.5 group-hover/foot:-translate-y-0.5" aria-hidden="true" />
                </a>
              </li>

              <li>
                <a
                  href={SOCIAL_LINKS.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/foot inline-flex items-center gap-2 font-medium text-foreground-secondary transition-colors hover:text-brand-coral"
                >
                  <YoutubeIcon className="h-4 w-4 shrink-0 text-brand-coral" />
                  <span>YouTube</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-foreground-subtle transition-transform duration-150 group-hover/foot:translate-x-0.5 group-hover/foot:-translate-y-0.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col gap-3 border-t border-border pt-6 text-xs text-foreground-subtle sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
            <p>
              © {currentYear} SVBVN — Sinh vật biển Việt Nam.
            </p>
            <span className="hidden sm:inline" aria-hidden="true">
              •
            </span>
            <p>
              Xây dựng cho mục đích giáo dục, bảo tồn và nghiên cứu khoa học biển.
            </p>
          </div>

          <a
            href={DEVELOPER_CREDIT.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Phát triển bởi ${DEVELOPER_CREDIT.name} — mở GitHub trong tab mới`}
            className="group/dev inline-flex w-fit items-center gap-1.5 text-foreground-muted transition-colors hover:text-brand-sky-dark"
          >
            <span>Phát triển bởi</span>
            <GithubIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="font-mono font-semibold text-foreground-secondary transition-colors group-hover/dev:text-brand-sky-dark">
              {DEVELOPER_CREDIT.name}
            </span>
            <ArrowUpRight
              className="h-3 w-3 shrink-0 text-foreground-subtle transition-transform duration-150 group-hover/dev:translate-x-0.5 group-hover/dev:-translate-y-0.5 group-hover/dev:text-brand-sky-dark"
              aria-hidden="true"
            />
          </a>
        </div>
      </ScrollReveal>
    </footer>
  );
}
