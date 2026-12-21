"use client";

import React from "react";
import { Download, FileSpreadsheet, FolderOpen } from "lucide-react";
import { cn } from "@/src/lib/cn";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import ScientificName from "@/src/screens/Species/components/ScientificName";
import type { ThreatenedSpeciesLevel } from "@/src/types";

export type SpeciesImportGuideTab = "excel" | "images";

interface SpeciesImportGuideModalProps {
  activeTab: SpeciesImportGuideTab | null;
  onTabChange: (nextTab: SpeciesImportGuideTab) => void;
  onClose: () => void;
  threatenedLevels: ThreatenedSpeciesLevel[];
}

export const STRUCTURE_TEMPLATE_URL = "/file/Structure.xlsx";

export default function SpeciesImportGuideModal({
  activeTab,
  onTabChange,
  onClose,
  threatenedLevels,
}: SpeciesImportGuideModalProps) {
  return (
    <AdminModal
      open={activeTab !== null}
      onClose={onClose}
      title="Hướng dẫn chuẩn bị file Excel & Thư mục ảnh"
      description="Quy tắc trình bày bảng dữ liệu theo Structure.xlsx và cách đặt tên ảnh để hệ thống tự đối khớp chính xác."
      maxWidthClassName="max-w-3xl"
      backdropClassName="bg-black/55 backdrop-blur-[2px]"
      zIndexClassName="z-[70]"
      footer={
        <>
          <a
            href={STRUCTURE_TEMPLATE_URL}
            download="Structure.xlsx"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-brand-sky bg-brand-sky-soft px-3.5 text-xs font-semibold text-brand-sky-dark transition-colors hover:bg-brand-sky hover:text-white"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tải file cấu trúc mẫu (.xlsx)</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-md bg-foreground px-4 text-xs font-semibold text-background transition-colors hover:bg-foreground-secondary"
          >
            Đã hiểu
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          role="tablist"
          aria-label="Chọn phần hướng dẫn"
          className="flex flex-wrap gap-1.5 rounded-md border border-border bg-surface p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "excel"}
            onClick={() => onTabChange("excel")}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === "excel"
                ? "bg-background font-semibold text-foreground shadow-2xs"
                : "text-foreground-muted hover:text-foreground"
            )}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>1. Cấu trúc file Excel</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "images"}
            onClick={() => onTabChange("images")}
            className={cn(
              "inline-flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === "images"
                ? "bg-background font-semibold text-foreground shadow-2xs"
                : "text-foreground-muted hover:text-foreground"
            )}
          >
            <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>2. Quy tắc thư mục ảnh</span>
          </button>
        </div>

        {activeTab === "excel" && (
          <div className="space-y-4 text-xs leading-relaxed text-foreground-secondary">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-brand-sky/40 bg-brand-sky-soft/70 px-3.5 py-2.5 text-foreground">
              <div className="space-y-0.5">
                <p className="font-semibold">
                  File cấu trúc chuẩn: <span className="font-mono">Structure.xlsx</span>
                </p>
                <p className="text-[11px] text-foreground-muted">
                  Cột bắt buộc duy nhất là <strong className="text-foreground">Tên khoa học (species)</strong>; các cột khác để trống nếu chưa có dữ liệu.
                </p>
              </div>
              <a
                href={STRUCTURE_TEMPLATE_URL}
                download="Structure.xlsx"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-brand-sky bg-background px-3 text-xs font-semibold text-brand-sky-dark transition-colors hover:bg-brand-sky hover:text-white"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tải Structure.xlsx</span>
              </a>
            </div>

            <div className="space-y-2 rounded-md border border-border bg-surface p-3.5">
              <h3 className="text-xs font-semibold text-foreground">
                Nguyên tắc khi 1 loài có nhiều giá trị (Tên tiếng Việt, Tài liệu tham khảo, Tọa độ)
              </h3>
              <ul className="list-disc space-y-1.5 pl-4 text-foreground-secondary">
                <li>
                  <strong className="text-foreground">1 ô = 1 giá trị:</strong> Không gộp nhiều tên tiếng Việt, nhiều tài liệu hay nhiều tọa độ vào chung 1 ô cách nhau bởi dấu phẩy hoặc xuống dòng.
                </li>
                <li>
                  <strong className="text-foreground">Tách xuống nhiều dòng cùng Tên khoa học:</strong> Mỗi tọa độ (<span className="font-mono">Lat</span> + <span className="font-mono">Long</span>), mỗi tên tiếng Việt hoặc mỗi tài liệu tham khảo đặt trên một dòng riêng.
                </li>
                <li>
                  <strong className="text-foreground">Không dùng Merge Cells (gộp ô):</strong> Từ dòng thứ 2 trở đi phải điền lại đúng <span className="font-mono">Tên khoa học</span> để hệ thống gộp thành 1 loài; các cột thông tin đơn (<span className="font-mono">Nhóm</span>, <span className="font-mono">Ngành</span>, <span className="font-mono">Mô tả</span>, <span className="font-mono">IUCN</span>...) có thể lặp lại như file mẫu hoặc để trống ở dòng phụ.
                </li>
                <li>
                  <strong className="text-foreground">Ô chưa có dữ liệu hãy để trống:</strong> Tránh gõ {"\""}Chưa có{"\""} hay {"\""}-{"\""} nếu không muốn hệ thống lưu chữ đó làm dữ liệu thật.
                </li>
              </ul>

              <div className="overflow-x-auto rounded border border-border bg-background">
                <table className="w-full min-w-[640px] text-left text-[11px]">
                  <thead className="border-b border-border bg-surface-muted text-foreground">
                    <tr>
                      <th className="px-2.5 py-1.5 font-semibold">Tên khoa học (species)</th>
                      <th className="px-2.5 py-1.5 font-semibold">Nhóm</th>
                      <th className="px-2.5 py-1.5 font-semibold">IUCN</th>
                      <th className="px-2.5 py-1.5 font-semibold">Tên tiếng Việt</th>
                      <th className="px-2.5 py-1.5 font-semibold">Tài liệu tham khảo</th>
                      <th className="px-2.5 py-1.5 font-semibold">Lat</th>
                      <th className="px-2.5 py-1.5 font-semibold">Long</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono">
                    <tr>
                      <td className="px-2.5 py-1.5 font-sans text-foreground">
                        <ScientificName item={{ species: "Isopora palifera (Lamarck, 1816)" }} />
                      </td>
                      <td className="px-2.5 py-1.5 font-sans">San hô cứng</td>
                      <td className="px-2.5 py-1.5">NE</td>
                      <td className="px-2.5 py-1.5 font-sans">San hô tấm phủ</td>
                      <td className="px-2.5 py-1.5">https://tai-lieu-1</td>
                      <td className="px-2.5 py-1.5">16.151419°</td>
                      <td className="px-2.5 py-1.5">108.260551°</td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 font-sans text-foreground">
                        <ScientificName item={{ species: "Isopora palifera (Lamarck, 1816)" }} />
                      </td>
                      <td className="px-2.5 py-1.5 text-foreground-subtle">—</td>
                      <td className="px-2.5 py-1.5 text-foreground-subtle">—</td>
                      <td className="px-2.5 py-1.5 font-sans">San hô vảy</td>
                      <td className="px-2.5 py-1.5">https://tai-lieu-2</td>
                      <td className="px-2.5 py-1.5">15.968627°</td>
                      <td className="px-2.5 py-1.5">108.489859°</td>
                    </tr>
                    <tr>
                      <td className="px-2.5 py-1.5 font-sans text-foreground">
                        <ScientificName item={{ species: "Isopora palifera (Lamarck, 1816)" }} />
                      </td>
                      <td className="px-2.5 py-1.5 text-foreground-subtle">—</td>
                      <td className="px-2.5 py-1.5 text-foreground-subtle">—</td>
                      <td className="px-2.5 py-1.5 text-foreground-subtle">—</td>
                      <td className="px-2.5 py-1.5 text-foreground-subtle">—</td>
                      <td className="px-2.5 py-1.5">12.170035°</td>
                      <td className="px-2.5 py-1.5">109.307140°</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-foreground-muted">
                Dấu <span className="font-mono">—</span> trong bảng minh họa biểu thị ô để trống trong Excel. Hệ thống sẽ gộp 3 dòng trên thành 1 loài duy nhất có 2 tên tiếng Việt, 2 tài liệu và 3 tọa độ.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-md border border-border bg-background p-3">
                <h4 className="font-semibold text-foreground">
                  Tọa độ, Độ dài & Nhiều sheet
                </h4>
                <ul className="list-disc space-y-1 pl-4 text-foreground-muted">
                  <li>
                    <span className="font-mono text-foreground">Lat</span> (-90..90) và <span className="font-mono text-foreground">Long</span> (-180..180) phải đủ cặp trên cùng dòng; hỗ trợ ký hiệu <span className="font-mono">°</span> và dấu phẩy thập phân.
                  </li>
                  <li>
                    Tên khoa học ≤ 255 ký tự; Nhóm/Ngành/Lớp/Bộ/Họ/Giống ≤ 100 ký tự; mỗi Tên tiếng Việt ≤ 100 ký tự.
                  </li>
                  <li>
                    File <span className="font-mono">.xlsx</span> có nhiều sheet sẽ tự bật danh sách để bạn chọn đúng sheet dữ liệu.
                  </li>
                </ul>
              </div>

              <div className="space-y-2 rounded-md border border-border bg-background p-3">
                <h4 className="font-semibold text-foreground">
                  Mã tình trạng bảo tồn IUCN hợp lệ
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {threatenedLevels.map((level) => (
                    <span
                      key={level.code}
                      className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[11px] text-foreground"
                      title={level.label}
                    >
                      {level.code}
                      <span className="font-sans text-foreground-muted">
                        {" "}— {level.label}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "images" && (
          <div className="space-y-4 text-xs leading-relaxed text-foreground-secondary">
            <div className="rounded-md border border-brand-sky/40 bg-brand-sky-soft/70 px-3.5 py-2.5 text-foreground">
              <p className="font-semibold">
                Nguyên tắc khớp ảnh: Chỉ cần tên file (hoặc tên thư mục cha) chứa cụm Tên khoa học!
              </p>
              <p className="mt-0.5 text-[11px] text-foreground-muted">
                Hệ thống tự động bỏ số thứ tự đầu file, dấu gạch dưới, dấu gạch ngang, phần mở rộng và phần tác giả/năm khi đối khớp.
              </p>
            </div>

            <div className="space-y-2 rounded-md border border-border bg-surface p-3.5">
              <h3 className="text-xs font-semibold text-foreground">
                Thứ tự ưu tiên khớp ảnh & Ví dụ hợp lệ
              </h3>
              <ul className="list-disc space-y-1.5 pl-4">
                <li>
                  <strong className="text-foreground">Khớp tên đầy đủ có tác giả/năm:</strong>{" "}
                  <span className="font-mono text-foreground">15. Isopora palifera (Lamarck, 1816).jpg</span> hoặc <span className="font-mono text-foreground">Isopora palifera (Lamarck, 1816)_mat_tren.png</span>.
                </li>
                <li>
                  <strong className="text-foreground">Khớp tên bỏ tác giả/năm:</strong>{" "}
                  <span className="font-mono text-foreground">Isopora palifera.jpg</span>, <span className="font-mono text-foreground">Isopora_palifera_2.webp</span>.
                </li>
                <li>
                  <strong className="text-foreground">Khớp theo thư mục chứa ảnh:</strong>{" "}
                  Nếu đặt nhiều ảnh trong thư mục con theo từng loài (vd <span className="font-mono text-foreground">Acropora millepora/anh1.jpg</span>, <span className="font-mono text-foreground">anh2.jpg</span>), hệ thống vẫn tự khớp vào đúng loài <span className="font-mono">Acropora millepora</span>.
                </li>
                <li>
                  <strong className="text-foreground">Khớp gần đúng lỗi đánh máy nhỏ:</strong> Hỗ trợ tự sửa sai khác tối đa 1–2 ký tự đánh máy duy nhất (vd <span className="font-mono">Acopora</span> vs <span className="font-mono">Acropora</span>).
                </li>
              </ul>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-md border border-border bg-background p-3">
                <h4 className="font-semibold text-foreground">
                  Định dạng ảnh hỗ trợ
                </h4>
                <p className="text-foreground-muted">
                  Hỗ trợ <span className="font-mono text-foreground">.jpg, .jpeg, .jfif, .png, .webp, .avif, .bmp, .gif</span> và tự nhận diện cả file ảnh bị mất đuôi mở rộng thông qua chữ ký nhị phân (magic bytes).
                </p>
              </div>
              <div className="space-y-1.5 rounded-md border border-border bg-background p-3">
                <h4 className="font-semibold text-foreground">
                  Ảnh chính & Ảnh chưa khớp
                </h4>
                <p className="text-foreground-muted">
                  Một loài có thể nhận nhiều ảnh; ảnh đầu tiên mặc định làm <strong className="text-foreground">Ảnh chính</strong> (đổi được ở danh sách xem trước). Ảnh chưa khớp không bị đẩy lên Cloudinary.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminModal>
  );
}
