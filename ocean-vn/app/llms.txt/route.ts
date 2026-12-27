import { NextResponse } from "next/server";
import { toAbsoluteUrl } from "@/src/lib/siteUrl";

export const dynamic = "force-dynamic";

export function GET() {
  const lines = [
    "# Sinh vật biển Việt Nam (SVBVN)",
    "",
    "> Nền tảng dữ liệu mở miễn phí về đa dạng sinh học biển Việt Nam, phục vụ giáo dục, nghiên cứu khoa học và bảo tồn.",
    "",
    "## Nội dung chính",
    `- [Trang chủ](${toAbsoluteUrl("/")}): Tổng quan dữ liệu mở, thống kê loài, bài viết và tổ chức SVBVN.`,
    `- [Dữ liệu sinh vật biển](${toAbsoluteUrl("/species")}): Tra cứu danh mục loài theo tên khoa học, tên thường gọi, bậc phân loại và mức độ đe dọa IUCN.`,
    `- [Bản đồ phân bố sinh vật biển](${toAbsoluteUrl("/species/map")}): Khám phá phân bố tọa độ các loài tại vùng biển Việt Nam.`,
    `- [Hoạt động & Tin tức](${toAbsoluteUrl("/activities")}): Tin tức sinh học biển, khảo sát thực địa, sự kiện và dự án bảo tồn.`,
    `- [Tài liệu & Thư viện khoa học biển](${toAbsoluteUrl("/document")}): Sách chuyên khảo, báo cáo và tài liệu nghiên cứu.`,
    `- [Về chúng tôi](${toAbsoluteUrl("/about")}): Giới thiệu tổ chức SVBVN, thành viên, cộng tác viên và đối tác.`,
    `- [Đóng góp](${toAbsoluteUrl("/contribution")}): Thông tin đóng góp hình ảnh, dữ liệu thực địa và ủng hộ duy trì nền tảng.`,
    `- [Liên hệ](${toAbsoluteUrl("/contact")}): Kênh liên lạc chính thức của SVBVN.`,
    "",
    "## Hướng dẫn trích dẫn & sử dụng",
    "- Khi trích dẫn thông tin hoặc số liệu, vui lòng ghi rõ nguồn: **Sinh vật biển Việt Nam (SVBVN)** kèm liên kết tới trang loài/bài viết tương ứng.",
    "- Dữ liệu chi tiết từng loài (mô tả, đặc điểm nhận dạng, bậc phân loại, mức độ IUCN, tọa độ ghi nhận, tài liệu tham khảo) nằm tại đường dẫn `/species/{id}` và có dữ liệu cấu trúc Schema.org (`Taxon`, `BreadcrumbList`).",
    "- Không thu thập khu vực quản trị (`/admin`) hoặc API nội bộ (`/api/`).",
    "",
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
