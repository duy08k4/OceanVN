import type {
  ContributionForm,
  ContributionFormKind,
  ContributionFormPresentation,
  ContributionQr,
} from "@/src/types";

export const CONTRIBUTION_INTRO_PARAGRAPHS: string[] = [
  "Lời đầu tiên, nhóm Sinh vật biển Việt Nam (SVBVN) xin chân thành cảm ơn cô, chú, anh, chị và các bạn đã quan tâm, ghé thăm mục Đóng góp này. Trang web được xây dựng với mong muốn tạo nên một nguồn tài nguyên dữ liệu mở, phi lợi nhuận và đáng tin cậy về đa dạng sinh học biển Việt Nam — giúp cộng đồng dễ dàng tra cứu, nâng cao nhận thức bảo vệ sinh vật và hệ sinh thái biển, đồng thời mở ra nguồn tư liệu quý cho sinh viên, các bạn nghiên cứu trẻ và những người yêu biển.",
  "“Một cây làm chẳng nên non, ba cây chụm lại nên hòn núi cao.” Để kho tư liệu ngày càng phong phú, chính xác và lan tỏa rộng rãi hơn, nhóm rất trân trọng sự chung tay đóng góp từ cộng đồng — trước hết qua những bức ảnh thực địa, video quan sát, tài liệu khoa học và nếu có điều kiện là sự hỗ trợ tự nguyện giúp duy trì nền tảng.",
];

export const CONTRIBUTION_CLOSING_MESSAGE =
  "Sự đóng góp của bạn, dù dưới bất kỳ hình thức nào, đều là nguồn động lực to lớn để chúng ta cùng nhau xây dựng một cộng đồng yêu biển, bảo tồn thiên nhiên và phát triển khoa học biển cho thế hệ hôm nay và mai sau. Nhóm Sinh vật biển Việt Nam xin chân thành cảm ơn!";

export const CONTRIBUTION_SIGNATURE =
  "Trân trọng, Nhóm Sinh vật biển Việt Nam.";

export const CONTRIBUTION_FINANCIAL_PURPOSES: string[] = [
  "Phục vụ cho việc duy trì tên miền, hosting.",
  "Phục vụ nghiên cứu thu thập thêm thông tin dữ liệu sinh vật biển.",
];

/**
 * Dữ liệu mẫu khớp bảng `contribution_qrs` trong DBML.
 * Thay `qr_url`, `representative`, `account_number`, `bank_name` bằng thông tin thật trước khi phát hành chính thức.
 */
export const MOCK_CONTRIBUTION_QRS: ContributionQr[] = [
  {
    id: "qr-01",
    group_name: "Nhóm Sinh Vật Biển Việt Nam",
    representative: "Đại diện Nhóm OceanVN (mẫu)",
    account_number: "0123456789",
    bank_name: "Ngân hàng TMCP Ngoại thương Việt Nam (Vietcombank)",
    qr_url: "/images/contribution/qr-sample-1.svg",
    note: "Gợi ý nội dung: Ung ho duy tri du lieu mo OceanVN",
    is_active: true,
    created_at: "2026-12-07T00:00:00Z",
    updated_at: "2026-12-07T00:00:00Z",
  },
  {
    id: "qr-02",
    group_name: "Nhóm Sinh Vật Biển Việt Nam",
    representative: "Đại diện Kỹ thuật & Dữ liệu (mẫu)",
    account_number: "9876543210",
    bank_name: "Ngân hàng TMCP Đầu tư và Phát triển Việt Nam (BIDV)",
    qr_url: "/images/contribution/qr-sample-2.svg",
    note: "Khoản ủng hộ tự nguyện hỗ trợ máy chủ, tên miền và lưu trữ dữ liệu mở",
    is_active: true,
    created_at: "2026-12-07T00:00:00Z",
    updated_at: "2026-12-07T00:00:00Z",
  },
];

/**
 * Dữ liệu mẫu khớp bảng `contribution_forms` trong DBML.
 * Thay `form_url` bằng đường dẫn Google Form thật của nhóm.
 */
export const MOCK_CONTRIBUTION_FORMS: ContributionForm[] = [
  {
    id: "form-media",
    kind: "media",
    title: "Hình ảnh và video",
    form_url: "https://docs.google.com/forms/",
    is_active: true,
    created_at: "2026-12-07T00:00:00Z",
    updated_at: "2026-12-07T00:00:00Z",
  },
  {
    id: "form-document",
    kind: "document",
    title: "Tài liệu và sách",
    form_url: "https://docs.google.com/forms/",
    is_active: true,
    created_at: "2026-12-07T00:00:00Z",
    updated_at: "2026-12-07T00:00:00Z",
  },
];

export const CONTRIBUTION_FORM_PRESENTATIONS: Record<
  ContributionFormKind,
  ContributionFormPresentation
> = {
  media: {
    description:
      "Chia sẻ hình ảnh, video hoặc thông tin quan sát về sinh vật biển và hệ sinh thái biển — từ khoảnh khắc trong chuyến đi biển, lặn biển, ghi chép khảo sát hay thậm chí một bức ảnh chụp đơn giản.",
    note: "Khi gửi qua Google Form, bạn vui lòng kèm tên tác giả ghi nhận, địa điểm hoặc tọa độ (nếu có) và thời gian quan sát để nhóm ghi nhận nguồn chính xác.",
    ctaLabel: "Gửi hình ảnh & video qua Google Form",
  },
  document: {
    description:
      "Chia sẻ tài liệu, dữ liệu nghiên cứu, sách chuyên khảo hoặc công trình khoa học liên quan đến sinh vật biển Việt Nam và thế giới để làm giàu nguồn tham khảo cho cộng đồng.",
    note: "Nhóm ưu tiên nguồn tài liệu học thuật hợp lệ, công bố công khai hoặc được tác giả/đơn vị cho phép chia sẻ để đưa vào thư viện tra cứu mở.",
    ctaLabel: "Gửi tài liệu & sách qua Google Form",
  },
};
