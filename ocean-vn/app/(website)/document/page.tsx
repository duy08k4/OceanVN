import type { Metadata } from "next";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";
import DocumentPage from "@/src/screens/Document/DocumentPage";

export const metadata: Metadata = {
  title: "Tài liệu & Thư viện khoa học biển | SVBVN",
  description:
    "Tra cứu sách chuyên khảo, báo cáo đa dạng sinh học và công trình nghiên cứu khoa học về sinh vật biển Việt Nam.",
  alternates: {
    canonical: toAbsoluteUrl("/document"),
  },
};

export default function AppDocumentPage() {
  return <DocumentPage />;
}
