"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Layers,
  ScrollText,
  CreditCard,
  FileText,
  PhoneCall,
  Activity,
  PhoneForwarded,
  SlidersHorizontal,
  TrendingUp,
  Receipt,
  X,
  Sparkles,
  ChevronDown,
  ChevronRight,
  PanelLeftClose,
  PanelLeftOpen,
  Briefcase,
  MessageSquare,
  Mail,
  Database,
  Wrench,
} from "lucide-react";
import { Badge } from "@/src/components/ui/Badge";
import { BrandLogo } from "@/src/components/shared/brand-logo";
import type { PermissionMatrix } from "@/src/features/permissions/types";

interface ManagerNavProps {
  isOpen: boolean;
  onClose: () => void;
  managerName: string;
  managerEmail: string;
  managerRole?: string;
  permissionContext?: {
    bypassAll: boolean;
    useRoleFallback: boolean;
    effective: PermissionMatrix;
  } | null;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  asideRef?: React.RefObject<HTMLElement | null>;
}

interface NavItem {
  title: string;
  href?: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | null;
  exact?: boolean;
  status: "active" | "upcoming";
  tooltip?: string;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

const QUICK_ITEMS: NavItem[] = [
  {
    title: "Dashboard",
    href: "/manager",
    icon: LayoutDashboard,
    exact: true,
    status: "active",
  },
  {
    title: "Teams Led",
    href: "/manager/teams",
    icon: Layers,
    exact: false,
    status: "active",
  },
  {
    title: "Direct Reports",
    href: "/manager/employees",
    icon: Users,
    exact: false,
    status: "active",
  },
];

const ACCORDION_GROUPS: NavGroup[] = [
  {
    id: "history",
    title: "History",
    items: [
      {
        title: "Trial History",
        href: "/manager/history/trials",
        icon: ScrollText,
        status: "active",
      },
      {
        title: "Payment History",
        href: "/manager/history/payments",
        icon: CreditCard,
        status: "active",
      },
      {
        title: "Invoice History",
        href: "/manager/history/invoices",
        icon: FileText,
        status: "active",
      },
    ],
  },
  {
    id: "calling",
    title: "Calling",
    items: [
      {
        title: "Call Report",
        href: "/manager/calling/reports",
        icon: PhoneCall,
        status: "active",
      },
      {
        title: "Call Monitor",
        href: "/manager/calling/monitor",
        icon: Activity,
        badge: "Upcoming",
        status: "upcoming",
        tooltip: "Live team calling status, active extensions, and agent monitor scheduled for Phase 2.",
      },
      {
        title: "Call Logs",
        href: "/manager/calling/logs",
        icon: PhoneForwarded,
        badge: "Upcoming",
        status: "upcoming",
        tooltip: "Historical call CDR recordings and agent call logs scheduled for Phase 2.",
      },
      {
        title: "Settings",
        href: "/manager/calling/settings",
        icon: SlidersHorizontal,
        badge: "Upcoming",
        status: "upcoming",
        tooltip: "Calling extensions and telephony integration settings scheduled for Phase 2.",
      },
    ],
  },
  {
    id: "reports",
    title: "Reports",
    items: [
      {
        title: "Tips",
        href: "/manager/reports/tips",
        icon: TrendingUp,
        badge: "Upcoming",
        status: "upcoming",
        tooltip: "Advisory stock tips & recommendation logs scheduled for Phase 2.",
      },
      {
        title: "Invoice",
        href: "/manager/reports/invoices",
        icon: Receipt,
        status: "active",
        tooltip: "Team billing, GST split, and tax invoice reconciliation report.",
      },
    ],
  },
  {
    id: "communication",
    title: "Communication",
    items: [
      {
        title: "Team Chat",
        href: "/manager/chat",
        icon: MessageSquare,
        exact: false,
        status: "active",
      },
      {
        title: "Email",
        href: "/manager/email",
        icon: Mail,
        exact: false,
        status: "active",
      },
    ],
  },
  {
    id: "lead-tools",
    title: "Lead Tools",
    items: [
      {
        title: "Lead Sources",
        href: "/admin/settings/lead-sources",
        icon: Database,
        status: "active",
      },
      {
        title: "Lead Operations",
        href: "/admin/settings/configuration/lead-operations",
        icon: Wrench,
        status: "active",
      },
    ],
  },
];

function getActiveGroupId(pathname: string): string | null {
  if (
    pathname.startsWith("/admin/settings/lead-sources") ||
    pathname.startsWith("/admin/settings/configuration/lead-operations")
  ) {
    return "lead-tools";
  }
  if (pathname.startsWith("/manager/history")) return "history";
  if (pathname.startsWith("/manager/calling")) return "calling";
  if (pathname.startsWith("/manager/reports")) return "reports";
  if (pathname.startsWith("/manager/chat") || pathname.startsWith("/manager/email")) {
    return "communication";
  }
  return null;
}

export function ManagerNav({
  isOpen,
  onClose,
  managerName,
  managerEmail,
  managerRole = "MANAGER",
  permissionContext = null,
  isCollapsed = false,
  onToggleCollapse,
  onMouseEnter,
  onMouseLeave,
  asideRef,
}: ManagerNavProps) {
  const pathname = usePathname();
  const [openGroupId, setOpenGroupId] = useState<string | null>(() =>
    getActiveGroupId(pathname)
  );
  const [prevPathname, setPrevPathname] = useState(pathname);
  const [activeNotice, setActiveNotice] = useState<string | null>(null);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    const matched = getActiveGroupId(pathname);
    if (matched) {
      setOpenGroupId(matched);
    }
  }

