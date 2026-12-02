import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookOpen, Database, Mail } from "lucide-react";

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

export default function PublicFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface text-foreground">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Cột 1: Thông tin tổ chức */}
          <div className="space-y-4 md:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <Image
                src="/OceanVN.png"
                alt="Logo OceanVN - Sinh vật biển Việt Nam"
                width={40}
                height={40}
                className="h-10 w-10 shrink-0 object-contain"
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold tracking-wide text-foreground uppercase">
                  Sinh vật biển Việt Nam
                </span>
                <span className="text-xs font-medium text-brand-steel">
                  OceanVN Open Marine Data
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
                    className="text-sm text-foreground-muted transition-colors hover:text-brand-sky-dark"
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
                    className="text-sm text-foreground-muted transition-colors hover:text-brand-sky-dark"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Cột 4: Cộng tác nghiên cứu */}
          <div className="md:col-span-3">
            <h2 className="text-xs font-semibold tracking-wider text-foreground uppercase">
              Cộng tác & Tư liệu
            </h2>
            <div className="mt-4 space-y-3 text-sm text-foreground-muted">
              <p className="text-justify leading-relaxed">
                Bạn có ảnh chụp thực địa, mẫu ghi nhận phân bố hoặc tài liệu
                chuyên ngành muốn chia sẻ?
              </p>
              <div className="flex flex-col gap-2">
                <Link
                  href="/contribution"
                  className="inline-flex items-center gap-1.5 font-medium text-brand-coral transition-colors hover:text-brand-coral-dark"
                >
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Gửi đóng góp dữ liệu</span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 font-medium text-brand-steel transition-colors hover:text-brand-sky-dark"
                >
                  <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Liên hệ nhóm biên tập</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-foreground-subtle sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {currentYear} OceanVN — Sinh vật biển Việt Nam.
          </p>
          <p>
            Xây dựng cho mục đích giáo dục, bảo tồn và nghiên cứu khoa học biển.
          </p>
        </div>
      </div>
    </footer>
  );
}
