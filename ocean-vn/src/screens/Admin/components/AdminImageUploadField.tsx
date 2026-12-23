"use client";

import React, { useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Trash2, UploadCloud } from "lucide-react";
import { getOptimizedCloudinaryUrl } from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export interface AdminImageFieldValue {
  url: string;
  cloudinary_public_id: string | null;
  pendingFile: File | null;
}

interface AdminImageUploadFieldProps {
  id: string;
  label: string;
  required?: boolean;
  previewShape?: "portrait" | "logo" | "qr";
  value: AdminImageFieldValue;
  disabled?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  folderHint: string;
  onChange: (next: AdminImageFieldValue) => void;
}

export function LocalFilePreviewImg({
  file,
  alt,
  className,
}: {
  file: File;
  alt: string;
  className: string;
}) {
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const node = imgRef.current;
    if (!node) return;
    const url = URL.createObjectURL(file);
    node.src = url;
    return () => {
      URL.revokeObjectURL(url);
      node.removeAttribute("src");
    };
  }, [file]);

  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={imgRef} alt={alt} className={className} />;
}

export default function AdminImageUploadField({
  id,
  label,
  required = false,
  previewShape = "portrait",
  value,
  disabled = false,
  allowClear = true,
  placeholder = "https://...",
  folderHint,
  onChange,
}: AdminImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFileError("Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP...).");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setFileError("Dung lượng ảnh tối đa 10 MB.");
      return;
    }

    setFileError(null);
    onChange({
      url: value.url,
      cloudinary_public_id: value.cloudinary_public_id,
      pendingFile: file,
    });
  }

  function handleClearImage() {
    setFileError(null);
    onChange({
      url: "",
      cloudinary_public_id: null,
      pendingFile: null,
    });
  }

  function handleManualUrlChange(nextUrl: string) {
    setFileError(null);
    onChange({
      url: nextUrl,
      cloudinary_public_id:
        nextUrl.trim() === value.url.trim()
          ? value.cloudinary_public_id
          : null,
      pendingFile: null,
    });
  }

  const trimmedUrl = value.url.trim();
  const remotePreviewUrl =
    !value.pendingFile && trimmedUrl
      ? getOptimizedCloudinaryUrl(trimmedUrl, "card")
      : null;
  const hasPreview = Boolean(value.pendingFile || remotePreviewUrl);

  const previewFrameClass =
    previewShape === "logo"
      ? "h-20 w-32 bg-white p-1.5"
      : previewShape === "qr"
        ? "h-24 w-24 bg-white p-1.5"
        : "h-24 w-20 bg-surface-muted";

  const previewImageClass =
    previewShape === "portrait"
      ? "h-full w-full object-cover"
      : "h-full w-full object-contain";

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="block text-xs font-medium text-foreground">
          {label} {required && <span className="text-brand-coral">*</span>}
        </label>
        <span className="font-mono text-[10px] text-foreground-subtle">
          {folderHint}
        </span>
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface/60 p-3 sm:flex-row sm:items-start">
        <div
          className={cn(
            "flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-border text-foreground-subtle",
            previewFrameClass
          )}
        >
          {value.pendingFile ? (
            <LocalFilePreviewImg
              file={value.pendingFile}
              alt="Xem trước ảnh"
              className={previewImageClass}
            />
          ) : remotePreviewUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={remotePreviewUrl}
              alt="Xem trước ảnh"
              className={previewImageClass}
            />
          ) : (
            <ImageIcon className="h-5 w-5" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              id={`${id}-file`}
              type="file"
              accept="image/*"
              disabled={disabled}
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted disabled:opacity-60"
            >
              <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {hasPreview ? "Chọn ảnh khác" : "Tải ảnh từ máy"}
              </span>
            </button>

            {(allowClear || value.pendingFile) && hasPreview && (
              <button
                type="button"
                disabled={disabled}
                onClick={handleClearImage}
                className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground-muted transition-colors hover:text-status-danger disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{allowClear ? "Gỡ ảnh" : "Bỏ ảnh đã chọn"}</span>
              </button>
            )}
          </div>

          {value.pendingFile ? (
            <p className="truncate font-mono text-[11px] text-brand-steel-dark">
              Chờ upload lên Cloudinary khi lưu: {value.pendingFile.name}
            </p>
          ) : value.cloudinary_public_id ? (
            <p className="truncate font-mono text-[11px] text-status-safe">
              Cloudinary ID: {value.cloudinary_public_id}
            </p>
          ) : null}

          {fileError && (
            <p className="text-xs font-medium text-status-danger">{fileError}</p>
          )}

          <div className="space-y-1">
            <input
              id={id}
              type="text"
              disabled={disabled}
              value={value.url}
              onChange={(e) => handleManualUrlChange(e.target.value)}
              placeholder={placeholder}
              className="h-8 w-full rounded-md border border-border bg-background px-2.5 font-mono text-xs text-foreground placeholder:text-foreground-subtle focus:border-foreground focus:outline-none disabled:opacity-60"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
