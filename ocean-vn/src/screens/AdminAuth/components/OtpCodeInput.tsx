"use client";

import React, { useRef } from "react";
import { cn } from "@/src/lib/cn";

interface OtpCodeInputProps {
  value: string;
  onChange: (next: string) => void;
  hasError?: boolean;
  idPrefix?: string;
}

export default function OtpCodeInput({
  value,
  onChange,
  hasError = false,
  idPrefix = "otp-digit",
}: OtpCodeInputProps) {
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: 6 }, (_, idx) => value[idx] ?? "");

  function updateAt(index: number, char: string) {
    const clean = char.replace(/\D/g, "");
    if (!clean) {
      const nextDigits = [...digits];
      nextDigits[index] = "";
      onChange(nextDigits.join(""));
      return;
    }

    if (clean.length > 1) {
      const merged = (
        digits.slice(0, index).join("") +
        clean +
        digits.slice(index + clean.length).join("")
      ).slice(0, 6);
      onChange(merged);
      const focusIdx = Math.min(index + clean.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const nextDigits = [...digits];
    nextDigits[index] = clean;
    onChange(nextDigits.join(""));
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  return (
    <div className="grid grid-cols-6 gap-2">
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            inputRefs.current[index] = el;
          }}
          id={`${idPrefix}-${index}`}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          maxLength={6}
          value={digit}
          aria-label={`Chữ số OTP thứ ${index + 1}`}
          onChange={(e) => updateAt(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          className={cn(
            "h-12 w-full rounded-lg border bg-background text-center font-mono text-lg font-bold text-foreground transition-colors focus:outline-none focus:ring-2",
            hasError
              ? "border-status-danger focus:border-status-danger focus:ring-status-danger/20"
              : "border-border-strong focus:border-brand-sky focus:ring-brand-sky/20"
          )}
        />
      ))}
    </div>
  );
}
