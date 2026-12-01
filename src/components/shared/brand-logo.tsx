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
  portalLabel,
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

  return (
    <div className={cn("flex items-center gap-3 min-w-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center rounded-xl bg-white border border-slate-200/80 dark:border-white/15 shadow-xs shrink-0 overflow-hidden transition-transform group-hover:scale-105",
          collapsed ? "size-9 p-1" : "size-11 p-1"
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

      {!collapsed && portalLabel && (
        <div className="min-w-0">
          <span className="block text-[10px] font-bold uppercase tracking-widest text-[#4F6DF5] dark:text-[#60A5FA]">
            Workspace
          </span>
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
            {portalLabel}
          </h2>
        </div>
      )}
    </div>
  );
}
