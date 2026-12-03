import type { Post } from "@/src/types";

/**
 * Tập dữ liệu mẫu bám sát schema `posts` + `post_assets`.
 * Bao gồm cả bài nội bộ, bài dẫn nguồn ngoài, bài không có ảnh và 2 bản ghi draft/chưa xuất bản
 * để kiểm chứng tầng service lọc bỏ nội dung chưa công khai.
 */
export const MOCK_POSTS: Post[] = [
  {
    id: "post-01",
    title:
      "Ghi nhận hơn 85 loài cá rạn và động vật đáy trong đợt lặn khảo sát tại vịnh Nha Trang",
    description:
      "Đội ngũ tình nguyện viên và các nhà nghiên cứu cộng tác vừa hoàn tất 14 ca lặn chụp ảnh định danh theo tuyến mặt cắt, bổ sung bộ tư liệu thực địa kèm tọa độ GPS và độ sâu chi tiết.",
    content:
      "Trong hai tuần cuối tháng 11, nhóm khảo sát thực địa của OceanVN phối hợp cùng các thợ lặn sinh học biển tại Khánh Hòa đã triển khai đợt ghi nhận đa dạng sinh học định kỳ tại khu vực Hòn Mun và Hòn Tằm.\n\nToàn bộ hình ảnh thu thập được chụp bằng máy ảnh không gương lật kèm đèn strobes chuẩn màu, hạn chế tối đa sai lệch sắc tố dưới độ sâu 6–18 mét. Mỗi cá thể đều được ghi chú thời gian, độ sâu, kiểu nền đáy (rạn san hô cứng, bãi cát vụn hoặc thảm cỏ biển) và hành vi kiếm ăn.\n\nSau giai đoạn sơ loại, hơn 320 bức ảnh đạt tiêu chuẩn đã được đối chiếu danh pháp hai phần theo hệ thống WoRMS (World Register of Marine Species). Đáng chú ý, nhóm ghi nhận lại sự hiện diện ổn định của một số loài sên biển (Nudibranchia) và cá bướm đặc trưng cho vùng rạn phục hồi.\n\nToàn bộ hồ sơ ảnh và thông số môi trường sẽ được hiệu đính lần cuối trước khi công bố mở trên mục Dữ liệu sinh vật vào đầu tháng tới, phục vụ tra cứu học tập và giám sát sinh thái dài hạn.",
    post_type: "activity",
    is_external: false,
    published_at: "2026-12-01T08:30:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-11-30T15:00:00+07:00",
    updated_at: "2026-12-01T08:30:00+07:00",
    assets: [
      {
        id: "asset-01-1",
        post_id: "post-01",
        url: "/banners/banner1.jpg",
        is_primary: true,
        description:
          "Đội khảo sát thiết lập tuyến mặt cắt lặn ghi nhận cá rạn ở độ sâu 12 m tại vùng biển Khánh Hòa.",
        created_at: "2026-11-30T15:10:00+07:00",
        updated_at: "2026-11-30T15:10:00+07:00",
      },
      {
        id: "asset-01-2",
        post_id: "post-01",
        url: "/images/standin/photo-f24932180-1280.jpg",
        is_primary: false,
        description:
          "Quần xã san hô cứng phát triển dày đặc tại điểm khảo sát số 3, nơi trú ẩn của nhiều loài cá rạn cỡ nhỏ.",
        created_at: "2026-11-30T15:12:00+07:00",
        updated_at: "2026-11-30T15:12:00+07:00",
      },
      {
        id: "asset-01-3",
        post_id: "post-01",
        url: "/images/standin/photo-f101628082-960.jpg",
        is_primary: false,
        description:
          "Cá khoang cổ cộng sinh cùng hải quỳ được ghi nhận ổn định tại tầng nước nông 8 m.",
        created_at: "2026-11-30T15:14:00+07:00",
        updated_at: "2026-11-30T15:14:00+07:00",
      },
      {
        id: "asset-01-4",
        post_id: "post-01",
        url: "/images/standin/photo-f157816055-960.jpg",
        is_primary: false,
        description:
          "Dải trứng sên biển (Nudibranchia) bám trên nền san hô chết được ghi nhận để theo dõi chu kỳ sinh sản.",
        created_at: "2026-11-30T15:16:00+07:00",
        updated_at: "2026-11-30T15:16:00+07:00",
      },
    ],
  },
  {
    id: "post-02",
    title:
      "Thông báo mở đợt tiếp nhận ảnh chụp sinh vật biển thực địa Quý IV/2026",
    description:
      "OceanVN kêu gọi thợ lặn, nhiếp ảnh gia dưới nước và sinh viên chuyên ngành đóng góp ảnh chụp kèm thông tin vùng biển để mở rộng kho dữ liệu mở.",
    content:
      "Nhằm làm phong phú bộ tư liệu hình ảnh thực địa cho các nhóm loài ít được ghi nhận như cá bống rạn, giáp xác nhỏ và động vật thân mềm vùng triều, OceanVN chính thức mở đợt tiếp nhận đóng góp cộng đồng Quý IV/2026.\n\nNgười đóng góp chỉ cần gửi ảnh gốc (không qua chỉnh sửa làm sai lệch màu sắc tự nhiên), kèm ngày chụp, khu vực biển (hoặc tọa độ ước lượng) và độ sâu nếu có. Đội ngũ biên tập sẽ hỗ trợ định danh tới cấp loài hoặc chi, đồng thời ghi nhận đầy đủ tên tác giả trên hồ sơ loài tương ứng.\n\nThời hạn tiếp nhận cho đợt tổng hợp cuối năm kéo dài đến hết ngày 25/12/2026 qua mục Đóng góp hoặc email chính thức của dự án.",
    post_type: "announcement",
    is_external: false,
    published_at: "2026-11-29T10:00:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-11-28T18:20:00+07:00",
    updated_at: "2026-11-29T10:00:00+07:00",
    assets: [
      {
        id: "asset-02-1",
        post_id: "post-02",
        url: "/images/standin/photo-f118505238-960.jpg",
        is_primary: true,
        description:
          "Ảnh chụp thực địa giữ nguyên sắc độ tự nhiên giúp nâng cao độ chính xác khi định danh hình thái.",
        created_at: "2026-11-28T18:25:00+07:00",
        updated_at: "2026-11-28T18:25:00+07:00",
      },
    ],
  },
  {
    id: "post-03",
    title:
      "Phát hiện thêm quần thể cỏ biển phục hồi tự nhiên tại vùng đệm ven bờ Phú Quốc",
    description:
      "Báo cáo ghi nhận mật độ chồi mới của các loài cỏ biển nhiệt đới tăng đáng kể sau các biện pháp giảm neo đậu tàu thuyền tự phát.",
    content: null,
    post_type: "news",
    is_external: true,
    published_at: "2026-11-27T09:15:00+07:00",
    source_published_at: "2026-11-25T14:00:00+07:00",
    source_url: "https://www.iucn.org",
    source_author: "Nhóm Nghiên cứu Sinh thái Ven bờ",
    created_at: "2026-11-27T09:00:00+07:00",
    updated_at: "2026-11-27T09:15:00+07:00",
    assets: [
      {
        id: "asset-03-1",
        post_id: "post-03",
        url: "/images/standin/photo-f102000352-960.jpg",
        is_primary: true,
        description: "Thảm cỏ biển khỏe mạnh đóng vai trò vườn ươm tự nhiên cho sinh vật non.",
        created_at: "2026-11-27T09:05:00+07:00",
        updated_at: "2026-11-27T09:05:00+07:00",
      },
    ],
  },
  {
    id: "post-04",
    title:
      "Dự án Phục hồi rạn san hô Cù Lao Chàm giai đoạn 2026–2027: Lập bản đồ nền và vườn ươm giống",
    description:
      "Dự án hợp tác dài hạn nhằm theo dõi tỷ lệ sống của các tập đoàn san hô cành bản địa được gắn giá thể tại vùng rạn suy thoái.",
    content:
      "Dự án Phục hồi rạn san hô Cù Lao Chàm được triển khai với mục tiêu xây dựng mô hình theo dõi khoa học minh bạch cho hoạt động phục hồi san hô quy mô cộng đồng.\n\nTrong giai đoạn đầu, nhóm kỹ thuật tiến hành chụp ghép ảnh toàn cảnh (photomosaic) khu vực thí điểm rộng 400 m² để làm đường cơ sở định lượng. Các mảnh san hô gãy tự nhiên thuộc họ Acroporidae được thu gom và cố định trên khung vườn ươm dưới độ sâu 7–10 m.\n\nDữ liệu sinh trưởng, tỷ lệ tẩy trắng theo biến động nhiệt độ nước biển và sự quay trở lại của các loài cá chỉ thị sẽ được cập nhật định kỳ mỗi quý trên hệ thống dữ liệu mở OceanVN.",
    post_type: "project",
    is_external: false,
    published_at: "2026-11-20T14:00:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-11-19T11:30:00+07:00",
    updated_at: "2026-11-20T14:00:00+07:00",
    assets: [
      {
        id: "asset-04-1",
        post_id: "post-04",
        url: "/banners/banner2.jpg",
        is_primary: true,
        description:
          "Kỹ thuật viên gắn cố định nhánh san hô giống lên giá thể phục hồi dưới độ sâu 8 m.",
        created_at: "2026-11-19T11:35:00+07:00",
        updated_at: "2026-11-19T11:35:00+07:00",
      },
      {
        id: "asset-04-2",
        post_id: "post-04",
        url: "/images/standin/photo-f24932180-1280.jpg",
        is_primary: false,
        description:
          "Khu vực rạn đối chứng tự nhiên dùng để so sánh tốc độ phục hồi đa dạng loài cá.",
        created_at: "2026-11-19T11:40:00+07:00",
        updated_at: "2026-11-19T11:40:00+07:00",
      },
    ],
  },
  {
    id: "post-05",
    title:
      "Hội thảo trực tuyến: Phương pháp chuẩn hóa dữ liệu đa dạng sinh học biển theo chuẩn Darwin Core",
    description:
      "Buổi chia sẻ kỹ thuật dành cho sinh viên, nghiên cứu viên trẻ và tình nguyện viên quan tâm tới chuẩn hóa dữ liệu ghi nhận loài.",
    content:
      "Sự kiện trực tuyến kéo dài 90 phút tập trung giới thiệu cấu trúc dữ liệu Darwin Core (DwC) — chuẩn quốc tế đang được OBIS và GBIF sử dụng để trao đổi dữ liệu phân bố sinh vật biển.\n\nNội dung chính gồm: cách ghi nhận tọa độ WGS84, chuẩn hóa mã định danh phân loại AphiaID từ WoRMS, kiểm tra chất lượng ngày quan sát theo chuẩn ISO 8601 và quy trình đóng gói bộ dữ liệu phục vụ xuất bản khoa học.\n\nNgười tham dự sẽ được cung cấp bộ mẫu bảng tính thực hành và tài liệu hướng dẫn tiếng Việt do nhóm chuyên môn OceanVN biên soạn.",
    post_type: "event",
    is_external: false,
    published_at: "2026-11-14T16:30:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-11-13T10:00:00+07:00",
    updated_at: "2026-11-14T16:30:00+07:00",
    assets: [],
  },
  {
    id: "post-06",
    title:
      "Chiến dịch lặn thu gom lưới ma và rác thải đáy biển tại vịnh Vân Phong",
    description:
      "Hơn 180 kg lưới cước mắc rạn và rác nhựa khó phân hủy đã được trục vớt an toàn khỏi vùng rạn san hô ven bờ trong đợt ra quân cuối tuần.",
    content:
      "Nhận được phản ánh từ cộng đồng lặn tự do về nhiều mảng lưới đánh cá bỏ sót mắc vào rạn san hô nông tại vịnh Vân Phong, nhóm tình nguyện viên OceanVN đã phối hợp với đơn vị lặn địa phương tổ chức buổi dọn sạch đáy biển có kiểm soát.\n\nTrước khi tháo gỡ từng mảng lưới, tình nguyện viên kiểm tra kỹ để tránh làm gãy tập đoàn san hô bên dưới và giải cứu kịp thời một số cá thể cua, sao biển bị vướng mắc. Toàn bộ rác thu hồi được phân loại, cân trọng lượng và bàn giao cho đơn vị xử lý chất thải tại bờ.\n\nHoạt động đồng thời ghi lại vị trí các điểm thường xuyên tích tụ rác dòng chảy để làm cơ sở đề xuất phao cảnh báo khu vực rạn nhạy cảm.",
    post_type: "activity",
    is_external: false,
    published_at: "2026-11-08T09:00:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-11-07T19:00:00+07:00",
    updated_at: "2026-11-08T09:00:00+07:00",
    assets: [
      {
        id: "asset-06-1",
        post_id: "post-06",
        url: "/banners/banner3.jpg",
        is_primary: true,
        description:
          "Tình nguyện viên thu gom rác thải nhựa và lưới bỏ sót dưới đáy biển tại vịnh Vân Phong.",
        created_at: "2026-11-07T19:05:00+07:00",
        updated_at: "2026-11-07T19:05:00+07:00",
      },
    ],
  },
  {
    id: "post-07",
    title:
      "Cập nhật 40 hồ sơ loài Giáp xác vùng triều theo danh pháp WoRMS mới nhất",
    description:
      "Bổ sung khóa tra cứu đặc điểm nhận dạng ngoài hiện trường, môi trường sống và tên tiếng Việt phổ biến tại các địa phương ven biển.",
    content:
      "Trong bản cập nhật dữ liệu định kỳ tháng 10, tổ biên tập phân loại học đã rà soát và chuẩn hóa 40 hồ sơ thuộc lớp Malacostraca phổ biến tại vùng triều đá và rừng ngập mặn Việt Nam.\n\nMỗi hồ sơ bổ sung phần so sánh đặc điểm dễ nhầm lẫn giữa các loài cùng chi, ghi chú trạng thái bảo tồn nếu có và dẫn nguồn tài liệu tham khảo gốc để sinh viên dễ đối chiếu khi làm báo cáo thực tập.",
    post_type: "news",
    is_external: false,
    published_at: "2026-10-28T11:20:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-10-27T17:00:00+07:00",
    updated_at: "2026-10-28T11:20:00+07:00",
    assets: [
      {
        id: "asset-07-1",
        post_id: "post-07",
        url: "/images/standin/photo-f157816055-960.jpg",
        is_primary: true,
        description: "Tư liệu mẫu động vật không xương sống vùng đáy ven bờ.",
        created_at: "2026-10-27T17:05:00+07:00",
        updated_at: "2026-10-27T17:05:00+07:00",
      },
    ],
  },
  {
    id: "post-08",
    title:
      "Cảnh báo hiện tượng tẩy trắng san hô cục bộ do dị thường nhiệt độ bề mặt biển",
    description:
      "Tổng hợp quan trắc từ mạng lưới theo dõi quốc tế về nguy cơ stress nhiệt tại các vùng biển nông nhiệt đới trong mùa chuyển tiếp.",
    content: null,
    post_type: "news",
    is_external: true,
    published_at: "2026-10-16T08:00:00+07:00",
    source_published_at: "2026-10-14T10:30:00+07:00",
    source_url: "https://coralreefwatch.noaa.gov",
    source_author: "NOAA Coral Reef Watch",
    created_at: "2026-10-16T07:50:00+07:00",
    updated_at: "2026-10-16T08:00:00+07:00",
    assets: [
      {
        id: "asset-08-1",
        post_id: "post-08",
        url: "/images/standin/photo-f24932180-1280.jpg",
        is_primary: true,
        description: "Hệ sinh thái rạn san hô nhạy cảm với biến động nhiệt kéo dài.",
        created_at: "2026-10-16T07:55:00+07:00",
        updated_at: "2026-10-16T07:55:00+07:00",
      },
    ],
  },
  {
    id: "post-09",
    title:
      "Workshop giáo dục bảo tồn biển cho học sinh tiểu học ven biển Ninh Thuận",
    description:
      "Chuỗi hoạt động trải nghiệm trực quan giúp các em nhận biết loài rùa biển, vai trò của thảm cỏ biển và thói quen giảm rác thải nhựa dùng một lần.",
    content:
      "Với mong muốn gieo mầm tình yêu đại dương từ lứa tuổi học sinh tại chính các cộng đồng ven biển, OceanVN đã tổ chức buổi giao lưu học tập cùng hơn 120 em nhỏ tại Ninh Thuận.\n\nThông qua bộ thẻ minh họa sinh vật biển Việt Nam, kính lúp quan sát vỏ ốc và các trò chơi phân loại rác, các em được tự tay tìm hiểu về vòng đời của đồi mồi (Eretmochelys imbricata) và lý do không chạm tay vào san hô khi tắm biển.\n\nBộ tài liệu trình chiếu và tranh tô màu khoa học của chương trình cũng được chia sẻ miễn phí cho giáo viên địa phương tiếp tục sử dụng trong giờ ngoại khóa.",
    post_type: "activity",
    is_external: false,
    published_at: "2026-10-03T15:10:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-10-02T14:00:00+07:00",
    updated_at: "2026-10-03T15:10:00+07:00",
    assets: [
      {
        id: "asset-09-1",
        post_id: "post-09",
        url: "/banners/banner4.jpg",
        is_primary: true,
        description:
          "Buổi chia sẻ kiến thức bảo tồn biển và nhận diện sinh vật biển Việt Nam dành cho các em nhỏ.",
        created_at: "2026-10-02T14:05:00+07:00",
        updated_at: "2026-10-02T14:05:00+07:00",
      },
      {
        id: "asset-09-2",
        post_id: "post-09",
        url: "/images/standin/photo-f61113931-960.jpg",
        is_primary: false,
        description:
          "Đồi mồi (Eretmochelys imbricata) — loài rùa biển quý hiếm được giới thiệu trong bài học bảo tồn.",
        created_at: "2026-10-02T14:08:00+07:00",
        updated_at: "2026-10-02T14:08:00+07:00",
      },
    ],
  },
  {
    id: "post-10",
    title:
      "Dự án Số hóa danh mục Rùa biển và các bãi đẻ trọng điểm tại Việt Nam",
    description:
      "Tổng hợp dữ liệu lịch sử từ các tài liệu chuyên khảo và ghi nhận thực địa về mùa sinh sản, tuyến di cư và tình trạng bảo tồn IUCN.",
    content:
      "Dự án tập trung chuẩn hóa thông tin của 5 loài rùa biển ghi nhận tại vùng biển Việt Nam, kết nối số liệu từ các khu bảo tồn biển như Côn Đảo, Núi Chúa và Bái Tử Long.\n\nNgoài bảng mô tả hình thái nhận dạng mai và vảy đầu, dự án xây dựng lớp thông tin về khung thời gian lên bãi đẻ, các mối đe dọa chính (ánh sáng nhân tạo ven bờ, mắc lưới khai thác) và quy trình xử lý an toàn khi người dân bắt gặp rùa biển bị nạn.",
    post_type: "project",
    is_external: false,
    published_at: "2026-09-18T10:45:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-09-17T09:00:00+07:00",
    updated_at: "2026-09-18T10:45:00+07:00",
    assets: [
      {
        id: "asset-10-1",
        post_id: "post-10",
        url: "/images/standin/photo-f82104664-960.jpg",
        is_primary: true,
        description:
          "Cá thể rùa biển bơi trên vùng rạn san hô — đối tượng ưu tiên giám sát trong dự án số hóa.",
        created_at: "2026-09-17T09:05:00+07:00",
        updated_at: "2026-09-17T09:05:00+07:00",
      },
      {
        id: "asset-10-2",
        post_id: "post-10",
        url: "/images/standin/photo-f105955387-960.jpg",
        is_primary: false,
        description:
          "Đặc điểm vảy đầu giúp phân biệt giữa vích (Chelonia mydas) và đồi mồi trong quan trắc ngoài tự nhiên.",
        created_at: "2026-10-02T14:08:00+07:00",
        updated_at: "2026-10-02T14:08:00+07:00",
      },
    ],
  },
  {
    id: "post-11",
    title:
      "Thông báo bảo trì định kỳ hệ thống tìm kiếm và đồng bộ chỉ mục danh pháp",
    description:
      "Hệ thống cập nhật chỉ mục tìm kiếm tên tiếng Việt và tên khoa học trong khung giờ 01:00–02:30 sáng Chủ nhật nhằm cải thiện tốc độ phản hồi.",
    content:
      "Trong khung giờ bảo trì định kỳ, người dùng vẫn có thể xem các trang thông tin tĩnh bình thường; riêng tính năng tìm kiếm nâng cao trên kho loài có thể tạm gián đoạn ngắn trong 15–20 phút.\n\nSau bảo trì, bộ máy tìm kiếm sẽ hỗ trợ tra cứu không dấu tiếng Việt và nhận diện đồng nghĩa danh pháp cũ tốt hơn.",
    post_type: "announcement",
    is_external: false,
    published_at: "2026-08-22T17:00:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-08-22T15:30:00+07:00",
    updated_at: "2026-08-22T17:00:00+07:00",
    assets: [],
  },
  {
    id: "post-12",
    title:
      "Ngày hội Khoa học Công dân: Quan trắc sinh vật vùng triều tại Bãi Rạng",
    description:
      "Sự kiện mở miễn phí cho người yêu thiên nhiên cùng chuyên gia ghi nhận hệ sinh vật bãi đá thủy triều bằng ứng dụng và sổ tay thực địa.",
    content:
      "Vùng triều đá khi nước rút là lớp học tự nhiên sống động nhất mà không cần thiết bị lặn chuyên sâu. Tại sự kiện, người tham gia được hướng dẫn cách di chuyển an toàn trên đá trơn, lật nhẹ đá tìm sinh vật ẩn náu và đặt trả lại đúng vị trí ban đầu để không làm xáo trộn vi môi trường.\n\nHơn 45 loài sao biển, hải sâm, ốc nón và cua đá đã được ghi nhận và tổng hợp ngay tại hiện trường.",
    post_type: "event",
    is_external: false,
    published_at: "2026-06-15T08:00:00+07:00",
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-06-14T16:00:00+07:00",
    updated_at: "2026-06-15T08:00:00+07:00",
    assets: [
      {
        id: "asset-12-1",
        post_id: "post-12",
        url: "/images/standin/photo-f107310307-500.jpg",
        is_primary: true,
        description: "Thảm thực vật biển vùng nước nông được ghi nhận trong đợt quan trắc triều kiệt.",
        created_at: "2026-06-14T16:05:00+07:00",
        updated_at: "2026-06-14T16:05:00+07:00",
      },
    ],
  },
  {
    id: "post-13",
    title:
      "Công bố Bộ dữ liệu mở về phân bố Cá ngựa tại các tỉnh Duyên hải Nam Trung Bộ",
    description:
      "Tập hợp các ghi nhận khoa học từ tạp chí chuyên ngành và khảo sát thực địa giai đoạn 2020–2025 trên kho dữ liệu OBIS.",
    content: null,
    post_type: "project",
    is_external: true,
    published_at: "2025-11-19T12:00:00+07:00",
    source_published_at: "2025-11-10T09:00:00+07:00",
    source_url: "https://obis.org",
    source_author: "OBIS Southeast Asia Node",
    created_at: "2025-11-19T11:30:00+07:00",
    updated_at: "2025-11-19T12:00:00+07:00",
    assets: [
      {
        id: "asset-13-1",
        post_id: "post-13",
        url: "/images/standin/photo-f101628082-960.jpg",
        is_primary: true,
        description: "Môi trường sống ven rạn và thảm cỏ biển khu vực Nam Trung Bộ.",
        created_at: "2025-11-19T11:35:00+07:00",
        updated_at: "2025-11-19T11:35:00+07:00",
      },
    ],
  },
  // Bản ghi nháp (chỉ dành cho admin, tuyệt đối không xuất hiện ở trang công khai)
  {
    id: "post-draft-admin-1",
    title: "[Admin Draft] Ghi chú kế hoạch khảo sát mùa gió Đông Bắc 2027",
    description: "Bản nháp nội bộ đang chờ duyệt lịch tàu.",
    content: "Nội dung nháp chưa công bố.",
    post_type: "draft",
    is_external: false,
    published_at: null,
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-12-02T10:00:00+07:00",
    updated_at: "2026-12-02T10:00:00+07:00",
    assets: [],
  },
  {
    id: "post-unpublished-news-1",
    title: "[Unpublished] Tin tức đang chờ xuất bản",
    description: "Bài viết có post_type hợp lệ nhưng published_at = NULL.",
    content: null,
    post_type: "news",
    is_external: false,
    published_at: null,
    source_published_at: null,
    source_url: null,
    source_author: null,
    created_at: "2026-12-02T11:00:00+07:00",
    updated_at: "2026-12-02T11:00:00+07:00",
    assets: [],
  },
];
