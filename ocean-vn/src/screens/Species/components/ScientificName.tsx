import React from "react";
import {
  getScientificNameSegments,
  type ScientificNameSource,
} from "../speciesHelpers";

interface ScientificNameProps {
  item: ScientificNameSource;
  className?: string;
}

/**
 * Hiển thị tên khoa học chuẩn danh pháp quốc tế (ICZN / ICN):
 * Chỉ in nghiêng phần Chi, Phân chi, Loài, Phân loài/Thứ (kể cả trong biệt tên);
 * giữ chữ đứng cho dấu ngoặc, sp./cf./var., syn./[= ...] và tác giả/năm.
 */
export default function ScientificName({
  item,
  className,
}: ScientificNameProps) {
  const segments = getScientificNameSegments(item);

  return (
    <span className={className}>
      {segments.map((seg, index) => (
        <span
          key={index}
          className={seg.italic ? "italic" : "not-italic"}
        >
          {seg.text}
        </span>
      ))}
    </span>
  );
}
