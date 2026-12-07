import type { ContactPageData } from "@/src/types";

export const CONTACT_PAGE_DATA: ContactPageData = {
  title: "Liên hệ",
  subtitle:
    "Kết nối trực tiếp với nhóm Sinh vật biển Việt Nam (OceanVN) qua các kênh truyền thông chính thức hoặc tìm địa điểm đơn vị gắn bó chuyên môn tại TP. Hồ Chí Minh.",
  channels: [
    {
      id: "facebook",
      kind: "facebook",
      name: "Facebook",
      handleOrValue: "Sinh vật biển Việt Nam • @MarineBiologyOfVietnam",
      href: "https://www.facebook.com/MarineBiologyOfVietnam/",
      ctaLabel: "Mở trang Facebook",
      description:
        "Kênh cập nhật nhanh nhất các bài viết phổ biến tri thức, hình ảnh thực địa và hoạt động cộng đồng. Nhắn tin trực tiếp qua Fanpage để được phản hồi sớm nhất.",
      priority: "primary",
      badge: "Kênh tương tác chính",
    },
    {
      id: "email",
      kind: "email",
      name: "Email",
      handleOrValue: "sinhvatbienvietnam@gmail.com",
      href: "mailto:sinhvatbienvietnam@gmail.com",
      ctaLabel: "Gửi email",
      description:
        "Phù hợp cho trao đổi hợp tác nghiên cứu, đóng góp dữ liệu loài, gửi tài liệu tham khảo và các phản hồi chuyên môn.",
      priority: "secondary",
    },
    {
      id: "youtube",
      kind: "youtube",
      name: "YouTube",
      handleOrValue: "@SinhvatbienVietNam",
      href: "https://www.youtube.com/@SinhvatbienVietNam",
      ctaLabel: "Xem kênh YouTube",
      description:
        "Lưu trữ và chia sẻ video tư liệu thực địa dưới nước, ghi hình sinh vật biển và nội dung phổ biến khoa học biển.",
      priority: "tertiary",
    },
  ],
  location: {
    organizationName: "Viện Kỹ thuật Biển",
    shortName: "ICOE",
    englishName: "Institute of Coastal and Offshore Engineering",
    address: "91 Hải Thượng Lãn Ông, Chợ Lớn, Hồ Chí Minh, Vietnam",
    relationNote:
      "Đơn vị công tác của trưởng nhóm điều hành OceanVN và là nơi các thành viên từng gắn bó nghiên cứu, thực tập chuyên môn về kỹ thuật và môi trường biển.",
    // Tọa độ trục đường Hải Thượng Lãn Ông (khu vực gần giao lộ Triệu Quang Phục, Chợ Lớn) trên nền OpenStreetMap.
    latitude: 10.751,
    longitude: 106.6606,
    zoom: 16.5,
    googleMapsUrl:
      "https://www.google.com/maps/search/?api=1&query=91+H%E1%BA%A3i+Th%C6%B0%E1%BB%A3ng+L%C3%A3n+%C3%94ng,+Ch%E1%BB%A3+L%E1%BB%9Bn,+H%E1%BB%93+Ch%C3%AD+Minh,+Vietnam",
  },
};
