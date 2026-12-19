import type { ReactNode } from "react";
import { cn } from "@/src/lib/utils";
import { Breadcrumbs, type BreadcrumbItem } from "./Breadcrumbs";

export interface PageHeaderProps {
  /** Page or section title */
  title: ReactNode;
  /** Explanatory description */
  description?: string;
  /** Optional breadcrumb trail rendered above the header */
  breadcrumbs?: readonly BreadcrumbItem[];
  /** Action buttons rendered on the right (wraps below title on phones) */
  actions?: ReactNode;
  /** Heading semantic level: 1 (default page title), 2, or 3 */
  level?: 1 | 2 | 3;
  /** Custom CSS classes for the outer wrapper */
  className?: string;
}

/**
 * PageHeader Component — Stock Emphasis CRM UI Kit
 *
 * Page title header with optional breadcrumbs, subtitle, and action buttons.
 * Uses semantic heading tags (h1, h2, h3) and responsive layout.
 */
export function PageHeader({
  title,
  description,
  breadcrumbs,
  actions,
  level = 1,
  className,
}: PageHeaderProps) {
  const Heading = `h${level}` as "h1" | "h2" | "h3";

  const headingSizeClass =
    level === 1
      ? "text-2xl sm:text-[30px] leading-tight"
      : level === 2
        ? "text-xl sm:text-2xl leading-snug"
        : "text-lg sm:text-xl leading-snug";

  return (
    <div
      className={cn(
        "pt-6 px-1 pb-4 border-b border-slate-200/80 dark:border-white/[0.08]",
        className
      )}
    >
      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className="mb-2">
          <Breadcrumbs items={breadcrumbs} />
        </div>
      )}

      <div className="page-header">
        <div className="flex items-stretch gap-3 min-w-0">
          <span
            aria-hidden="true"
            className="w-1.5 rounded-full bg-gradient-to-b from-[#4F6DF5] via-[#60A5FA] to-[#22D3EE] shrink-0 shadow-[0_0_12px_rgba(79,109,245,0.3)]"
          />
          <div className="min-w-0">
            <Heading
              className={cn(
                "m-0 font-extrabold tracking-tight text-slate-900 dark:text-white",
                headingSizeClass
              )}
            >
              {title}
            </Heading>
            {description && (
              <p className="mt-1.5 mb-0 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {description}
              </p>
            )}
          </div>
        </div>

        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </div>
  );
}
