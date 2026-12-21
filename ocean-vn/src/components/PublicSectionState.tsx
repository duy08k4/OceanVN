import React from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/src/lib/cn";

interface PublicErrorNoticeProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  isRetrying?: boolean;
  compact?: boolean;
  className?: string;
}

export function PublicErrorNotice({
  title = "Không thể tải dữ liệu lúc này",
  message,
  onRetry,
  isRetrying = false,
  compact = false,
  className,
}: PublicErrorNoticeProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-status-danger/30 bg-status-danger-soft text-center",
        compact ? "px-4 py-6" : "px-6 py-10 sm:py-12",
        className
      )}
    >
      <AlertCircle
        className={cn(
          "text-status-danger",
          compact ? "h-6 w-6" : "h-8 w-8"
        )}
        aria-hidden="true"
      />
      <h3
        className={cn(
          "font-semibold text-foreground",
          compact ? "mt-2 text-sm" : "mt-3 text-base"
        )}
      >
        {title}
      </h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-foreground-muted sm:text-sm">
        {message}
      </p>
      {onRetry && (
        <button
          type="button"
          disabled={isRetrying}
          onClick={onRetry}
          className="motion-btn mt-4 inline-flex items-center gap-1.5 rounded-md border border-border-strong bg-background px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface disabled:opacity-60"
        >
          <RefreshCw
            className={cn("h-3.5 w-3.5", isRetrying && "animate-spin")}
            aria-hidden="true"
          />
          <span>{isRetrying ? "Đang tải lại..." : "Thử lại"}</span>
        </button>
      )}
    </div>
  );
}

export function PublicUpdatingBadge({
  label = "Đang cập nhật dữ liệu...",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <span
      aria-live="polite"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-brand-sky/30 bg-brand-sky-soft px-2.5 py-0.5 text-[11px] font-medium text-brand-sky-dark",
        className
      )}
    >
      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
