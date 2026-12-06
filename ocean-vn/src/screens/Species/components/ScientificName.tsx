import React from "react";
import type { Species } from "@/src/types";
import { getScientificNameSegments } from "../speciesHelpers";

interface ScientificNameProps {
  item: Species;
  className?: string;
}

/**
 * Hiển thị tên khoa học chuẩn danh pháp quốc tế (ICZN):
 * Chỉ in nghiêng phần Chi, Loài, Phân loài; giữ chữ đứng cho sp./cf./tác giả & năm.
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