  const isItemVisible = (item: NavItem): boolean => {
    if (!permissionContext || permissionContext.bypassAll) {
      return true;
    }
    const eff = permissionContext.effective;
    switch (item.href) {
      case "/manager/history/trials":
        return eff.trial.enabled;
      case "/manager/history/payments":
        return eff.payment.enabled;
      case "/manager/history/invoices":
        return eff.invoice.enabled;
      case "/manager/calling/reports":
        return eff.callingReport.enabled;
      case "/manager/calling/monitor":
        return eff.callingReport.enabled && eff.callingReport.callMonitor;
      case "/manager/calling/logs":
        return eff.callingReport.enabled && eff.callingReport.callingLogs;
      case "/manager/calling/settings":
        return eff.callingReport.enabled && eff.callingReport.serverSettings;
      case "/manager/reports/tips":
        return eff.report.enabled && eff.report.tips;
      case "/manager/reports/invoices":
        return eff.report.enabled && eff.report.invoice;
      case "/manager/chat":
        return eff.communication.enabled && eff.communication.chating;
      case "/manager/email":
        return eff.communication.enabled && eff.communication.internalMailing;
      case "/admin/settings/lead-sources":
        return eff.leadUpload.leadSourceEnabled;
      case "/admin/settings/configuration/lead-operations":
        return Boolean(
          eff.leadOperation.leadTransfer ||
            eff.leadOperation.sourceTransfer ||
            eff.leadOperation.leadRecycle ||
            eff.leadOperation.export ||
            eff.leadOperation.bulkDispose ||
            eff.leadOperation.bulkDelete ||
            eff.leadOperation.deleteForever
        );
      default:
        return true;
    }
  };

  // Close mobile drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Clear notice after 3.5 seconds
  useEffect(() => {
    if (!activeNotice) return;
    const timer = setTimeout(() => setActiveNotice(null), 3500);
    return () => clearTimeout(timer);
  }, [activeNotice]);

  const toggleAccordionGroup = (groupId: string) => {
    setOpenGroupId((prev) => (prev === groupId ? null : groupId));
  };

  const isLinkActive = (item: NavItem) => {
    if (!item.href) return false;
    if (item.exact) {
      return pathname === item.href;
    }
    return pathname.startsWith(item.href);
  };

