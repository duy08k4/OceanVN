import type { Metadata } from "next";
import ContributionPage from "@/src/screens/Contribution/ContributionPage";

export const metadata: Metadata = {
  title: "Đóng góp | OceanVN",
  description:
    "Ủng hộ duy trì hạ tầng dữ liệu mở OceanVN hoặc đóng góp hình ảnh, video thực địa và tài liệu khoa học về sinh vật biển Việt Nam.",
};

export default function AppContributionPage() {
  return <ContributionPage />;
}
