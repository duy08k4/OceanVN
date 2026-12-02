# OceanVN Design System & UI Theme

Tài liệu này mô tả hệ thống theme chuẩn của **OceanVN (Sinh vật biển Việt Nam)** — nền tảng dữ liệu mở miễn phí về sinh vật biển Việt Nam, phục vụ đồng thời **người dùng phổ thông** và **nhà nghiên cứu khoa học**.

## 1. Nguyên tắc thiết kế cốt lõi
- **Light-only (`#FFFFFF`):** Chỉ dùng giao diện sáng để đảm bảo đọc tài liệu dài, bảng phân loại học và xem ảnh sinh vật chuẩn màu. Không bật dark mode và không dùng lớp phủ nền tối (`bg-black/...`) cho các hộp nội dung trên giao diện công khai.
- **Tôn ảnh chụp thực địa (Field Photography First):** Đa số ảnh trong hệ thống là ảnh chụp thực địa dưới nước/ngoài biển. Toàn bộ màu nền trung tính dùng tông **Neutral Zinc** (không pha xanh) và không phủ gradient/màu đè lên ảnh.
  - Trên Banner có hộp giới thiệu tổ chức: đặt thấp ở góc dưới trái, dùng **nền sáng trong suốt (`bg-white/65`) và KHÔNG dùng `backdrop-blur`** để không làm nhòe ảnh phía sau; hỗ trợ bấm vào vùng ảnh banner để mở Lightbox xem toàn màn hình.
- **Tránh bố cục rập khuôn kiểu AI (Anti-Slop):**
  - Không lặp lại eyebrow chữ in hoa trên đầu mọi section.
  - Đa dạng bố cục giữa các phần (ví dụ: Tin tức dùng 1 tin nổi bật + danh sách dọc; Bài viết dùng lưới 3 cột ảnh sạch; Nhà tài trợ dùng lưới kẻ mảnh `1px` 4 cột thay vì card bo tròn pastel; Trang Về chúng tôi dùng phần giới thiệu 1 cột tiêu đề căn giữa + lưới thành viên 4 cột/hàng).
  - Căn đều hai bên lề toàn trang bằng container `mx-auto max-w-7xl px-4 sm:px-6 lg:px-8`.

## 2. Bảng màu & Token Tailwind CSS v4
Tất cả token được khai báo trong [`app/globals.css`](../app/globals.css) qua `@theme inline`.

### Màu thương hiệu (lấy từ logo `public/OceanVN.png`)
| Token Tailwind | Giá trị | Vai trò sử dụng |
|---|---|---|
| `bg-background` / `text-foreground` | `#FFFFFF` / `#000000` | Nền trang chính & chữ chính độ tương phản cao |
| `brand-sky` (`bg-brand-sky`, `text-brand-sky`) | `#38A9F4` | Nút CTA chính, điểm nhấn tương tác, trạng thái active, focus ring |
| `brand-sky-dark` / `brand-sky-soft` | `#1D92DF` / `#EEF8FF` | Trạng thái hover / nền tint xanh nhạt cho pill & info box |
| `brand-steel` (`bg-brand-steel`, `text-brand-steel`) | `#5E85B1` | Màu xanh phụ, liên kết học thuật, tiêu đề phụ, tên đơn vị |
| `brand-steel-dark` / `brand-steel-soft` | `#486B94` / `#F0F5FA` | Hover / nền tint phụ |
| `brand-coral` (`bg-brand-coral`, `text-brand-coral`) | `#F64E45` | **Chỉ chiếm ~5% giao diện**: CTA nhấn (`Đóng góp`), điểm nhấn nhỏ, cảnh báo, lỗi, nhãn bảo tồn nguy cấp (IUCN EN/CR) |
| `brand-coral-dark` / `brand-coral-soft` | `#D9382F` / `#FEF2F2` | Hover / nền nhẹ cho cảnh báo & trạng thái nguy cấp |

> **Lưu ý độ tương phản:** Không đặt chữ trắng nhỏ trực tiếp lên nền `#38A9F4`. Nếu dùng nút nền `#38A9F4` hãy ưu tiên chữ đen `#000000` (`hover:bg-brand-sky-dark hover:text-white`), hoặc dùng nền `#000000` / `#5E85B1` với chữ trắng `#FFFFFF`.

### Màu trung tính (Neutral Zinc — không pha xanh)
| Token Tailwind | Giá trị | Vai trò |
|---|---|---|
| `surface` | `#FAFAFA` | Nền phụ nhẹ (footer, khu vực phụ) |
| `surface-muted` | `#F4F4F5` | Nền input, khung chờ ảnh, skeleton |
| `foreground-secondary` | `#3F3F46` | Đoạn văn mô tả chính, nội dung chi tiết |
| `foreground-muted` | `#52525B` | Chú thích ảnh thực địa, tên tác giả, metadata |
| `foreground-subtle` | `#71717A` | Placeholder, nhãn nhỏ |
| `border` / `border-strong` | `#E4E4E7` / `#D4D4D8` | Viền `1px` mảnh cho card, lưới, bảng, input |

### Màu trạng thái (Semantic / Bảo tồn)
- An toàn (`status-safe` / `status-safe-soft`): `#15803D` / `#F0FDF4`
- Sắp nguy cấp / Lưu ý (`status-warning` / `status-warning-soft`): `#B45309` / `#FFFBEB`
- Nguy cấp / Lỗi (`status-danger` / `status-danger-soft`): `#F64E45` / `#FEF2F2`

## 3. Typography & Căn lề văn bản
Cấu hình qua `next/font/google` trong [`app/layout.tsx`](../app/layout.tsx) (hỗ trợ `subsets: ["vietnamese", "latin"]`):
- **`font-sans` (`Inter`):** Toàn bộ giao diện, tiêu đề, văn bản tiếng Việt.
  - **Tên khoa học (Latin binomial):** Dùng `font-sans italic` (ví dụ: *Hippocampus kuda*).
  - **Căn đều văn bản (`text-justify`):** Toàn bộ đoạn văn nội dung, tóm tắt, mô tả phải dùng `text-justify` (không căn trái/phải/giữa cho khối văn bản mô tả).
- **`font-mono` (`JetBrains Mono`):** Số liệu tổng quan, mã phân loại, tọa độ GPS, độ sâu, ngày tháng.

## 4. Bo góc, Độ nổi & Tiện ích
- **Bo góc:** `rounded-md` (`8px`) cho nút bấm/input, `rounded-xl` (`12px`) cho card và khung ảnh, `rounded-2xl` (`16px`) cho hộp giới thiệu/modal.
- **Utility classes trong `app/globals.css`:**
  - `glass-panel`: Dùng cho Header nổi (`PublicHeader`) hoặc modal/popover (không dùng lên vùng chứa ảnh cần nhìn rõ phía sau).
  - `glass-badge`: Tag nổi nhẹ cho chú thích góc ảnh.
  - `card-elevated`: Card nền trắng `#FFFFFF`, viền `1px solid #E4E4E7`, bo góc `12px`, bóng `shadow-card`.
- **Helper & Icon:**
  - Dùng `cn()` tại [`src/lib/cn.ts`](../src/lib/cn.ts) (`clsx` + `tailwind-merge`).
  - Dùng icon từ `lucide-react` (riêng icon mạng xã hội Facebook/YouTube dùng inline SVG trong `PublicFooter.tsx` vì `lucide-react` v1+ không còn export 2 icon này).
