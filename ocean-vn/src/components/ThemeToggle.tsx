"use client";

import React, { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/src/lib/cn";
import { useTheme } from "./ThemeProvider";

interface ThemeToggleProps {
  className?: string;
  showLabel?: boolean;
}

const noopSubscribe = () => () => {};

export default function ThemeToggle({
  className,
  showLabel = false,
}: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();
  const isHydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );

  const isDark = isHydrated && theme === "dark";
  const labelText = isDark ? "Chế độ sáng" : "Chế độ tối";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={labelText}
      title={labelText}
      aria-pressed={isDark}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-md border border-border bg-background text-foreground transition-colors hover:bg-surface-muted",
        showLabel ? "h-8 px-2.5 text-xs font-medium" : "h-9 w-9",
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
      ) : (
        <Moon
          className="h-4 w-4 shrink-0 text-foreground-secondary"
          aria-hidden="true"
        />
      )}
      {showLabel && (
        <span className="hidden xl:inline">{isDark ? "Tối" : "Sáng"}</span>
      )}
    </button>
  );
}
