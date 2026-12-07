# OceanVN — Ghi chú Tuân thủ Pháp lý & Khóa Tính năng theo ICP

Tài liệu này lưu lại các lưu ý pháp lý quan trọng cho **OceanVN (Sinh vật biển Việt Nam)** để nhắc lại và áp dụng mỗi khi phát triển hoặc mở khóa các tính năng liên quan trong tương lai.

---

## 1. Trạng thái hiện tại
- **Giấy phép thiết lập trang thông tin điện tử tổng hợp (ICP):** **CHƯA CÓ**.
- **Mô hình vận hành hiện tại:** Nền tảng dữ liệu mở phi lợi nhuận phục vụ tra cứu sinh vật biển, tài liệu khoa học và hoạt động của nhóm; chưa hoạt động dưới tư cách trang thông tin điện tử tổng hợp hay website thương mại điện tử.

---

## 2. Quy tắc triển khai tính năng (Feature Gating theo ICP)
- **Nguyên tắc chung:** Các chức năng liên quan vẫn có thể được thiết kế, xây dựng đầy đủ ở tầng code/DB/CMS quản trị, **nhưng bắt buộc phải khóa/ẩn khỏi giao diện công khai** (qua cấu hình feature flag, điều kiện hiển thị hoặc quyền admin) cho đến khi dự án chính thức có giấy phép ICP.
- **Nhắc lại khi phát triển:** Bất cứ khi nào triển khai mới hoặc chỉnh sửa `/activities`, `/contribution`, bình luận cộng đồng, luồng đóng góp bài viết/tin tức, hoặc tích hợp bản đồ mới — phải nhắc lại các điểm dưới đây trước khi mở công khai.

---

## 3. Các vấn đề pháp lý cần nhắc lại theo từng nhóm chức năng

### A. Tin tức / Hoạt động dẫn nguồn ngoài & Tương tác cộng đồng (Nghị định 147/2024/NĐ-CP)
Áp dụng cho phần **tổng hợp, trích dẫn bài viết từ báo chí / website khác** (ví dụ `is_external = true` trên `/activities`, bộ thu thập tin tức tự động, hoặc chức năng mạng xã hội / bình luận công khai):
- **Giấy phép bắt buộc nếu công khai dạng trang tin tổng hợp:** *Giấy phép thiết lập trang thông tin điện tử tổng hợp (ICP)* do cơ quan quản lý nhà nước có thẩm quyền cấp (trước đây thuộc Bộ/Sở TT&TT, từ 2025 thuộc hệ thống Bộ/Sở VHTTDL).
- **Điều kiện cần lưu ý trước khi mở khóa tính năng:**
  1. **Tư cách chủ thể:** Bắt buộc phải là **cơ quan, tổ chức hoặc doanh nghiệp** thành lập hợp pháp tại Việt Nam (*cá nhân không được đứng tên xin cấp phép*).
  2. **Tên miền & hạ tầng:** Dùng **tên miền `.vn`** làm tên miền chính (còn hạn tối thiểu 06 tháng khi xin phép) và **lưu trữ dữ liệu trên máy chủ có IP đặt tại Việt Nam**.
  3. **Nguồn tin & hiển thị:** Có văn bản thỏa thuận nguồn tin hợp pháp (tối thiểu 03 cơ quan báo chí nếu dẫn tin báo chí), hiển thị chậm hơn tin gốc tối thiểu **01 giờ**, gắn rõ link nguồn gốc, và **không mở bình luận** trên các tin/bài dẫn lại từ báo chí.
- **Cách vận hành an toàn khi chưa có ICP:**
  - Khóa hiển thị công khai luồng tổng hợp tin báo chí/nguồn ngoài (`is_external = true`) hoặc chỉ giữ bài viết, sự kiện, kết quả nghiên cứu do chính nhóm OceanVN tự biên soạn/thực hiện (`is_external = false`).
  - Mục `/document` chỉ đóng vai trò danh mục thư mục tài liệu nghiên cứu khoa học gốc, không vận hành như trang tổng hợp tin báo chí.

### B. Đóng góp cộng đồng qua 2 mã QR (`/contribution`)
- **Bộ Công Thương (Nghị định 52/2013/NĐ-CP & Nghị định 85/2021/NĐ-CP):** Không bán hàng hóa, không cung ứng dịch vụ thương mại, không có chức năng đặt hàng/thanh toán mua bán trực tuyến → **không cần thông báo/đăng ký với Bộ Công Thương (`online.gov.vn`)**.
- **Lưu ý khi triển khai nội dung trang `/contribution`:**
  - Ghi rõ mục đích là **tài trợ / ủng hộ tự nguyện để duy trì hạ tầng kỹ thuật (tên miền, máy chủ, lưu trữ dữ liệu mở phi lợi nhuận)**, tránh dùng cách gọi *"gây quỹ từ thiện"* dễ bị rơi nhầm sang phạm vi điều chỉnh của **Nghị định 93/2021/NĐ-CP**.
  - Dùng tài khoản ngân hàng/ví **chính chủ**, đảm bảo bảo mật ảnh QR tránh bị thay thế và minh bạch chi phí nếu quy mô đóng góp tăng lớn (lưu ý nghĩa vụ thuế TNCN hoặc tư cách pháp nhân khi nhận tài trợ lớn/thường xuyên).

### C. Chủ quyền Biển đảo trên Bản đồ Việt Nam
- Mọi bản đồ xuất hiện trên website (`/species/map`, `/contact`, hoặc các màn hình mới) bắt buộc lọc bỏ nhãn/ranh giới tranh chấp của bên thứ 3 và hiển thị đầy đủ chủ quyền Việt Nam: **Quần đảo Hoàng Sa (Đà Nẵng, Việt Nam)**, **Quần đảo Trường Sa (Khánh Hòa, Việt Nam)** và **Biển Đông**.
