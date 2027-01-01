"use client";

import { useState, useEffect, useRef, useSyncExternalStore, Suspense } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { ManagerNav } from "./manager-nav";
import { EmailQuickMenu } from "./email-quick-menu";
import { WelcomeToast } from "@/src/components/shared/welcome-toast";
import { PaymentCelebrationListener } from "@/src/components/shared/payment-celebration-listener";
import { stopViewAsAction } from "@/src/features/auth/view-as-actions";
import { ViewAsReadOnlyProvider } from "./view-as-context";
import type { PermissionMatrix } from "@/src/features/permissions/types";
import { usePermission } from "@/src/features/permissions/permission-context";
import { isLeadStatusTabAllowed } from "@/src/features/permissions/utils";
import {
  getManagerLeadsAction,
  type ManagerLeadItem,
} from "@/src/features/manager/lead-actions";
import { filterQuickRoutes } from "@/src/lib/navbar-quick-routes";
import {
  Menu,
  Briefcase,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  Loader2,
  ChevronDown,
  UserPlus,
  Smile,
  EyeOff,
  Eye,
  CalendarClock,
  ScrollText,
  Contact,
  MessageSquare,
  Lightbulb,
  X,
  ArrowLeft,
  Upload,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/EmptyState";

interface ManagerShellProps {
  managerName: string;
  managerEmail: string;
  managerRole?: string;
  permissionContext?: {
    bypassAll: boolean;
    useRoleFallback: boolean;
    effective: PermissionMatrix;
  } | null;
  impersonatedByAdminId?: string;
  impersonatorName?: string;
  children: React.ReactNode;
}

// External store for theme management to prevent hydration mismatches and cascading re-renders
const themeListeners = new Set<() => void>();

function subscribeTheme(callback: () => void) {
  themeListeners.add(callback);
  window.addEventListener("storage", callback);
  return () => {
    themeListeners.delete(callback);
    window.removeEventListener("storage", callback);
  };
}

function getThemeSnapshot(): "dark" | "light" {
  if (typeof window === "undefined") return "dark";
  try {
    const stored = localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") return stored;
    return "dark";
  } catch {
    return "dark";
  }
}

function getServerThemeSnapshot(): "dark" | "light" {
  return "dark";
}

export function ManagerShell({
  managerName,
  managerEmail,
  managerRole = "MANAGER",
  permissionContext = null,
  impersonatedByAdminId,
  impersonatorName,
  children,
}: ManagerShellProps) {
  const [isExitingViewAs, setIsExitingViewAs] = useState(false);

  const handleExitViewAs = async () => {
    if (isExitingViewAs) return;
    setIsExitingViewAs(true);
    try {
      await stopViewAsAction();
      window.location.assign("/admin");
    } catch {
      setIsExitingViewAs(false);
    }
  };
  const router = useRouter();
  const pathname = usePathname();
  const { can } = usePermission();
  const showLeadsMenu = can((p) => p.leads.enabled);
  const canAddLead = can((p) => p.leads.enabled && p.leads.sections.addLead);
  const canChat = can((p) => p.communication.enabled && p.communication.chating);
  const canInternalMail = can(
    (p) => p.communication.enabled && p.communication.internalMailing
  );

  const [chatUnreadCount, setChatUnreadCount] = useState(0);

  useEffect(() => {
    if (!canChat) return;

    let active = true;
    let unreadSyncTimer: ReturnType<typeof setTimeout> | null = null;
    const sendHeartbeat = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/chat/heartbeat", {
          method: "POST",
          cache: "no-store",
        });
        if (!res.ok || !active) return;
        const data = (await res.json()) as { totalUnread?: number };
        if (typeof data.totalUnread === "number") {
          setChatUnreadCount(data.totalUnread);
        }
      } catch {
        // Ignore transient network errors for background heartbeat
      }
    };

    void sendHeartbeat();
    const interval = setInterval(() => {
      void sendHeartbeat();
    }, 45_000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void sendHeartbeat();
      }
    };
    const onUnreadUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ totalUnread?: number }>).detail;
      if (typeof detail?.totalUnread === "number") {
        const nextCount = detail.totalUnread;
        if (unreadSyncTimer) clearTimeout(unreadSyncTimer);
        unreadSyncTimer = setTimeout(() => {
          if (active) {
            setChatUnreadCount(nextCount);
          }
        }, 0);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("se-chat-unread-updated", onUnreadUpdated);

    return () => {
      active = false;
      if (unreadSyncTimer) clearTimeout(unreadSyncTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("se-chat-unread-updated", onUnreadUpdated);
    };
  }, [canChat]);
  const canUnreadRead = can((p) => isLeadStatusTabAllowed("UNREAD", p));
  const canFollowups = can((p) => isLeadStatusTabAllowed("FOLLOW_UP", p));
  const canTrials = can((p) => isLeadStatusTabAllowed("TRIAL", p));
  const canClients = can((p) => isLeadStatusTabAllowed("CLIENT", p));
  const canUploadLeads = can((p) => p.leadUpload.enabled);
  const canAllotLeads = can((p) => p.leadUpload.leadAllotment);
  const canFetchLimit = can((p) => p.leadUpload.fetchLimitEnabled);
  const hasLeadToolsColumn = canUploadLeads || canAllotLeads || canFetchLimit;

  // Mobile drawer state
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Desktop sidebar explicit independent states
  const [isPinned, setIsPinned] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Desktop effective collapsed state: true only when neither pinned nor hovered
  const isDesktopCollapsed = !isPinned && !isHovered;

  const sidebarRef = useRef<HTMLElement | null>(null);
  const hamburgerRef = useRef<HTMLButtonElement | null>(null);

  const handleSidebarMouseEnter = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
      }
      if (!isPinned) {
        setIsHovered(true);
      }
    }
  };

  const handleSidebarMouseLeave = () => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      if (!isPinned) {
        hoverTimeoutRef.current = setTimeout(() => {
          setIsHovered(false);
        }, 300);
      }
    }
  };

  const handleHamburgerClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen((prev) => !prev);
    } else {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
        hoverTimeoutRef.current = null;
      }
      setIsPinned((prev) => {
        const next = !prev;
        if (!next) {
          setIsHovered(false);
        }
        return next;
      });
    }
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  // Leads mega menu hover state
  const [isLeadsMenuOpen, setIsLeadsMenuOpen] = useState(false);
  const leadsMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleLeadsMouseEnter = () => {
    if (leadsMenuTimeoutRef.current) clearTimeout(leadsMenuTimeoutRef.current);
    setIsLeadsMenuOpen(true);
  };

  const handleLeadsMouseLeave = () => {
    leadsMenuTimeoutRef.current = setTimeout(() => {
      setIsLeadsMenuOpen(false);
    }, 180);
  };

  // Dropdown states
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Header search input state
  const searchParams = useSearchParams();
  const [headerSearch, setHeaderSearch] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [liveResults, setLiveResults] = useState<ManagerLeadItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const headerSearchInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLFormElement>(null);
  const latestSearchIdRef = useRef(0);

  const urlQuery = searchParams?.get("q") ?? searchParams?.get("search") ?? "";
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery);
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery);
    setHeaderSearch(urlQuery);
  }

  // Sign out loading state
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Safe external theme store
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

  const notificationsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  // Synchronize document dark class with external theme store
  useEffect(() => {
    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [theme]);

  // Theme toggle handler
  const handleToggleTheme = () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("theme", nextTheme);
    } catch {
      // Ignore localStorage errors
    }
    themeListeners.forEach((listener) => listener());
  };

  // Submits search to leads search or manager overview
  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearchOpen(false);
    const trimmed = headerSearch.trim();
    if (trimmed) {
      router.push(`/manager/leads?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/manager/leads");
    }
  };

  useEffect(() => {
    const trimmed = headerSearch.trim();
    if (!isSearchOpen || trimmed.length < 2) {
      return;
    }

    const reqId = ++latestSearchIdRef.current;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await getManagerLeadsAction({
          search: trimmed,
          pageSize: 6,
          skipStatusCounts: true,
        });
        if (reqId !== latestSearchIdRef.current) return;
        setLiveResults(res.success && res.leads ? res.leads : []);
      } catch {
        if (reqId === latestSearchIdRef.current) {
          setLiveResults([]);
        }
      } finally {
        if (reqId === latestSearchIdRef.current) {
          setIsSearching(false);
        }
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [headerSearch, isSearchOpen]);

  // Global Ctrl+K / Cmd+K listener for search & Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        headerSearchInputRef.current?.focus();
        headerSearchInputRef.current?.select();
        setIsSearchOpen(true);
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
        setIsNotificationsOpen(false);
        setIsProfileOpen(false);
        setIsLeadsMenuOpen(false);
        setSidebarOpen(false);
        if (isPinned || isHovered) {
          setIsPinned(false);
          setIsHovered(false);
          if (hoverTimeoutRef.current) {
            clearTimeout(hoverTimeoutRef.current);
            hoverTimeoutRef.current = null;
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPinned, isHovered]);

  // Click outside listener for dropdowns and sidebar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setIsSearchOpen(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setIsNotificationsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
      if (typeof window !== "undefined" && window.innerWidth >= 1024) {
        const isInsideSidebar = sidebarRef.current && sidebarRef.current.contains(target);
        const isInsideHamburger = hamburgerRef.current && hamburgerRef.current.contains(target);
        if (!isInsideSidebar && !isInsideHamburger) {
          if (isPinned || isHovered) {
            setIsPinned(false);
            setIsHovered(false);
            if (hoverTimeoutRef.current) {
              clearTimeout(hoverTimeoutRef.current);
              hoverTimeoutRef.current = null;
            }
          }
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isPinned, isHovered]);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    await signOut({ callbackUrl: "/login" });
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100 flex transition-colors duration-200 relative">
      <WelcomeToast name={managerName} />
      {/* Sidebar Navigation */}
      <Suspense fallback={null}>
        <ManagerNav
          asideRef={sidebarRef}
          isOpen={sidebarOpen}
          onClose={() => {
            setSidebarOpen(false);
            if (isHovered) {
              setIsHovered(false);
            }
          }}
          managerName={managerName}
          managerEmail={managerEmail}
          managerRole={managerRole}
          permissionContext={permissionContext}
          isCollapsed={isDesktopCollapsed}
          onToggleCollapse={() => {
            setIsPinned((prev) => !prev);
            setIsHovered(false);
          }}
          onMouseEnter={handleSidebarMouseEnter}
          onMouseLeave={handleSidebarMouseLeave}
        />
      </Suspense>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-20 h-14 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/75 dark:bg-[#090e1c]/80 backdrop-blur-xl px-2.5 sm:px-4 md:px-5 flex items-center justify-between gap-1.5 sm:gap-3 transition-colors duration-200 shadow-xs">
          {/* Left section: Hamburger, Search capsule, Leads dropdown, Chat, Email, Tips */}
          <div className="flex flex-1 items-center gap-1 sm:gap-2 min-w-0">
            {/* Hamburger menu button (desktop & mobile) */}
            <button
              ref={hamburgerRef}
              onClick={handleHamburgerClick}
              onMouseEnter={() => {
                if (typeof window !== "undefined" && window.innerWidth >= 1024 && !isPinned) {
                  handleSidebarMouseEnter();
                }
              }}
              onMouseLeave={() => {
                if (typeof window !== "undefined" && window.innerWidth >= 1024 && !isPinned) {
                  handleSidebarMouseLeave();
                }
              }}
              className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
              aria-label={
                sidebarOpen || !isDesktopCollapsed
                  ? "Close sidebar navigation"
                  : "Open sidebar navigation"
              }
              aria-expanded={sidebarOpen || !isDesktopCollapsed}
              title={
                isPinned
                  ? "Unpin sidebar navigation"
                  : !isDesktopCollapsed
                  ? "Collapse sidebar navigation"
                  : "Expand and pin sidebar navigation"
              }
            >
              <Menu className="size-4.5" />
            </button>

            {/* Header Global Search Input */}
            <form
              ref={searchContainerRef}
              onSubmit={handleHeaderSearchSubmit}
              className="relative flex-1 min-w-0 max-w-[140px] sm:flex-initial sm:max-w-none"
            >
              <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-100/70 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400 focus-within:border-[#4F6DF5] focus-within:ring-1 focus-within:ring-[#4F6DF5] w-full min-w-0 sm:w-36 md:w-40 lg:w-48 xl:w-56 sm:focus-within:w-48 md:focus-within:w-56 lg:focus-within:w-64 text-xs transition-all duration-200 shadow-xs">
                <button type="submit" className="focus:outline-none cursor-pointer shrink-0" aria-label="Submit search">
                  <Search className="size-3.5 text-slate-600 dark:text-slate-400 hover:text-[#4F6DF5] transition-colors shrink-0" />
                </button>
                <input
                  ref={headerSearchInputRef}
                  type="text"
                  value={headerSearch}
                  onFocus={() => setIsSearchOpen(true)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setHeaderSearch(val);
                    setIsSearchOpen(true);
                    if (val.trim().length < 2) {
                      setLiveResults([]);
                    }
                  }}
                  placeholder="Search leads..."
                  className="w-full min-w-0 bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <kbd className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono text-slate-600 dark:text-slate-400 bg-white/70 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.1] rounded shrink-0">
                  ⌘K
                </kbd>
              </div>

              {(() => {
                const trimmedQuery = headerSearch.trim();
                const quickRoutes = filterQuickRoutes("MANAGER", trimmedQuery, 5);
                const showDropdown =
                  isSearchOpen && (trimmedQuery.length >= 2 || quickRoutes.length > 0);
                if (!showDropdown) return null;
                return (
                  <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 rounded-2xl bg-white dark:bg-[#0c1220] backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-2 z-50">
                    {trimmedQuery.length >= 2 && (
                      <>
                        <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <span>Matching Leads</span>
                          {isSearching && <Loader2 className="size-3 animate-spin text-primary" />}
                        </div>
                        {liveResults.length === 0 && !isSearching ? (
                          <div className="px-3 py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                            No team leads found. Press Enter to view all.
                          </div>
                        ) : (
                          <div className="space-y-1 max-h-56 overflow-y-auto">
                            {liveResults.map((lead) => (
                              <button
                                key={lead.id}
                                type="button"
                                onClick={() => {
                                  setIsSearchOpen(false);
                                  setHeaderSearch(lead.name);
                                  router.push(`/manager/leads?q=${encodeURIComponent(lead.id)}`);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl hover:bg-[#4F6DF5]/10 dark:hover:bg-[#4F6DF5]/15 text-left transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                    {lead.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
                                    {lead.mobile} · #{lead.id.slice(-8)}
                                  </div>
                                </div>
                                <Badge tone="info" className="text-[10px] px-1.5 py-0 shrink-0">
                                  {lead.status}
                                </Badge>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                    {quickRoutes.length > 0 && (
                      <div className={trimmedQuery.length >= 2 ? "mt-1.5 pt-1.5 border-t border-slate-150 dark:border-slate-800" : ""}>
                        <div className="px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Pages & Features
                        </div>
                        <div className="space-y-0.5 max-h-44 overflow-y-auto">
                          {quickRoutes.map((item) => (
                            <button
                              key={item.href}
                              type="button"
                              onClick={() => {
                                setIsSearchOpen(false);
                                router.push(item.href);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                  {item.title}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {item.subtitle}
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-slate-400 shrink-0">→</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="pt-1.5 mt-1.5 border-t border-slate-150 dark:border-slate-800 px-2 py-1 text-[10px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
                      <span>Press Enter for full results</span>
                      <span className="font-mono">↵</span>
                    </div>
                  </div>
                );
              })()}
            </form>

            {/* Leads Dropdown Button + Hover Mega Menu */}
            {showLeadsMenu && (
            <div
              className="relative hidden sm:block"
              onMouseEnter={handleLeadsMouseEnter}
              onMouseLeave={handleLeadsMouseLeave}
            >
              <Link
                href="/manager/leads"
                prefetch={true}
                onClick={() => {
                  if (leadsMenuTimeoutRef.current) clearTimeout(leadsMenuTimeoutRef.current);
                  setIsLeadsMenuOpen(false);
                }}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-2xs cursor-pointer ${
                  pathname.startsWith("/manager/leads") || isLeadsMenuOpen
                    ? "bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/30 font-semibold"
                    : "text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06] border border-transparent"
                }`}
                aria-expanded={isLeadsMenuOpen}
                aria-haspopup="true"
                title="Leads — Click for Team Leads, Hover for options"
              >
                <Smile className="size-3.5 shrink-0 text-[#4F6DF5] dark:text-[#60A5FA]" />
                <span className="hidden md:inline">Leads</span>
                <ChevronDown
                  className={`size-3 transition-transform duration-150 ${
                    isLeadsMenuOpen ? "rotate-180" : ""
                  }`}
                />
              </Link>

              {/* Leads Hover Mega Dropdown Menu */}
              {isLeadsMenuOpen && (
                <div
                  className={`absolute left-0 top-full mt-1.5 ${
                    hasLeadToolsColumn
                      ? "w-[min(640px,calc(100vw-2rem))]"
                      : "w-[min(540px,calc(100vw-2rem))]"
                  } rounded-2xl bg-white dark:bg-[#0c1220] backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150`}
                  onMouseEnter={handleLeadsMouseEnter}
                  onMouseLeave={handleLeadsMouseLeave}
                >
                  <div className={`grid ${hasLeadToolsColumn ? "grid-cols-3" : "grid-cols-2"} gap-3`}>
                    {/* Column 1 */}
                    <div className="space-y-1">
                      {/* Add Lead */}
                      {canAddLead && (
                      <Link
                        href="/manager/leads/add"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <UserPlus className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Add Lead
                          </span>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                            Register new prospective lead
                          </span>
                        </div>
                      </Link>
                      )}

                      {/* Unread Leads */}
                      {canUnreadRead && (
                      <Link
                        href="/manager/leads?status=UNREAD"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <EyeOff className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Unread Leads
                          </span>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                            Fresh unallocated inquiries
                          </span>
                        </div>
                      </Link>
                      )}

                      {/* Read Leads */}
                      {canUnreadRead && (
                      <Link
                        href="/manager/leads?status=READ"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <Eye className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Read Leads
                          </span>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                            Reviewed team prospect records
                          </span>
                        </div>
                      </Link>
                      )}
                    </div>

                    {/* Column 2 */}
                    <div className="space-y-1">
                      {/* Followups */}
                      {canFollowups && (
                      <Link
                        href="/manager/leads?status=FOLLOW_UP"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <CalendarClock className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Followups
                          </span>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                            Scheduled client callbacks
                          </span>
                        </div>
                      </Link>
                      )}

                      {/* Trial */}
                      {canTrials && (
                      <Link
                        href="/manager/leads?status=TRIAL"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <ScrollText className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Trial
                          </span>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                            Active 2-day trial services
                          </span>
                        </div>
                      </Link>
                      )}

                      {/* Clients */}
                      {canClients && (
                      <Link
                        href="/manager/leads?status=CLIENT"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <Contact className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Clients
                          </span>
                          <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                            Converted paid customers
                          </span>
                        </div>
                      </Link>
                      )}
                    </div>

                    {hasLeadToolsColumn && (
                      <div className="border-l border-slate-200 dark:border-slate-800 pl-3 space-y-1">
                        {canUploadLeads && (
                          <Link
                            href="/admin/leads/upload"
                            onClick={() => setIsLeadsMenuOpen(false)}
                            className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                          >
                            <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                              <Upload className="size-4" />
                            </div>
                            <span className="text-xs font-medium truncate">Upload Leads</span>
                          </Link>
                        )}
                        {canAllotLeads && (
                          <Link
                            href="/admin/leads/allot"
                            onClick={() => setIsLeadsMenuOpen(false)}
                            className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                          >
                            <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                              <Share2 className="size-4" />
                            </div>
                            <span className="text-xs font-medium truncate">Allot Leads</span>
                          </Link>
                        )}
                        {canFetchLimit && (
                          <Link
                            href="/admin/fetch-limits"
                            onClick={() => setIsLeadsMenuOpen(false)}
                            className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                          >
                            <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                              <SlidersHorizontal className="size-4" />
                            </div>
                            <span className="text-xs font-medium truncate">Fetch Limit</span>
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Team Chat */}
            {canChat && (
              <Link
                href="/manager/chat"
                prefetch={true}
                className={`print:hidden relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
                  pathname.startsWith("/manager/chat")
                    ? "bg-[#4F6DF5]/15 border-[#4F6DF5]/35 text-[#4F6DF5] dark:text-[#60A5FA]"
                    : "bg-white/60 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/[0.08]"
                }`}
                title="Team Chat"
                aria-label="Team Chat"
              >
                <MessageSquare className="size-3.5 shrink-0" />
                <span className="hidden xl:inline">Chat</span>
                {chatUnreadCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold leading-tight">
                    {chatUnreadCount > 99 ? "99+" : chatUnreadCount}
                  </span>
                )}
              </Link>
            )}

            {canInternalMail && <EmailQuickMenu basePath="/manager/email" />}

            {/* Tips (Upcoming - Disabled) */}
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="hidden md:flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed shrink-0"
              title="Advisory Tips — Upcoming"
              aria-label="Advisory Tips (Upcoming)"
            >
              <Lightbulb className="size-3.5 shrink-0" />
              <span className="hidden xl:inline">Tips</span>
              <span className="hidden 2xl:inline px-1.5 py-0.2 rounded-full bg-slate-200/70 dark:bg-white/[0.08] text-slate-500 dark:text-slate-400 text-[9px] font-semibold leading-tight">
                Soon
              </span>
            </button>
          </div>

          {/* Right section: Theme toggle, Notifications, Manager profile capsule */}
          <div className="flex items-center gap-1 sm:gap-2.5 md:gap-3 shrink-0">
            {/* Theme Toggle (Sun/Moon) */}
            <button
              type="button"
              onClick={handleToggleTheme}
              className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            >
              {theme === "light" ? (
                <Moon className="size-4.5 text-slate-600" />
              ) : (
                <Sun className="size-4.5 text-amber-400" />
              )}
            </button>

            {/* Notifications Popover */}
            <div className="relative" ref={notificationsRef}>
              <button
                type="button"
                onClick={() => {
                  setIsNotificationsOpen((prev) => !prev);
                  setIsProfileOpen(false);
                }}
                className={`relative p-2 rounded-xl transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
                  isNotificationsOpen
                    ? "bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/30"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.06] border border-transparent"
                }`}
                aria-label="Notifications"
                aria-expanded={isNotificationsOpen}
                aria-haspopup="true"
              >
                <Bell className="size-4.5" />
              </button>

              {/* Notifications Dropdown */}
              {isNotificationsOpen && (
                <div className="absolute right-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl bg-white dark:bg-[#0c1220] backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-4 z-40 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Team Alerts
                      </h3>
                      <Badge tone="info">
                        0 Unread
                      </Badge>
                    </div>
                    <button
                      onClick={() => setIsNotificationsOpen(false)}
                      className="text-slate-600 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                      aria-label="Close notifications popover"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  {/* UI Kit Empty State component */}
                  <EmptyState
                    title="All caught up"
                    description="No pending system alerts or team escalations. Operational activities are logged in real-time."
                    icon="Bell"
                    className="py-4 border-0 shadow-none bg-transparent"
                  />

                  <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-end text-xs">
                    <span className="text-[10px] text-slate-600 dark:text-slate-400">
                      Live Telemetry
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Manager Profile Dropdown */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => {
                  setIsProfileOpen((prev) => !prev);
                  setIsNotificationsOpen(false);
                }}
                className={`flex items-center gap-1.5 sm:gap-2 p-1 sm:px-2 sm:py-1 rounded-xl border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
                  isProfileOpen
                    ? "bg-[#4F6DF5]/12 border-[#4F6DF5]/30 text-[#4F6DF5] dark:text-[#60A5FA]"
                    : "bg-white/70 dark:bg-white/[0.05] border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.15]"
                }`}
                aria-label="Manager profile menu"
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
              >
                <div className="flex items-center justify-center size-7 rounded-lg bg-gradient-to-br from-[#4F6DF5] to-[#60A5FA] text-white font-bold text-xs shadow-xs shrink-0">
                  {managerName.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden xl:flex flex-col text-left">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 max-w-[110px] truncate leading-tight">
                    {managerName}
                  </span>
                  <span className="text-[10px] font-mono text-[#4F6DF5] dark:text-[#60A5FA] leading-tight">
                    {managerRole}
                  </span>
                </div>
                <ChevronDown className="size-3.5 text-slate-600 dark:text-slate-400 shrink-0" />
              </button>

              {/* Profile Dropdown Menu */}
              {isProfileOpen && (
                <div className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl bg-white dark:bg-[#0c1220] backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-3 z-40 animate-in fade-in zoom-in-95 duration-150">
                  {/* Authenticated Identity Details */}
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {managerName}
                      </span>
                      <Badge tone="info">
                        <Briefcase className="size-2.5 mr-1 inline" />
                        {managerRole}
                      </Badge>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {managerEmail}
                    </p>
                    <div className="pt-1 flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-400">
                      <span className="size-1.5 rounded-full bg-emerald-500" />
                      <span>Operational Supervision</span>
                    </div>
                  </div>

                  {/* Navigation Links */}
                  <div className="py-2 space-y-0.5">
                    <Link
                      href="/manager"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Briefcase className="size-4 text-slate-600 dark:text-slate-400" />
                      <span>Manager Dashboard</span>
                    </Link>
                  </div>

                  {/* Sign Out Action */}
                  <div className="pt-2 border-t border-slate-150 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={handleSignOut}
                      disabled={isSigningOut}
                      className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-transparent hover:border-rose-200 dark:hover:border-rose-900/40 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {isSigningOut ? (
                        <>
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>Signing out...</span>
                        </>
                      ) : (
                        <>
                          <LogOut className="size-3.5" />
                          <span>Sign Out</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {impersonatedByAdminId && (
          <div className="bg-amber-500/15 dark:bg-amber-500/15 border-b border-amber-500/35 px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-950 dark:text-amber-200 font-medium">
              <Eye className="size-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                Viewing as <strong className="font-semibold">{managerName}</strong> ({managerRole})
                {impersonatorName ? ` · Signed in as ${impersonatorName}` : ""} · Read-only mode
              </span>
            </div>
            <button
              type="button"
              onClick={handleExitViewAs}
              disabled={isExitingViewAs}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              {isExitingViewAs ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <ArrowLeft className="size-3.5" />
              )}
              <span>Return to Admin</span>
            </button>
          </div>
        )}

        {/* Page Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
          <ViewAsReadOnlyProvider isImpersonating={Boolean(impersonatedByAdminId)}>
            {children}
          </ViewAsReadOnlyProvider>
        </main>
      </div>
      <PaymentCelebrationListener />
    </div>
  );
}
