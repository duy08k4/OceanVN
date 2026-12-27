import type { Metadata } from "next";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";
import ContributionPage from "@/src/screens/Contribution/ContributionPage";

export const metadata: Metadata = {
  title: "Đóng góp | SVBVN",
  description:
    "Ủng hộ duy trì hạ tầng dữ liệu mở SVBVN hoặc đóng góp hình ảnh, video thực địa và tài liệu khoa học về sinh vật biển Việt Nam.",
  alternates: {
    canonical: toAbsoluteUrl("/contribution"),
  },
};

export default function AppContributionPage() {
  return <ContributionPage />;
}
