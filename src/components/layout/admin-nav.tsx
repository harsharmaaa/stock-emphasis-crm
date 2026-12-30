"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Layers,
  History,
  Settings,
  ShieldCheck,
  X,
  Sparkles,
  ChevronDown,
  ChevronRight,
  Inbox,
  UserPlus,
  UserX,
  Clock,
  UserCheck,
  Archive,
  CheckSquare,
  Receipt,
  PanelLeftClose,
  PanelLeftOpen,
  Mail,
  MailCheck,
  Building2,
  UserCheck2,
  SlidersHorizontal,
  ScrollText,
  CreditCard,
  FileText,
  MessageSquare,
  Search,
  Upload,
  Share2,
  KeyRound,
  Wrench,
} from "lucide-react";
import { Badge } from "@/src/components/ui/Badge";
import { BrandLogo } from "@/src/components/shared/brand-logo";
import { usePermission } from "@/src/features/permissions/permission-context";
import { getPendingTrialsCountAction } from "@/src/features/trials/actions";
import { getPendingPaymentsCountAction } from "@/src/features/payments/actions";
import { getPendingInvoicesCountAction } from "@/src/features/invoices/actions";

interface AdminNavProps {
  isOpen: boolean;
  onClose: () => void;
  adminName: string;
  adminEmail: string;
  adminRole?: string;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  asideRef?: React.RefObject<HTMLElement | null>;
}

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

const QUICK_ITEMS: NavItem[] = [
  {
    title: "Overview",
    href: "/admin",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    title: "Search",
    href: "/admin/search",
    icon: Search,
    exact: false,
  },
];

const APPROVAL_CHILDREN: NavItem[] = [
  {
    title: "Trial",
    href: "/admin/approvals/trials",
    icon: ScrollText,
  },
  {
    title: "Payment",
    href: "/admin/approvals/payments",
    icon: CheckSquare,
  },
  {
    title: "Invoice",
    href: "/admin/approvals/invoices",
    icon: Receipt,
  },
];

const ACCORDION_GROUPS: NavGroup[] = [
  {
    id: "leads",
    title: "Leads",
    items: [
      { title: "Add Lead", href: "/admin/leads/add", icon: UserPlus, exact: true },
      { title: "All Leads", href: "/admin/leads", icon: Inbox, exact: true },
      { title: "Allot Leads", href: "/admin/leads/allot", icon: Share2, exact: true },
      { title: "Upload Leads", href: "/admin/leads/upload", icon: Upload, exact: true },
      { title: "Fetch Limit", href: "/admin/fetch-limits", icon: SlidersHorizontal, exact: false },
      { title: "Unfollowed", href: "/admin/leads?status=UNFOLLOWED", icon: UserX },
      { title: "Unread", href: "/admin/leads?status=UNREAD", icon: Mail },
      { title: "Read", href: "/admin/leads?status=READ", icon: MailCheck },
      { title: "Follow-ups", href: "/admin/leads?status=FOLLOW_UP", icon: Clock },
      { title: "Trials", href: "/admin/leads?status=TRIAL", icon: Sparkles },
      { title: "Clients", href: "/admin/leads?status=CLIENT", icon: UserCheck },
      { title: "Disposed", href: "/admin/leads?status=DISPOSED", icon: Archive },
    ],
  },
  {
    id: "history",
    title: "History & Reports",
    items: [
      { title: "Trial History", href: "/admin/history/trials", icon: ScrollText },
      { title: "Payment History", href: "/admin/history/payments", icon: CreditCard },
      { title: "Invoice History", href: "/admin/history/invoices", icon: FileText },
      { title: "Invoice Reports", href: "/admin/reports", icon: Receipt },
    ],
  },
  {
    id: "team",
    title: "Team",
    items: [
      { title: "User Management", href: "/admin/users", icon: Users, exact: false },
      { title: "Employee Profiles", href: "/admin/profiles", icon: UserCheck2, exact: false },
      { title: "Departments", href: "/admin/departments", icon: Building2, exact: false },
      { title: "Teams", href: "/admin/teams", icon: Layers, exact: false },
      { title: "Activity Log", href: "/admin/activity", icon: History, exact: false },
    ],
  },
  {
    id: "communication",
    title: "Communication",
    items: [
      { title: "Team Chat", href: "/admin/chat", icon: MessageSquare, exact: false },
      { title: "Email", href: "/admin/email", icon: Mail, exact: false },
    ],
  },
  {
    id: "settings",
    title: "Settings",
    items: [
      { title: "System Settings", href: "/admin/settings", icon: Settings, exact: true },
      { title: "Role Permissions", href: "/admin/settings/permissions", icon: KeyRound, exact: false },
      { title: "Configuration", href: "/admin/settings/configuration", icon: Wrench, exact: false },
    ],
  },
];

