import type { Metadata } from "next";
import { toAbsoluteImageUrl, toAbsoluteUrl } from "@/src/lib/siteUrl";
import HomePage from "@/src/screens/Home/HomePage";

const HOME_TITLE = "Sinh Vật Biển Việt Nam (SVBVN) — Nền tảng dữ liệu mở";
const HOME_DESCRIPTION =
  "Khám phá cơ sở dữ liệu mở miễn phí về sinh vật biển Việt Nam: danh mục loài, bản đồ phân bố, tình trạng bảo tồn IUCN, tài liệu khoa học và hoạt động cộng đồng.";

export const metadata: Metadata = {
  title: HOME_TITLE,
  description: HOME_DESCRIPTION,
  alternates: {
    canonical: toAbsoluteUrl("/"),
  },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: toAbsoluteUrl("/"),
    type: "website",
    images: [{ url: "/OceanVN.png", alt: "Logo SVBVN — Sinh vật biển Việt Nam" }],
  },
  twitter: {
    card: "summary",
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: ["/OceanVN.png"],
  },
};

export default function AppHomePage() {
  const siteRootUrl = toAbsoluteUrl("/");
  const logoUrl = toAbsoluteImageUrl("/OceanVN.png");

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Sinh vật biển Việt Nam (SVBVN)",
      alternateName: "SVBVN",
      url: siteRootUrl,
      ...(logoUrl ? { logo: logoUrl } : {}),
      email: "sinhvatbienvietnam@gmail.com",
      sameAs: [
        "https://www.facebook.com/MarineBiologyOfVietnam/",
        "https://www.youtube.com/@SinhvatbienVietNam",
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Sinh Vật Biển Việt Nam (SVBVN)",
      url: siteRootUrl,
      inLanguage: "vi",
      potentialAction: {
        "@type": "SearchAction",
        target: `${toAbsoluteUrl("/species")}?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <HomePage />
    </>
  );
}
