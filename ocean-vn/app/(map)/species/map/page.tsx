import type { Metadata } from "next";
import SpeciesMapPage from "@/src/screens/SpeciesMap/SpeciesMapPage";

export const metadata: Metadata = {
  title: "Bản đồ phân bố sinh vật biển | OceanVN",
  description:
    "Khám phá bản đồ phân bố sinh vật biển Việt Nam toàn trang, tìm kiếm trực tiếp và xem thông tin chi tiết từng loài.",
};

export default function SpeciesMapRoutePage() {
  return <SpeciesMapPage />;
}