function getActiveGroupId(pathname: string): string | null {
  if (
    pathname.startsWith("/admin/leads") ||
    pathname.startsWith("/admin/fetch-limits")
  ) {
    return "leads";
  }
  if (
    pathname.startsWith("/admin/history") ||
    pathname.startsWith("/admin/reports")
  ) {
    return "history";
  }
  if (
    pathname.startsWith("/admin/users") ||
    pathname.startsWith("/admin/profiles") ||
    pathname.startsWith("/admin/departments") ||
    pathname.startsWith("/admin/teams") ||
    pathname.startsWith("/admin/activity")
  ) {
    return "team";
  }
  if (
    pathname.startsWith("/admin/chat") ||
    pathname.startsWith("/admin/email")
  ) {
    return "communication";
  }
  if (pathname.startsWith("/admin/settings")) {
    return "settings";
  }
  return null;
}

export function AdminNav({
  isOpen,
  onClose,
  adminName,
  adminEmail,
  adminRole = "ADMIN",
  isCollapsed = false,
  onToggleCollapse,
  onMouseEnter,
  onMouseLeave,
  asideRef,
}: AdminNavProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { can } = usePermission();
  const canChat = can((p) => p.communication.enabled && p.communication.chating);
  const canInternalMail = can(
    (p) => p.communication.enabled && p.communication.internalMailing
  );

  // Single-open accordion state, auto-expanded for active route
  const [openGroupId, setOpenGroupId] = useState<string | null>(() =>
    getActiveGroupId(pathname)
  );
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    const matched = getActiveGroupId(pathname);
    if (matched) {
      setOpenGroupId(matched);
    }
  }

  const [approvalsExpanded, setApprovalsExpanded] = useState<boolean>(() =>
    pathname.startsWith("/admin/approvals")
  );

  const [pendingTrialCount, setPendingTrialCount] = useState<number>(0);
  const [pendingPaymentCount, setPendingPaymentCount] = useState<number>(0);
  const [pendingInvoiceCount, setPendingInvoiceCount] = useState<number>(0);

  useEffect(() => {
    getPendingTrialsCountAction().then((res) => {
      if (res.success && res.count !== undefined) {
        setPendingTrialCount(res.count);
      }
    });
    getPendingPaymentsCountAction().then((res) => {
      if (res.success && res.count !== undefined) {
        setPendingPaymentCount(res.count);
      }
    });
    getPendingInvoicesCountAction().then((res) => {
      if (res.success && res.count !== undefined) {
        setPendingInvoiceCount(res.count);
      }
    });
  }, [pathname]);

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

  const totalPendingApprovals =
    pendingTrialCount + pendingPaymentCount + pendingInvoiceCount;

  const isLinkActive = (item: NavItem) => {
    const [itemPath, itemQuery] = item.href.split("?");
    if (pathname !== itemPath && item.exact) return false;
    if (!item.exact && !pathname.startsWith(itemPath)) return false;

    if (itemQuery) {
      if (pathname !== itemPath) return false;
      const itemParams = new URLSearchParams(itemQuery);
      let matches = true;
      itemParams.forEach((val, key) => {
        if (searchParams?.get(key) !== val) {
          matches = false;
        }
      });
      return matches;
    }

    if (item.exact) {
      if (itemPath === "/admin/leads") {
        const currentStatus = searchParams?.get("status");
        return !currentStatus || currentStatus === "ALL";
      }
      return pathname === itemPath;
    }
    return pathname.startsWith(itemPath);
  };

  const toggleAccordionGroup = (groupId: string) => {
    setOpenGroupId((prev) => (prev === groupId ? null : groupId));
  };

  const renderLinkItem = (item: NavItem, collapsed: boolean) => {
    const IconComponent = item.icon;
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
  };

  const renderNavContent = (collapsed: boolean) => {
    const isApprovalsActive = pathname.startsWith("/admin/approvals");

    return (
      <div className="flex h-full flex-col justify-between bg-white/80 dark:bg-[#080d19]/85 backdrop-blur-2xl border-r border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-slate-100 transition-colors duration-200">
        <div className="flex-1 flex flex-col min-h-0">
          {/* Brand Header */}
          <div
            className={`flex items-center border-b border-slate-200/80 dark:border-white/[0.08] ${
              collapsed ? "justify-center px-3 py-3.5" : "justify-between gap-2 px-4 py-3.5"
            }`}
          >
            <Link
              href="/admin"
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

          {/* Navigation Content */}
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-4 scrollbar-thin">
            {/* Always-Visible Top Quick Items: Overview, Search, Approvals */}
            <nav className="space-y-1">
              {QUICK_ITEMS.map((item) => renderLinkItem(item, collapsed))}

              {/* Approvals Quick Item with Live Count Badge */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setApprovalsExpanded((prev) => !prev)}
                  title={collapsed ? `Approvals (${totalPendingApprovals})` : undefined}
                  aria-expanded={approvalsExpanded}
                  className={`w-full group relative flex items-center ${
                    collapsed ? "justify-center px-2 py-2.5" : "justify-between px-3.5 py-2"
                  } rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    isApprovalsActive
                      ? "bg-[#4F6DF5]/12 dark:bg-[#4F6DF5]/20 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/30 font-semibold"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/70 dark:hover:bg-white/[0.06] border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CheckSquare
                      className={`size-4.5 shrink-0 transition-colors ${
                        isApprovalsActive
                          ? "text-[#4F6DF5] dark:text-[#60A5FA]"
                          : "text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200"
                      }`}
                    />
                    {!collapsed && <span className="truncate">Approvals</span>}
                  </div>

                  {collapsed ? (
                    totalPendingApprovals > 0 && (
                      <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-500" />
                    )
                  ) : (
                    <div className="flex items-center gap-1.5">
                      {totalPendingApprovals > 0 && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white shadow-2xs">
                          {totalPendingApprovals}
                        </span>
                      )}
                      <ChevronDown
                        className={`size-3 text-slate-400 transition-transform duration-150 ${
                          approvalsExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  )}
                </button>

                {approvalsExpanded && !collapsed && (
                  <div className="pl-6 space-y-1 pt-0.5">
                    {APPROVAL_CHILDREN.map((child) => {
                      const ChildIcon = child.icon;
                      const childActive =
                        pathname === child.href || pathname.startsWith(child.href);
                      const count =
                        child.title === "Trial"
                          ? pendingTrialCount
                          : child.title === "Payment"
                            ? pendingPaymentCount
                            : pendingInvoiceCount;

                      return (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={onClose}
                          className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                            childActive
                              ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] font-bold border border-[#4F6DF5]/30"
                              : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100/60 dark:hover:bg-white/[0.04]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 truncate">
                            <ChildIcon className="size-3.5 text-slate-400" />
                            <span className="truncate">{child.title}</span>
                          </div>
                          {count > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                              {count}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </nav>

            <div className="border-t border-slate-200/70 dark:border-white/[0.06]" />

            {/* Single-Open Accordion Groups */}
            <div className="space-y-2">
              {ACCORDION_GROUPS.map((group) => {
                const visibleItems = group.items.filter(
                  (item) =>
                    (item.href !== "/admin/chat" || canChat) &&
                    (item.href !== "/admin/email" || canInternalMail)
                );

                if (visibleItems.length === 0) return null;

                const isOpenGroup = openGroupId === group.id;

                // In collapsed icon-rail mode, show the active group's primary icon or first item
                if (collapsed) {
                  return (
                    <div key={group.id} className="space-y-1">
                      {visibleItems.slice(0, 2).map((item) => renderLinkItem(item, true))}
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
                        {visibleItems.map((item) => renderLinkItem(item, false))}
                      </nav>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Admin Identity & Collapse Footer */}
        <div className="p-3 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/60 dark:bg-white/[0.02] space-y-2">
          <div
            className={`flex items-center ${
              collapsed ? "justify-center p-2" : "gap-3 p-2.5"
            } rounded-xl bg-white/70 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] shadow-2xs`}
          >
            <div className="flex items-center justify-center size-8 rounded-lg bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] font-bold text-xs border border-[#4F6DF5]/25 shrink-0">
              {adminName.slice(0, 2).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {adminName}
                  </span>
                  <Badge tone="info">{adminRole}</Badge>
                  <ShieldCheck className="size-3 text-[#4F6DF5] dark:text-[#60A5FA] shrink-0" />
                </div>
                <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                  {adminEmail}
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
  };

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