  const renderNavItem = (item: NavItem, collapsed: boolean) => {
    const IconComponent = item.icon;

    if (item.status === "active" && item.href) {
      const active = isLinkActive(item);

      return (
        <Link
          key={item.href}
          href={item.href}
          prefetch={true}
          onClick={onClose}
          title={collapsed ? item.title : undefined}
          className={`group relative flex items-center ${
            collapsed ? "justify-center px-2 py-2.5" : "justify-between px-3.5 py-2"
          } rounded-xl text-xs font-medium transition-all ${
            active
              ? "bg-[#4F6DF5]/12 dark:bg-[#4F6DF5]/20 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/30 dark:border-[#4F6DF5]/40 font-semibold shadow-2xs"
              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-white/[0.06] border border-transparent"
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <IconComponent
              className={`size-4.5 shrink-0 transition-colors ${
                active
                  ? "text-[#4F6DF5] dark:text-[#60A5FA]"
                  : "text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200"
              }`}
            />
            {!collapsed && <span className="truncate">{item.title}</span>}
          </div>

          {active && !collapsed && (
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-l-full bg-[#4F6DF5] dark:bg-[#60A5FA] shadow-[0_0_8px_rgba(79,109,245,0.6)]" />
          )}
        </Link>
      );
    }

    return (
      <button
        key={item.title}
        type="button"
        onClick={() =>
          setActiveNotice(
            item.tooltip || `${item.title} is scheduled for Phase 2 development.`
          )
        }
        title={collapsed ? `${item.title} (Upcoming)` : item.tooltip}
        className={`w-full group relative flex items-center ${
          collapsed ? "justify-center px-2 py-2.5" : "justify-between px-3.5 py-2"
        } rounded-xl text-xs font-medium text-slate-400 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900/60 transition-all border border-transparent cursor-pointer`}
        aria-disabled="true"
      >
        <div className="flex items-center gap-3 min-w-0">
          <IconComponent className="size-4 shrink-0 text-slate-400 dark:text-slate-400 group-hover:text-slate-500 dark:group-hover:text-slate-400 transition-colors" />
          {!collapsed && (
            <span className="truncate text-slate-500 dark:text-slate-400">
              {item.title}
            </span>
          )}
        </div>

        {!collapsed && item.badge && <Badge tone="info">{item.badge}</Badge>}
      </button>
    );
  };

  const renderNavContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col justify-between bg-white/80 dark:bg-[#080d19]/85 backdrop-blur-2xl border-r border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 transition-colors duration-200">
      <div className="flex-1 flex flex-col min-h-0">
        {/* Brand Header */}
        <div
          className={`flex items-center border-b border-slate-200/80 dark:border-white/[0.08] ${
            collapsed ? "justify-center px-3 py-3.5" : "justify-between gap-2 px-4 py-3.5"
          }`}
        >
          <Link
            href="/manager"
            className={`flex items-center group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] rounded-xl min-w-0 ${
              collapsed ? "justify-center" : "flex-1"
            }`}
            onClick={onClose}
          >
            <BrandLogo variant="sidebar" collapsed={collapsed} />
          </Link>

          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Close navigation"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Notice Banner for upcoming items */}
        {activeNotice && !collapsed && (
          <div className="mx-3 mt-3 p-2.5 rounded-xl bg-[#4F6DF5]/10 dark:bg-[#4F6DF5]/15 border border-[#4F6DF5]/25 dark:border-[#4F6DF5]/30 text-slate-900 dark:text-slate-100 text-xs flex items-start gap-2 animate-in fade-in slide-in-from-top-1 duration-200">
            <Sparkles className="size-4 text-[#4F6DF5] dark:text-[#60A5FA] shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="font-semibold text-[11px] text-[#4F6DF5] dark:text-[#60A5FA]">Roadmap Module</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                {activeNotice}
              </p>
            </div>
            <button
              onClick={() => setActiveNotice(null)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded transition-colors"
              aria-label="Dismiss notice"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}

        {/* Navigation Content */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4 scrollbar-thin">
          {/* Top-Level Quick Items */}
          <nav className="space-y-1">
            {QUICK_ITEMS.filter(isItemVisible).map((item) =>
              renderNavItem(item, collapsed)
            )}
          </nav>

          <div className="border-t border-slate-200/70 dark:border-white/[0.06]" />

          {/* Single-Open Accordion Groups */}
          <div className="space-y-2">
            {ACCORDION_GROUPS.map((group) => {
              const visibleItems = group.items.filter(isItemVisible);
              if (visibleItems.length === 0) return null;

              const isOpenGroup = openGroupId === group.id;

              if (collapsed) {
                return (
                  <div key={group.id} className="space-y-1">
                    {visibleItems.slice(0, 2).map((item) => renderNavItem(item, true))}
                  </div>
                );
              }

              return (
                <div key={group.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => toggleAccordionGroup(group.id)}
                    aria-expanded={isOpenGroup}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                      isOpenGroup
                        ? "text-[#4F6DF5] dark:text-[#60A5FA] bg-[#4F6DF5]/5"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100/60 dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <span>{group.title}</span>
                    {isOpenGroup ? (
                      <ChevronDown className="size-3.5" />
                    ) : (
                      <ChevronRight className="size-3.5" />
                    )}
                  </button>

                  {isOpenGroup && (
                    <nav className="space-y-0.5 pl-0.5">
                      {visibleItems.map((item) => renderNavItem(item, false))}
                    </nav>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Manager Identity & Collapse Footer */}
      <div className="p-3 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-white/[0.02] space-y-2">
        <div
          className={`flex items-center ${
            collapsed ? "justify-center p-2" : "gap-3 p-2.5"
          } rounded-xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] shadow-2xs`}
        >
          <div className="flex items-center justify-center size-8 rounded-lg bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] font-bold text-xs border border-[#4F6DF5]/25 shrink-0">
            {managerName.slice(0, 2).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {managerName}
                </span>
                <Badge tone="info">{managerRole}</Badge>
                <Briefcase className="size-3 text-[#4F6DF5] dark:text-[#60A5FA] shrink-0" />
              </div>
              <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                {managerEmail}
              </p>
            </div>
          )}
        </div>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex w-full items-center justify-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-transparent transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar (w-64)" : "Collapse sidebar (w-20)"}
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" />
            ) : (
              <>
                <PanelLeftClose className="size-4" />
                <span className="text-[11px]">Collapse sidebar</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside
        ref={asideRef}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        className={`hidden lg:block shrink-0 h-screen sticky top-0 z-30 transition-all duration-200 ${
          isCollapsed ? "w-20" : "w-64"
        }`}
      >
        {renderNavContent(isCollapsed)}
      </aside>

      {/* Mobile Drawer Overlay */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
            onClick={onClose}
          />
          <div className="fixed inset-y-0 left-0 w-72 max-w-full shadow-2xl animate-in slide-in-from-left duration-200">
            {renderNavContent(false)}
          </div>
        </div>
      )}
    </>
  );
}
