import type { Metadata } from "next";
import ActivitiesPage from "@/src/screens/Activities/ActivitiesPage";

export const metadata: Metadata = {
  title: "Hoạt động & Tin tức | OceanVN",
  description:
    "Tin tức sinh học biển, hoạt động khảo sát thực địa, sự kiện cộng đồng, thông báo dữ liệu và dự án bảo tồn của OceanVN.",
};

export default function AppActivitiesPage() {
  return <ActivitiesPage />;
}
