import type { Metadata } from "next";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";
import AboutPage from "@/src/screens/About/AboutPage";

const ABOUT_TITLE = "Về chúng tôi | SVBVN";
const ABOUT_DESCRIPTION =
  "Giới thiệu tổ chức Sinh vật biển Việt Nam (SVBVN), sứ mệnh dữ liệu mở, đội ngũ thành viên, cộng tác viên và đối tác đồng hành.";

export const metadata: Metadata = {
  title: ABOUT_TITLE,
  description: ABOUT_DESCRIPTION,
  alternates: {
    canonical: toAbsoluteUrl("/about"),
  },
  openGraph: {
    title: ABOUT_TITLE,
    description: ABOUT_DESCRIPTION,
    url: toAbsoluteUrl("/about"),
    type: "website",
  },
  twitter: {
    card: "summary",
    title: ABOUT_TITLE,
    description: ABOUT_DESCRIPTION,
  },
};

export default function AppAboutPage() {
  return <AboutPage />;
}