# OceanVN Design System & UI Theme

Tài liệu này mô tả hệ thống theme chuẩn của **OceanVN** — nền tảng dữ liệu mở miễn phí về sinh vật biển Việt Nam, phục vụ đồng thời **người dùng phổ thông** và **nhà nghiên cứu khoa học**.

## 1. Nguyên tắc thiết kế cốt lõi
- **Light-only (`#FFFFFF`):** Chỉ dùng giao diện sáng để đảm bảo đọc tài liệu dài, bảng phân loại học và xem ảnh sinh vật chuẩn màu. Không bật auto dark mode.
- **Tôn ảnh chụp thực địa (Field Photography First):** Đa số ảnh trong hệ thống là ảnh chụp thực địa dưới nước/ngoài biển (ánh sáng & màu sắc tự nhiên, không đồng đều). Do đó toàn bộ màu nền trung tính dùng tông **Neutral Zinc** (không pha xanh) và tuyệt đối không phủ màu/gradient lên ảnh để tránh sai lệch màu sắc sinh vật.
- **Kính & Chiều sâu tiết chế (Restrained Glass & Elevation):**
  - Hiệu ứng kính mờ (`glass-panel`, `glass-badge`) chỉ dùng cho **header nổi, modal, dropdown, thanh tìm kiếm nổi và nhãn/tag nổi trên ảnh**.
  - Card nội dung thông thường giữ **nền trắng (`#FFFFFF`), viền mảnh (`border-border`), bo góc `10px–12px` (`rounded-xl`) và bóng đổ nhẹ (`shadow-card`)**.

## 2. Bảng màu & Token Tailwind CSS v4
Tất cả token được khai báo trong [`app/globals.css`](../app/globals.css) qua `@theme inline`.

### Màu thương hiệu (lấy từ logo OceanVN)
| Token Tailwind | Giá trị | Vai trò sử dụng |
|---|---|---|
| `bg-background` / `text-foreground` | `#FFFFFF` / `#000000` | Nền trang chính & chữ chính độ tương phản cao |
| `brand-sky` (`bg-brand-sky`, `text-brand-sky`) | `#38A9F4` | Điểm nhấn tương tác, trạng thái active, focus ring, highlight |
| `brand-sky-dark` / `brand-sky-soft` | `#1D92DF` / `#EEF8FF` | Trạng thái hover / nền tint xanh nhạt cho pill & info box |
| `brand-steel` (`bg-brand-steel`, `text-brand-steel`) | `#5E85B1` | Màu xanh phụ, liên kết học thuật, tiêu đề phụ, icon phân loại |
| `brand-steel-dark` / `brand-steel-soft` | `#486B94` / `#F0F5FA` | Hover / nền tint phụ cho tag & section phụ |
| `brand-coral` (`bg-brand-coral`, `text-brand-coral`) | `#F64E45` | **Chỉ chiếm ~5% giao diện**: CTA quan trọng, cảnh báo, lỗi, nhãn bảo tồn nguy cấp (IUCN EN/CR) |
| `brand-coral-dark` / `brand-coral-soft` | `#D9382F` / `#FEF2F2` | Hover / nền nhẹ cho cảnh báo & trạng thái nguy cấp |

> **Lưu ý độ tương phản:** Không đặt chữ trắng nhỏ trực tiếp lên nền `#38A9F4` (độ tương phản thấp). Nếu dùng nút nền `#38A9F4` hãy ưu tiên chữ đen `#000000`, hoặc dùng nền `#000000` / `#5E85B1` với chữ trắng `#FFFFFF`.

### Màu trung tính (Neutral Zinc — không pha xanh)
| Token Tailwind | Giá trị | Vai trò |
|---|---|---|
| `surface` | `#FAFAFA` | Nền phụ nhẹ (header bảng, sidebar phụ, khu vực phụ) |
| `surface-muted` | `#F4F4F5` | Nền input, tag trung tính, skeleton |
| `foreground-secondary` | `#3F3F46` | Đoạn văn mô tả chính, nội dung chi tiết |
| `foreground-muted` | `#52525B` | Chú thích ảnh thực địa, tên tác giả, metadata |
| `foreground-subtle` | `#71717A` | Placeholder, nhãn nhỏ |
| `border` / `border-strong` | `#E4E4E7` / `#D4D4D8` | Viền 1px mảnh cho card, bảng, input |

### Màu trạng thái (Semantic / Bảo tồn)
- An toàn (`status-safe` / `status-safe-soft`): `#15803D` / `#F0FDF4`
- Sắp nguy cấp / Lưu ý (`status-warning` / `status-warning-soft`): `#B45309` / `#FFFBEB`
- Nguy cấp / Lỗi (`status-danger` / `status-danger-soft`): `#F64E45` / `#FEF2F2`

## 3. Typography
Cấu hình qua `next/font/google` trong [`app/layout.tsx`](../app/layout.tsx) (đều hỗ trợ `subsets: ["vietnamese", "latin"]`):
- **`font-sans` (`Inter`):** Toàn bộ giao diện, tiêu đề, văn bản tiếng Việt.
  - **Tên khoa học (Latin binomial):** Dùng `font-sans italic` (ví dụ: *Hippocampus kuda*).
- **`font-mono` (`JetBrains Mono`):** Mã phân loại, tọa độ GPS, độ sâu, số lượng mẫu, bảng số liệu.

## 4. Bo góc, Độ nổi & Utility có sẵn
- **Bo góc:** `rounded-md` (`8px`) cho nút bấm/input, `rounded-xl` (`12px`) cho card và khung ảnh thực địa, `rounded-2xl` (`16px`) cho modal/drawer.
- **Utility classes trong `app/globals.css`:**
  - `glass-panel`: Nền trắng mờ (`rgba(255,255,255,0.82)` + `backdrop-blur(14px)` + `shadow-glass`) dùng cho Header nổi, Modal, Popover.
  - `glass-badge`: Nền trắng mờ nhẹ (`backdrop-blur(10px)`) cho tag nổi đặt trên góc ảnh thực địa.
  - `card-elevated`: Card nền trắng `#FFFFFF`, viền `1px solid #E4E4E7`, bo góc `12px`, bóng `shadow-card`.
- **Helper & Icon:**
  - Dùng `cn()` tại [`src/lib/cn.ts`](../src/lib/cn.ts) (`clsx` + `tailwind-merge`).
  - Dùng icon từ `lucide-react` (nét mảnh, đồng nhất).
