import type { Metadata } from "next";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";
import ActivitiesPage from "@/src/screens/Activities/ActivitiesPage";

export const metadata: Metadata = {
  title: "Hoạt động & Tin tức | SVBVN",
  description:
    "Tin tức sinh học biển, hoạt động khảo sát thực địa, sự kiện cộng đồng, thông báo dữ liệu và dự án bảo tồn của SVBVN.",
  alternates: {
    canonical: toAbsoluteUrl("/activities"),
  },
};

export default function AppActivitiesPage() {
  return <ActivitiesPage />;
}
