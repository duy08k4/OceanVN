"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import { cn } from "@/src/lib/cn";

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  maxWidthClassName?: string;
  dismissible?: boolean;
  backdropClassName?: string;
  zIndexClassName?: string;
  onBodyScroll?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export default function AdminModal({
  open,
  onClose,
  title,
  description,
  maxWidthClassName = "max-w-lg",
  dismissible = true,
  backdropClassName = "bg-foreground/25",
  zIndexClassName = "z-50",
  onBodyScroll,
  footer,
  children,
}: AdminModalProps) {
  useEffect(() => {
    if (!open || !dismissible) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return (
    <div
      className={cn(
        "fixed inset-0 flex items-center justify-center p-4",
        zIndexClassName,
        backdropClassName
      )}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={dismissible ? onClose : undefined}
    >
      <div
        className={cn(
          "flex max-h-[90vh] w-full flex-col overflow-hidden rounded-lg border border-border bg-background shadow-elevated",
          maxWidthClassName
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-foreground">{title}</h2>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-foreground-muted">
                {description}
              </p>
            )}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-foreground-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div
          onScroll={onBodyScroll}
          className="flex-1 overflow-y-auto px-5 py-5 sm:px-6"
        >
          {children}
        </div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-5 py-3 sm:px-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
