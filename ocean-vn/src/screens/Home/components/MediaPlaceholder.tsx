import React from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import {
  type CloudinaryImageVariant,
  getOptimizedCloudinaryUrl,
} from "@/src/lib/cloudinary";
import { cn } from "@/src/lib/cn";

interface MediaPlaceholderProps {
  imageUrl?: string;
  alt: string;
  aspectHint?: string;
  className?: string;
  priority?: boolean;
  variant?: "banner" | "card";
  cloudinaryVariant?: CloudinaryImageVariant;
}

/**
 * Renders a real field photograph when `imageUrl` is provided,
 * or a color-neutral placeholder frame preserving exact aspect proportions.
 */
export default function MediaPlaceholder({
  imageUrl,
  alt,
  aspectHint,
  className,
  priority = false,
  variant = "card",
  cloudinaryVariant,
}: MediaPlaceholderProps) {
  if (imageUrl) {
    const resolvedVariant =
      cloudinaryVariant ?? (variant === "banner" ? "full" : "card");
    return (
      <Image
        src={getOptimizedCloudinaryUrl(imageUrl, resolvedVariant)}
        alt={alt}
        fill
        priority={priority}
        className={cn("object-cover", className)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={cn(
        "relative flex h-full w-full items-center justify-center overflow-hidden bg-surface-muted text-foreground-subtle",
        className
      )}
    >
      {/* Subtle minimal ocean horizon vector so layout feels balanced before real photos are added */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1200 400"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path
          d="M0 270 C 240 220, 460 320, 720 265 C 940 220, 1080 285, 1200 250 L 1200 400 L 0 400 Z"
          fill="#E4E4E7"
          fillOpacity="0.65"
        />
        <path
          d="M0 315 C 280 280, 520 355, 820 305 C 1000 275, 1110 325, 1200 305 L 1200 400 L 0 400 Z"
          fill="#5E85B1"
          fillOpacity="0.14"
        />
        <path
          d="M0 355 C 320 330, 620 375, 920 345 C 1060 332, 1140 355, 1200 345 L 1200 400 L 0 400 Z"
          fill="#38A9F4"
          fillOpacity="0.12"
        />
      </svg>

      {variant === "card" && (
        <div className="relative z-10 flex flex-col items-center gap-1.5 px-4 text-center">
          <ImageIcon className="h-6 w-6 text-foreground-subtle/80" aria-hidden="true" />
          {aspectHint && (
            <span className="font-mono text-[11px] font-medium text-foreground-subtle">
              {aspectHint}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
