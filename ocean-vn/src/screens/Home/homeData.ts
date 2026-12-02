import type { HomePageData } from "@/src/types";

export const DEFAULT_HOME_DATA: HomePageData = {
  banner: {
    title: "SINH VẬT BIỂN VIỆT NAM",
    subtitle:
      "Nơi chia sẻ kiến thức về các sinh vật biển ở Việt Nam; cung cấp dữ liệu, tài liệu về đa dạng sinh học biển, bảo tồn biển và cách ứng xử hài hòa với biển",
    searchPlaceholder: "Tìm cá ngựa, san hô, tên khoa học...",
    ctaLabel: "Tra cứu sinh vật",
    ctaHref: "/species",
    // Danh sách ảnh banner trong /public/banners
    slides: [
      {
        id: "slide-1",
        imageUrl: "/banners/banner1.jpg",
        imageAlt: "Khảo sát đa dạng sinh học ở Phú Quốc",
        photoCredit: "Khảo sát đa dạng sinh học ở Phú Quốc",
      },
      {
        id: "slide-2",
        imageUrl: "/banners/banner2.jpg",
        imageAlt: "Trồng phục hồi san hô",
        photoCredit: "Trồng phục hồi san hô",
      },
      {
        id: "slide-3",
        imageUrl: "/banners/banner3.jpg",
        imageAlt: "Lặn nhặt rác đáy biển ở Vân Phong",
        photoCredit: "Lặn nhặt rác đáy biển ở Vân Phong",
      },
      {
        id: "slide-4",
        imageUrl: "/banners/banner4.jpg",
        imageAlt: "Chia sẻ về bảo tồn biển cho các em nhỏ",
        photoCredit: "Chia sẻ về bảo tồn biển cho các em nhỏ",
      },
    ],
  },
  stats: [
    {
      id: "species-count",
      value: "1.200+",
      label: "Loài sinh vật biển",
      description: "Cung cấp thông tin các loài sinh vật biển, các loài nguy cấp và quý hiếm ở biển Việt Nam.",
      icon: "species",
    },
    {
      id: "biodiversity-datasets",
      value: "100+",
      label: "Dữ liệu đa dạng sinh học",
      description: "Các báo cáo, bài báo, tài liệu, số liệu về đa dạng sinh học biển Việt Nam.",
      icon: "datasets",
    },
    {
      id: "marine-books",
      value: "200+",
      label: "Đầu sách về biển",
      description: "Các sách, báo, tài liệu viết về biển, hệ sinh thái biển, bảo tồn biển.",
      icon: "books",
    },
    {
      id: "news-and-articles",
      value: "20+",
      label: "Tin tức & bài viết",
      description: "Cập nhật các tin tức về sinh học sinh thái biển và là nơi chia sẻ các kiến thức về biển.",
      icon: "articles",
    },
  ],
  foreword: {
    eyebrow: "Đôi lời gửi đến bạn",
    title: "Lời ngỏ",
    paragraphs: [
      "Bạn đã bao giờ tự hỏi một loài cá bắt gặp ngoài biển có tên là gì? Loài sứa trôi dạt vào bờ có độc không? Hay một sinh vật biển kỳ lạ có những đặc điểm và tập tính sống như thế nào?",
      "Thế giới sinh vật biển luôn ẩn chứa vô vàn điều thú vị đang chờ được khám phá. Thế nhưng, việc tìm kiếm thông tin khoa học, hình ảnh và tài liệu về các loài sinh vật biển Việt Nam vẫn chưa thực sự dễ dàng đối với nhiều người.",
      "Xuất phát từ niềm đam mê nghiên cứu và mong muốn chia sẻ tri thức, nhóm Sinh vật biển Việt Nam xây dựng website này như một không gian kết nối kiến thức về thế giới sinh vật dưới lòng đại dương. Chúng tôi mong muốn đưa những kết quả nghiên cứu đến gần hơn với cộng đồng, để kiến thức không chỉ nằm trong sách vở mà còn trở thành nguồn tài nguyên hữu ích cho mọi người.",
      "Tại đây, bạn có thể khám phá thông tin về các loài sinh vật biển Việt Nam, tìm hiểu đặc điểm và môi trường sống của chúng, tiếp cận hình ảnh, dữ liệu và tài liệu phục vụ học tập, nghiên cứu cũng như công tác bảo tồn đa dạng sinh học biển.",
      "Dù bạn là người yêu thích khám phá đại dương, sinh viên đang tìm kiếm tài liệu hay nhà nghiên cứu cần nguồn dữ liệu tham khảo, chúng tôi hy vọng website sẽ mang đến cho bạn những thông tin hữu ích và những trải nghiệm khám phá thú vị.",
      "Bởi hiểu biết về đại dương chính là một trong những khởi đầu cho hành trình gìn giữ đại dương. 💙"
    ],
    signature: "OceanVN - Sinh Vật Biển Việt Nam",
    ctaLabel: "Về chúng tôi",
    ctaHref: "/about",
  },
  news: [
    {
      id: "news-1",
      kind: "news",
      title: "Ghi nhận hơn 85 loài cá rạn và động vật đáy trong đợt lặn khảo sát tại Khánh Hòa",
      summary:
        "Nhóm tình nguyện viên và cộng tác viên vừa hoàn tất bộ ảnh thực địa kèm độ sâu, tọa độ vùng biển và đối chiếu danh pháp trước khi đưa lên hệ thống.",
      category: "Khảo sát thực địa",
      publishedAt: "15/11/2026",
      href: "/activities",
      metaLabel: "Khánh Hòa",
    },
    {
      id: "news-2",
      kind: "news",
      title: "Cập nhật 40 hồ sơ loài Giáp xác vùng triều theo danh pháp WoRMS",
      summary:
        "Bổ sung khóa tra cứu đặc điểm nhận dạng ngoài hiện trường và tên tiếng Việt phổ biến tại các địa phương ven biển.",
      category: "Cập nhật dữ liệu",
      publishedAt: "02/11/2026",
      href: "/activities",
    },
    {
      id: "news-3",
      kind: "news",
      title: "Mời cộng tác gửi ảnh chụp sinh vật biển từ thợ lặn và nhiếp ảnh gia",
      summary:
        "Chỉ cần ảnh gốc kèm thời gian và vùng biển chụp, nhóm biên tập sẽ hỗ trợ định danh và ghi tên tác giả đầy đủ trên hồ sơ loài.",
      category: "Cộng đồng",
      publishedAt: "18/10/2026",
      href: "/contribution",
    },
  ],
  articles: [
    {
      id: "article-1",
      kind: "article",
      title: "Cách đọc tên khoa học hai phần khi tra cứu sinh vật biển",
      summary:
        "Phân biệt giữa tên gọi địa phương dễ trùng lặp với tên Latin chuẩn quốc tế, cùng vài quy tắc nhỏ để đọc đúng tên chi và tên loài.",
      category: "Kiến thức nền",
      publishedAt: "24/11/2026",
      href: "/document",
      metaLabel: "5 phút đọc",
    },
    {
      id: "article-2",
      kind: "article",
      title: "Thảm cỏ biển: Nơi trú ẩn thầm lặng của cá ngựa và nhiều loài ven bờ",
      summary:
        "Vì sao thảm cỏ biển ít được chú ý hơn rạn san hô nhưng lại giữ vai trò sống còn đối với giai đoạn con non của hàng trăm loài thủy sinh.",
      category: "Hệ sinh thái",
      publishedAt: "10/11/2026",
      href: "/document",
      metaLabel: "7 phút đọc",
    },
    {
      id: "article-3",
      kind: "article",
      title: "Chụp ảnh sinh vật dưới nước sao cho đủ dữ kiện để định danh?",
      summary:
        "Kinh nghiệm giữ màu tự nhiên, chọn góc chụp vây/hoa văn và ghi chú độ sâu giúp ảnh lặn biển có giá trị tham khảo khoa học.",
      category: "Thực địa",
      publishedAt: "28/10/2026",
      href: "/document",
      metaLabel: "6 phút đọc",
    },
  ],
  partners: [
    {
      id: "partner-1",
      name: "Viện Nghiên cứu Hải dương",
      shortName: "VNIO",
      role: "Cố vấn danh pháp & tài liệu phân loại",
      websiteUrl: "https://www.vnio.org.vn",
    },
    {
      id: "partner-2",
      name: "Mạng lưới Bảo tồn Biển",
      shortName: "MCN",
      role: "Hỗ trợ dữ liệu thực địa & bảo tồn",
      websiteUrl: "https://www.iucn.org",
    },
    {
      id: "partner-3",
      name: "Thư viện Đa dạng Sinh học",
      shortName: "BHL",
      role: "Nguồn sách chuyên khảo & ấn phẩm mở",
      websiteUrl: "https://www.biodiversitylibrary.org",
    },
    {
      id: "partner-4",
      name: "Nhóm Nhiếp ảnh Biển Việt",
      shortName: "OBV",
      role: "Tài trợ tư liệu ảnh chụp thực địa",
      websiteUrl: "https://www.inaturalist.org",
    },
  ],
};
