"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/src/lib/cn";
import AdminModal from "@/src/screens/Admin/components/AdminModal";
import { isLightHexColor } from "@/src/screens/Species/speciesHelpers";
import type { ThreatenedLevelRecord } from "@/src/types";
import type { ThreatenedLevelUpsertPayload } from "../service";

interface ThreatenedLevelFormModalProps {
  open: boolean;
  initialItem: ThreatenedLevelRecord | null;
  suggestedLevel: number;
  isSaving?: boolean;
  serverError?: string | null;
  onClose: () => void;
  onSubmit: (payload: ThreatenedLevelUpsertPayload) => void;
}

const HEX_COLOR_PATTERN = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const CODE_PATTERN = /^[A-Za-z0-9_-]{1,5}$/;

function normalizeHexForColorInput(raw: string): string {
  const trimmed = raw.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, a, b, c] = trimmed;
    return `#${a}${a}${b}${b}${c}${c}`.toUpperCase();
  }
  return "#FFFFFF";
}

function ThreatenedLevelFormModalContent({
  initialItem,
  suggestedLevel,
  isSaving = false,
  serverError = null,
  onClose,
  onSubmit,
}: Omit<ThreatenedLevelFormModalProps, "open">) {
  const [levelInput, setLevelInput] = useState(
    String(initialItem?.level ?? suggestedLevel)
  );
  const [threatenedCode, setThreatenedCode] = useState(
    initialItem?.threatened_code ?? ""
  );
  const [label, setLabel] = useState(initialItem?.label ?? "");
  const [hexColor, setHexColor] = useState(
    initialItem?.hex_color?.trim() || "#F9E814"
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const errorMessage = validationError ?? serverError;
  const previewHex = HEX_COLOR_PATTERN.test(hexColor.trim())
    ? normalizeHexForColorInput(hexColor)
    : "#E4E4E7";
  const previewCode = threatenedCode.trim().toUpperCase() || "CODE";
  const previewLabel = label.trim() || "Tên mức phân loại";
  const previewLight = isLightHexColor(previewHex);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const parsedLevel = Number(levelInput);
    if (
      !levelInput.trim() ||
      !Number.isInteger(parsedLevel) ||
      parsedLevel < 0 ||
      parsedLevel > 100
    ) {
      setValidationError("Thứ tự cấp bậc phải là số nguyên từ 0 đến 100.");
      return;
    }

    const trimmedCode = threatenedCode.trim().toUpperCase();
    if (!CODE_PATTERN.test(trimmedCode)) {
      setValidationError(
        "Mã ký hiệu phải gồm 1–5 ký tự chữ/số không dấu (ví dụ: NE, VU, CR)."
      );
      return;
    }

    const trimmedLabel = label.trim();
    if (!trimmedLabel || trimmedLabel.length > 200) {
      setValidationError("Nhãn phân loại là bắt buộc (tối đa 200 ký tự).");
      return;
    }

    const trimmedHex = hexColor.trim();
    if (!HEX_COLOR_PATTERN.test(trimmedHex)) {
      setValidationError(
        "Mã màu hex không hợp lệ (ví dụ: #F9E814 hoặc #FFFFFF)."
      );
      return;
    }

    setValidationError(null);
    onSubmit({
      level: parsedLevel,
      threatened_code: trimmedCode,
      label: trimmedLabel,
      hex_color: normalizeHexForColorInput(trimmedHex),
    });
  }

  return (
    <AdminModal
      open
      onClose={isSaving ? () => {} : onClose}
      title={
        initialItem
          ? `Chỉnh sửa mức IUCN: ${initialItem.threatened_code}`
          : "Thêm mức đe dọa IUCN mới"
      }
      description={
        initialItem
          ? "Nếu thay đổi mã ký hiệu, các loài đang gắn mã này sẽ tự động được cập nhật theo."
          : "Mức mới sẽ hiển thị trong bộ lọc, thanh thang đo IUCN, bản đồ và kiểm tra import Excel."
      }
      maxWidthClassName="max-w-lg"
      footer={
        <>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="h-9 rounded-md border border-border bg-background px-4 text-xs font-medium text-foreground-secondary hover:bg-surface-muted disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="threatened-level-form"
            disabled={isSaving}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-foreground px-4 text-xs font-semibold text-background hover:bg-foreground-secondary disabled:opacity-60"
          >
            {isSaving && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isSaving
                ? "Đang lưu..."
                : initialItem
                  ? "Lưu thay đổi"
                  : "Tạo mức IUCN"}
            </span>
          </button>
        </>
      }
    >
      <form
        id="threatened-level-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        {errorMessage && (
          <div className="rounded-md border border-status-danger/30 bg-status-danger-soft px-3.5 py-2.5 text-xs font-medium text-status-danger">
            {errorMessage}
          </div>
        )}

        <div className="rounded-md border border-border bg-surface p-3">
          <p className="mb-2 text-[11px] font-medium text-foreground-muted">
            Xem trước huy hiệu hiển thị
          </p>
          <div className="flex items-center justify-between gap-3">
            <span
              style={{
                backgroundColor: previewHex,
                color: previewLight ? "#0f172a" : "#ffffff",
              }}
              className={cn(
                "inline-flex items-center rounded border px-2 py-1 font-mono text-xs font-bold leading-none",
                previewLight ? "border-border-strong" : "border-black/15"
              )}
            >
              {previewCode}
            </span>
            <span className="truncate text-xs font-medium text-foreground">
              {previewLabel}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Mã ký hiệu (Code) <span className="text-brand-coral">*</span>
            </label>
            <input
              type="text"
              maxLength={5}
              value={threatenedCode}
              disabled={isSaving}
              onChange={(e) => {
                setValidationError(null);
                setThreatenedCode(e.target.value.toUpperCase());
              }}
              placeholder="Ví dụ: VU, EN, CR"
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm uppercase focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-foreground">
              Thứ tự thang đo (0–100) <span className="text-brand-coral">*</span>
            </label>
            <input
              type="number"
              min={0}
              max={100}
              value={levelInput}
              disabled={isSaving}
              onChange={(e) => {
                setValidationError(null);
                setLevelInput(e.target.value);
              }}
              className="h-9 w-full rounded-md border border-border-strong bg-background px-3 font-mono text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Nhãn phân loại tiếng Việt <span className="text-brand-coral">*</span>
          </label>
          <input
            type="text"
            maxLength={200}
            value={label}
            disabled={isSaving}
            onChange={(e) => {
              setValidationError(null);
              setLabel(e.target.value);
            }}
            placeholder="Ví dụ: Sắp nguy cấp"
            className="h-9 w-full rounded-md border border-border-strong bg-background px-3 text-sm focus:border-foreground focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-foreground">
            Màu hiển thị (Hex) <span className="text-brand-coral">*</span>
          </label>
          <div className="flex items-center gap-2.5">
            <input
              type="color"
              value={normalizeHexForColorInput(hexColor)}
              disabled={isSaving}
              onChange={(e) => {
                setValidationError(null);
                setHexColor(e.target.value.toUpperCase());
              }}
              aria-label="Chọn màu từ bảng màu"
              className="h-9 w-12 cursor-pointer rounded border border-border-strong bg-background p-1 disabled:opacity-60"
            />
            <input
              type="text"
              maxLength={10}
              value={hexColor}
              disabled={isSaving}
              onChange={(e) => {
                setValidationError(null);
                setHexColor(e.target.value.toUpperCase());
              }}
              placeholder="#F9E814"
              className="h-9 flex-1 rounded-md border border-border-strong bg-background px-3 font-mono text-sm uppercase focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>
      </form>
    </AdminModal>
  );
}

export default function ThreatenedLevelFormModal({
  open,
  initialItem,
  suggestedLevel,
  isSaving = false,
  serverError = null,
  onClose,
  onSubmit,
}: ThreatenedLevelFormModalProps) {
  if (!open) return null;
  return (
    <ThreatenedLevelFormModalContent
      key={initialItem?.id ?? "new"}
      initialItem={initialItem}
      suggestedLevel={suggestedLevel}
      isSaving={isSaving}
      serverError={serverError}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
}
