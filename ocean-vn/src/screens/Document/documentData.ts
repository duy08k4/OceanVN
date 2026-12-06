import type { DocumentItem } from "@/src/types";

const NOW_ISO = "2026-12-06T10:00:00+07:00";

/**
 * Tập 8 tài liệu mẫu chuẩn theo bảng `documents`.
 * Vòng lặp bên dưới nhân bản lên 24 mục để kiểm thử phân trang 20 tài liệu/trang;
 * sau này chỉ cần bỏ vòng lặp khi nối dữ liệu thật.
 */
export const BASE_MOCK_DOCUMENTS: DocumentItem[] = [
  {
    id: "doc-01",
    name: "Đa dạng thành phần loài cá rạn san hô vùng biển Vịnh Nha Trang và khu vực lân cận",
    path: "https://www.marinespecies.org",
    release_year: "2025",
    author: "Nguyễn Văn Long, Võ Sĩ Tuấn",
    locality: "Vịnh Nha Trang",
    abstract:
      "Báo cáo tổng hợp kết quả khảo sát tuyến mặt cắt lặn tại 12 điểm rạn trong khu bảo tồn biển Vịnh Nha Trang, ghi nhận hơn 310 loài cá rạn thuộc 42 họ. Tài liệu cung cấp danh lục đối chiếu danh pháp WoRMS, mật độ quần thể theo độ sâu và đánh giá biến động nhóm cá chỉ thị sức khỏe rạn san hô.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
  {
    id: "doc-02",
    name: "Hiện trạng thảm cỏ biển và môi trường sống của cá ngựa tại quần đảo Phú Quốc",
    path: "https://obis.org",
    release_year: "2024",
    author: "Lê Thị Thu Thảo, Trần Minh Hiếu",
    locality: "Phú Quốc",
    abstract:
      "Nghiên cứu đánh giá độ phủ và thành phần loài cỏ biển tại khu vực Hàm Ninh, Rạch Vẹm và Bãi Thơm. Kết quả cho thấy mối tương quan chặt chẽ giữa mật độ thảm cỏ Enhalus acoroides và sự hiện diện của nhóm cá ngựa (Hippocampus spp.), đồng thời đề xuất khoanh vùng hạn chế cào đáy ven bờ.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
  {
    id: "doc-03",
    name: "Bảo tồn rùa biển và quản lý các bãi đẻ trọng điểm tại Vườn Quốc gia Côn Đảo",
    path: "https://www.iucnredlist.org",
    release_year: "2022",
    author: "Ban Quản lý VQG Côn Đảo & Mạng lưới Bảo tồn Biển",
    locality: "Côn Đảo",
    abstract:
      "Tài liệu tổng kết dữ liệu đánh dấu vệ tinh, số lượng rùa mẹ lên bãi đẻ (Chelonia mydas và Eretmochelys imbricata) giai đoạn 2015–2022, tỷ lệ nở tự nhiên và quy trình di dời ổ trứng an toàn trước tác động của triều cường và biến đổi nhiệt độ cát.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
  {
    id: "doc-04",
    name: "Cẩm nang nhận diện san hô cứng (Scleractinia) vùng biển Quần đảo Hoàng Sa và Trường Sa",
    path: "https://www.biodiversitylibrary.org",
    release_year: "2019",
    author: "Hoàng Xuân Bền, Nguyễn Xuân Vy",
    locality: "Hoàng Sa & Trường Sa",
    abstract:
      "Chuyên khảo mô tả hình thái khung xương, đặc điểm chén san hô và cấu trúc tập đoàn của các giống phổ biến như Acropora, Porites, Montipora và Pocillopora ngoài thực địa, kèm khóa phân loại lưỡng phân phục vụ công tác định danh nhanh khi lặn khảo sát.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
  {
    id: "doc-05",
    name: "Thành phần loài động vật thân mềm chân bụng (Gastropoda) vùng triều đá Cù Lao Chàm",
    path: "https://www.vnio.org.vn",
    release_year: "2016",
    author: "Phạm Thị Minh Châu",
    locality: "Cù Lao Chàm",
    abstract:
      "Khảo sát phân bố theo đai thủy triều của 94 loài ốc biển vùng triều đá tại Cù Lao Chàm (Quảng Nam), phân tích tác động của khai thác thủ công lên kích thước cá thể trưởng thành và giá trị bảo tồn các loài đặc hữu vùng triều.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
  {
    id: "doc-06",
    name: "Nghiên cứu nguồn lợi giáp xác kinh tế và đa dạng sinh học đáy Vịnh Bắc Bộ",
    path: "https://www.biodiversitylibrary.org/item/example.pdf",
    release_year: "2012",
    author: "Đỗ Văn Khương, Nguyễn Quang Hùng",
    locality: "Vịnh Bắc Bộ",
    abstract:
      "Tổng hợp chuỗi số liệu điều tra nguồn lợi thủy sản tầng đáy khu vực Vịnh Bắc Bộ, mô tả phân bố theo mùa gió mùa của các loài tôm, cua, ghẹ kinh tế và khuyến nghị kích thước mắt lưới nhằm duy trì khả năng tái tạo quần đàn.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
  {
    id: "doc-07",
    name: "Danh mục các loài sên biển (Nudibranchia) và động vật không xương sống nhỏ tại Ninh Thuận",
    path: "https://www.marinespecies.org/aphia.php",
    release_year: "2023",
    author: "Trần Ngọc Hải, Lê Minh Đức",
    locality: "Ninh Thuận",
    abstract:
      "Ghi nhận 62 loài sên biển trần tại khu vực Vườn Quốc gia Núi Chúa dựa trên ảnh chụp thực địa độ phân giải cao, cập nhật thông tin về thức ăn chuyên biệt (bọt biển, thủy tức, hải tiêu) và độ sâu thường gặp.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
  {
    id: "doc-08",
    name: "Động vật biển Việt Nam — Tập chuyên khảo Giáp xác và Thân mềm vùng biển Đông",
    path: "https://www.biodiversitylibrary.org",
    release_year: "2004",
    author: "Đặng Ngọc Thanh, Hồ Thanh Hải",
    locality: "Biển Đông",
    abstract:
      "Tài liệu nền tảng hệ thống hóa khóa phân loại, bản vẽ cấu tạo hình thái và vùng phân bố lịch sử của nhiều nhóm động vật không xương sống biển Việt Nam, được sử dụng rộng rãi trong giảng dạy đại học và tra cứu chuyên sâu.",
    created_at: NOW_ISO,
    updated_at: NOW_ISO,
  },
];

export const MOCK_DOCUMENTS: DocumentItem[] = Array.from(
  { length: 3 },
  (_, batchIndex) =>
    BASE_MOCK_DOCUMENTS.map((doc) => {
      if (batchIndex === 0) return doc;
      return {
        ...doc,
        id: `${doc.id}-copy-${batchIndex + 1}`,
        name: `${doc.name} (Tài liệu lưu trữ #${batchIndex + 1})`,
      };
    })
).flat();
