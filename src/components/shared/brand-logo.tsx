"use client";

import Image from "next/image";
import { cn } from "@/src/lib/utils";

export interface BrandLogoProps {
  variant?: "sidebar" | "login";
  collapsed?: boolean;
  portalLabel?: string;
  className?: string;
}

/**
 * Official Stock Emphasis Brand Logo.
 * Uses the official square logo asset on a clean white backplate so its
 * colors and white background remain crisp on both light and dark surfaces.
 */
export function BrandLogo({
  variant = "sidebar",
  collapsed = false,
  className,
}: BrandLogoProps) {
  if (variant === "login") {
    return (
      <div
        className={cn(
          "mx-auto flex items-center justify-center w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-white p-2.5 border border-slate-200/80 dark:border-white/15 shadow-md",
          className
        )}
      >
        <Image
          src="/stock-emphasis.png"
          alt="Stock Emphasis"
          width={128}
          height={128}
          priority
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  if (collapsed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center size-11 p-0.5 rounded-xl bg-white border border-slate-200/80 dark:border-white/15 shadow-xs shrink-0 overflow-hidden transition-transform group-hover:scale-105",
          className
        )}
      >
        <Image
          src="/stock-emphasis.png"
          alt="Stock Emphasis"
          width={44}
          height={44}
          priority
          className="w-full h-full object-contain"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-center justify-center w-full h-14 px-2 rounded-xl bg-white border border-slate-200/80 dark:border-white/15 shadow-xs overflow-hidden transition-transform group-hover:scale-[1.02]",
        className
      )}
    >
      <Image
        src="/stock-emphasis.png"
        alt="Stock Emphasis"
        width={156}
        height={156}
        priority
        className="w-[144px] h-[144px] shrink-0 object-contain"
      />
    </div>
  );
}
