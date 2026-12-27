import type { Metadata } from "next";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";
import ContactPage from "@/src/screens/Contact/ContactPage";

export const metadata: Metadata = {
  title: "Liên hệ | SVBVN",
  description:
    "Liên hệ nhóm Sinh vật biển Việt Nam (SVBVN) qua Facebook, Email, YouTube và xem bản đồ vị trí Viện Kỹ thuật Biển (ICOE) tại TP. Hồ Chí Minh.",
  alternates: {
    canonical: toAbsoluteUrl("/contact"),
  },
};

export default function AppContactPage() {
  return <ContactPage />;
}
