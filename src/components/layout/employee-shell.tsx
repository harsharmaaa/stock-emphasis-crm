"use client";

import { useState, useEffect, useRef, useSyncExternalStore, Suspense } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { EmployeeNav } from "./employee-nav";
import { EmailQuickMenu } from "./email-quick-menu";
import { WelcomeToast } from "@/src/components/shared/welcome-toast";
import { PaymentCelebrationListener } from "@/src/components/shared/payment-celebration-listener";
import { stopViewAsAction } from "@/src/features/auth/view-as-actions";
import { ViewAsReadOnlyProvider } from "./view-as-context";
import type { PermissionMatrix } from "@/src/features/permissions/types";
import { usePermission } from "@/src/features/permissions/permission-context";
import { isLeadStatusTabAllowed } from "@/src/features/permissions/utils";
import {
  Menu,
  Boxes,
  Search,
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
  Layers,
  User,
  MessageSquare,
  ArrowLeft,
  Upload,
  Share2,
  SlidersHorizontal,
} from "lucide-react";
import { Badge } from "@/src/components/ui/Badge";
import {
  EmployeeCallbackProvider,
  EmployeeCallbackBell,
} from "@/src/features/employee/employee-callback-reminder";
import {
  getEmployeeLeadsAction,
  type EmployeeLeadItem,
} from "@/src/features/employee/lead-actions";
import { filterQuickRoutes } from "@/src/lib/navbar-quick-routes";

interface EmployeeShellProps {
  employeeName: string;
  employeeEmail: string;
  employeeRole?: string;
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

function EmployeeSearchInput() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [headerSearch, setHeaderSearch] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [liveResults, setLiveResults] = useState<EmployeeLeadItem[]>([]);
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

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        headerSearchInputRef.current?.focus();
        headerSearchInputRef.current?.select();
        setIsSearchOpen(true);
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  useEffect(() => {
    const trimmed = headerSearch.trim();
    if (!isSearchOpen || trimmed.length < 2) {
      return;
    }

    const reqId = ++latestSearchIdRef.current;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await getEmployeeLeadsAction({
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

  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearchOpen(false);
    const trimmed = headerSearch.trim();
    if (trimmed) {
      router.push(`/employee/leads?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/employee/leads");
    }
  };

  const handleSelectLiveLead = (lead: EmployeeLeadItem) => {
    setIsSearchOpen(false);
    setHeaderSearch(lead.name);
    router.push(`/employee/leads?q=${encodeURIComponent(lead.id)}`);
  };

  const trimmedQuery = headerSearch.trim();
  const quickRoutes = filterQuickRoutes("EMPLOYEE", trimmedQuery, 5);
  const showDropdown =
    isSearchOpen && (trimmedQuery.length >= 2 || quickRoutes.length > 0);

  return (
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

      {showDropdown && (
        <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 rounded-2xl bg-white dark:bg-[#0c1220] backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-2 z-50">
          {trimmedQuery.length >= 2 && (
            <>
              <div className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <span>Matching Leads</span>
                {isSearching && <Loader2 className="size-3 animate-spin text-primary" />}
              </div>
              {liveResults.length === 0 && !isSearching ? (
                <div className="px-3 py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                  No assigned leads found. Press Enter to view all.
                </div>
              ) : (
                <div className="space-y-1 max-h-56 overflow-y-auto">
                  {liveResults.map((lead) => (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => handleSelectLiveLead(lead)}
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
      )}
    </form>
  );
}

export function EmployeeShell({
  employeeName,
  employeeEmail,
  employeeRole = "EMPLOYEE",
  permissionContext = null,
  impersonatedByAdminId,
  impersonatorName,
  children,
}: EmployeeShellProps) {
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

  // Desktop sidebar independent states: pinned vs hover expansion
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

  // Unified collapse/expand toggle for desktop controls
  const handleToggleCollapse = () => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (!isDesktopCollapsed) {
      // Currently expanded (either explicitly pinned or temporarily hovered) -> collapse completely
      setIsPinned(false);
      setIsHovered(false);
    } else {
      // Currently collapsed -> expand and explicitly pin
      setIsPinned(true);
      setIsHovered(false);
    }
  };

  const handleHamburgerClick = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen((prev) => !prev);
    } else {
      handleToggleCollapse();
    }
  };

  useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, []);

  // Leads mega menu accessibility state
  const [isLeadsMenuOpen, setIsLeadsMenuOpen] = useState(false);
  const leadsContainerRef = useRef<HTMLDivElement>(null);
  const leadsTriggerRef = useRef<HTMLAnchorElement>(null);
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

  const handleLeadsContainerBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    if (!leadsContainerRef.current?.contains(e.relatedTarget as Node)) {
      setIsLeadsMenuOpen(false);
    }
  };

  const handleLeadsTriggerKeyDown = (e: React.KeyboardEvent<HTMLAnchorElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIsLeadsMenuOpen(true);
      setTimeout(() => {
        const firstItem = leadsContainerRef.current?.querySelector<HTMLAnchorElement>('[role="menuitem"]');
        firstItem?.focus();
      }, 50);
    } else if (e.key === "Escape") {
      if (isLeadsMenuOpen) {
        e.preventDefault();
        setIsLeadsMenuOpen(false);
        leadsTriggerRef.current?.focus();
      }
    }
  };

  const handleLeadsMenuItemKeyDown = (e: React.KeyboardEvent<HTMLAnchorElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setIsLeadsMenuOpen(false);
      leadsTriggerRef.current?.focus();
    }
  };

  // Profile dropdown state
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  // Sign out states
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  // Safe external theme store
  const theme = useSyncExternalStore(subscribeTheme, getThemeSnapshot, getServerThemeSnapshot);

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

  // Global Escape key listener: closes dropdowns and cancels temporary hover expansion
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsProfileOpen(false);
        setIsLeadsMenuOpen(false);
        setSidebarOpen(false);
        // Only unhover if not pinned (pinned sidebar requires explicit toggle)
        if (!isPinned && isHovered) {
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

  // Click outside listener: closes dropdowns, preserves explicitly pinned sidebar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setIsProfileOpen(false);
      }
      if (leadsContainerRef.current && !leadsContainerRef.current.contains(target)) {
        setIsLeadsMenuOpen(false);
      }
      if (typeof window !== "undefined" && window.innerWidth >= 1024) {
        const isInsideSidebar = sidebarRef.current && sidebarRef.current.contains(target);
        const isInsideHamburger = hamburgerRef.current && hamburgerRef.current.contains(target);
        if (!isInsideSidebar && !isInsideHamburger) {
          // A pinned sidebar must remain expanded when clicking the main content area!
          // Only temporary hover expansion collapses when clicking outside:
          if (!isPinned && isHovered) {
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
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutError(null);
    try {
      await signOut({ callbackUrl: "/login" });
    } catch (err) {
      console.error("Sign-out error:", err);
      setIsSigningOut(false);
      setSignOutError("Sign out failed. Please try again.");
    }
  };

  return (
    <EmployeeCallbackProvider>
      <div className="min-h-screen bg-transparent text-slate-900 dark:text-slate-100 flex transition-colors duration-200 relative">
        <WelcomeToast name={employeeName} />
        {/* Sidebar Navigation */}
        <Suspense fallback={null}>
          <EmployeeNav
            asideRef={sidebarRef}
            isOpen={sidebarOpen}
            onClose={() => {
              setSidebarOpen(false);
              if (isHovered) {
                setIsHovered(false);
              }
            }}
            employeeName={employeeName}
            employeeEmail={employeeEmail}
            employeeRole={employeeRole}
            permissionContext={permissionContext}
            isCollapsed={isDesktopCollapsed}
            isPinned={isPinned}
            onToggleCollapse={handleToggleCollapse}
            onMouseEnter={handleSidebarMouseEnter}
            onMouseLeave={handleSidebarMouseLeave}
          />
        </Suspense>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header Bar */}
          <header className="sticky top-0 z-20 h-14 border-b border-slate-200/80 dark:border-white/[0.08] bg-white/75 dark:bg-[#090e1c]/80 backdrop-blur-xl px-2.5 sm:px-4 md:px-5 flex items-center justify-between gap-1.5 sm:gap-3 transition-colors duration-200 shadow-xs">
            {/* Left section: Hamburger, Search capsule, Leads dropdown */}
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
                className="p-1.5 rounded-lg text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] cursor-pointer"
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
              <Suspense fallback={null}>
                <EmployeeSearchInput />
              </Suspense>

              {/* Leads Dropdown Button + Hover Mega Menu (with Keyboard Focus & Accessible Toggle) */}
              {showLeadsMenu && (
              <div
                ref={leadsContainerRef}
                className="relative hidden sm:block"
                onMouseEnter={handleLeadsMouseEnter}
                onMouseLeave={handleLeadsMouseLeave}
                onBlur={handleLeadsContainerBlur}
              >
                <div className="flex items-center rounded-lg border border-transparent focus-within:border-[#4F6DF5]/40 transition-colors">
                  <Link
                    ref={leadsTriggerRef}
                    href="/employee/leads"
                    prefetch={true}
                    onClick={() => {
                      if (leadsMenuTimeoutRef.current) clearTimeout(leadsMenuTimeoutRef.current);
                      setIsLeadsMenuOpen(false);
                    }}
                    onKeyDown={handleLeadsTriggerKeyDown}
                    className={`flex items-center gap-1 pl-2 sm:pl-2.5 pr-1 py-1.5 rounded-l-lg text-xs font-semibold transition-all shadow-2xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
                      pathname.startsWith("/employee/leads") || isLeadsMenuOpen
                        ? "bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] font-semibold"
                        : "text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06]"
                    }`}
                    aria-haspopup="true"
                    aria-expanded={isLeadsMenuOpen}
                    title="Leads — Click for Leads Desk, ArrowDown or click arrow for options"
                  >
                    <Smile className="size-3.5 shrink-0 text-[#4F6DF5] dark:text-[#60A5FA]" />
                    <span className="hidden md:inline">Leads</span>
                  </Link>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (leadsMenuTimeoutRef.current) clearTimeout(leadsMenuTimeoutRef.current);
                      setIsLeadsMenuOpen((prev) => !prev);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowDown") {
                        e.preventDefault();
                        setIsLeadsMenuOpen(true);
                        setTimeout(() => {
                          const firstItem = leadsContainerRef.current?.querySelector<HTMLAnchorElement>('[role="menuitem"]');
                          firstItem?.focus();
                        }, 50);
                      } else if (e.key === "Escape") {
                        if (isLeadsMenuOpen) {
                          e.preventDefault();
                          setIsLeadsMenuOpen(false);
                          leadsTriggerRef.current?.focus();
                        }
                      }
                    }}
                    aria-label={isLeadsMenuOpen ? "Close leads submenu" : "Open leads submenu"}
                    aria-haspopup="true"
                    aria-expanded={isLeadsMenuOpen}
                    className={`p-1.5 rounded-r-lg text-xs transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
                      pathname.startsWith("/employee/leads") || isLeadsMenuOpen
                        ? "bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA]"
                        : "text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/[0.06]"
                    }`}
                  >
                    <ChevronDown
                      className={`size-3 transition-transform duration-150 ${
                        isLeadsMenuOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                </div>

                {/* Leads Mega Dropdown Menu */}
                {isLeadsMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Leads quick options"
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
                          role="menuitem"
                          href="/employee/leads/add"
                          onClick={() => setIsLeadsMenuOpen(false)}
                          onKeyDown={handleLeadsMenuItemKeyDown}
                          className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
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
                          role="menuitem"
                          href="/employee/leads?status=UNREAD"
                          onClick={() => setIsLeadsMenuOpen(false)}
                          onKeyDown={handleLeadsMenuItemKeyDown}
                          className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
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
                          role="menuitem"
                          href="/employee/leads?status=READ"
                          onClick={() => setIsLeadsMenuOpen(false)}
                          onKeyDown={handleLeadsMenuItemKeyDown}
                          className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
                        >
                          <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                            <Eye className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                              Read Leads
                            </span>
                            <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                              Reviewed prospect records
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
                          role="menuitem"
                          href="/employee/leads?status=FOLLOW_UP"
                          onClick={() => setIsLeadsMenuOpen(false)}
                          onKeyDown={handleLeadsMenuItemKeyDown}
                          className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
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
                          role="menuitem"
                          href="/employee/leads?status=TRIAL"
                          onClick={() => setIsLeadsMenuOpen(false)}
                          onKeyDown={handleLeadsMenuItemKeyDown}
                          className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
                        >
                          <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                            <ScrollText className="size-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="text-xs font-semibold block text-slate-900 dark:text-white group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                              Trial
                            </span>
                            <span className="text-[10px] text-slate-600 dark:text-slate-400 block truncate">
                              Active free trial services
                            </span>
                          </div>
                        </Link>
                        )}

                        {/* Clients */}
                        {canClients && (
                        <Link
                          role="menuitem"
                          href="/employee/leads?status=CLIENT"
                          onClick={() => setIsLeadsMenuOpen(false)}
                          onKeyDown={handleLeadsMenuItemKeyDown}
                          className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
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
                              role="menuitem"
                              href="/admin/leads/upload"
                              onClick={() => setIsLeadsMenuOpen(false)}
                              onKeyDown={handleLeadsMenuItemKeyDown}
                              className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
                            >
                              <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                                <Upload className="size-4" />
                              </div>
                              <span className="text-xs font-medium truncate">Upload Leads</span>
                            </Link>
                          )}
                          {canAllotLeads && (
                            <Link
                              role="menuitem"
                              href="/admin/leads/allot"
                              onClick={() => setIsLeadsMenuOpen(false)}
                              onKeyDown={handleLeadsMenuItemKeyDown}
                              className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
                            >
                              <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                                <Share2 className="size-4" />
                              </div>
                              <span className="text-xs font-medium truncate">Allot Leads</span>
                            </Link>
                          )}
                          {canFetchLimit && (
                            <Link
                              role="menuitem"
                              href="/admin/fetch-limits"
                              onClick={() => setIsLeadsMenuOpen(false)}
                              onKeyDown={handleLeadsMenuItemKeyDown}
                              className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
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

              {canChat && (
                <Link
                  href="/employee/chat"
                  prefetch={true}
                  className={`print:hidden relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
                    pathname.startsWith("/employee/chat")
                      ? "bg-[#4F6DF5]/15 border-[#4F6DF5]/35 text-[#4F6DF5] dark:text-[#60A5FA]"
                      : "bg-white/60 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/[0.08]"
                  }`}
                  aria-label="Team Chat"
                  title="Team Chat"
                >
                  <MessageSquare className="size-3.5 shrink-0" />
                  <span className="hidden sm:inline">Chat</span>
                  {chatUnreadCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold leading-tight">
                      {chatUnreadCount > 99 ? "99+" : chatUnreadCount}
                    </span>
                  )}
                </Link>
              )}

              {canInternalMail && <EmailQuickMenu basePath="/employee/email" />}
            </div>

            {/* Right Header: Callback Reminders Bell, Theme toggle, Employee profile capsule */}
            <div className="flex items-center gap-1 sm:gap-2.5 md:gap-3 shrink-0">
              {/* Callback Reminders Bell (preserves audio & snooze logic) */}
              <EmployeeCallbackBell />

              {/* Theme Toggle (Sun/Moon) */}
              <button
                type="button"
                onClick={handleToggleTheme}
                className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] cursor-pointer"
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              >
                {theme === "light" ? (
                  <Moon className="size-4.5 text-slate-600" />
                ) : (
                  <Sun className="size-4.5 text-amber-400" />
                )}
              </button>

              {/* Employee Profile Dropdown */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setIsProfileOpen((prev) => !prev)}
                  className={`flex items-center gap-1.5 sm:gap-2 p-1 sm:px-2 sm:py-1 rounded-xl border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] cursor-pointer ${
                    isProfileOpen
                      ? "bg-[#4F6DF5]/12 border-[#4F6DF5]/30 text-[#4F6DF5] dark:text-[#60A5FA]"
                      : "bg-white/70 dark:bg-white/[0.05] border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.15]"
                  }`}
                  aria-label="Staff profile menu"
                  aria-expanded={isProfileOpen}
                  aria-haspopup="true"
                >
                  <div className="flex items-center justify-center size-7 rounded-lg bg-gradient-to-br from-[#4F6DF5] to-[#60A5FA] text-white font-bold text-xs shadow-xs shrink-0">
                    {employeeName.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="hidden xl:flex flex-col text-left">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 max-w-[110px] truncate leading-tight">
                      {employeeName}
                    </span>
                    <span className="text-[10px] font-mono text-[#4F6DF5] dark:text-[#60A5FA] leading-tight">
                      {employeeRole}
                    </span>
                  </div>
                  <ChevronDown className="size-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
                </button>

                {/* Profile Dropdown Menu */}
                {isProfileOpen && (
                  <div className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl bg-white dark:bg-[#0c1220] backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-3 z-40 animate-in fade-in zoom-in-95 duration-150">
                    {/* Authenticated Identity Details */}
                    <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {employeeName}
                        </span>
                        <Badge tone="info">
                          <User className="size-2.5 mr-1 inline" />
                          {employeeRole}
                        </Badge>
                      </div>
                      <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                        {employeeEmail}
                      </p>
                      <div className="pt-1 flex items-center gap-1.5 text-[10px] text-slate-600 dark:text-slate-400">
                        <span className="size-1.5 rounded-full bg-emerald-500" />
                        <span>Staff Operations</span>
                      </div>
                    </div>

                    {/* Quick Navigation Links */}
                    <div className="py-2 space-y-0.5">
                      <Link
                        href="/employee"
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Boxes className="size-4 text-slate-600 dark:text-slate-400" />
                        <span>Staff Dashboard</span>
                      </Link>
                      <Link
                        href="/employee/leads"
                        onClick={() => setIsProfileOpen(false)}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <Layers className="size-4 text-slate-600 dark:text-slate-400" />
                        <span>My Assigned Leads</span>
                      </Link>
                    </div>

                    {/* Sign Out Action with Safe Error Handling & Retries */}
                    <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
                      {signOutError && (
                        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px] font-medium text-center">
                          {signOutError}
                        </div>
                      )}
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
                  Viewing as <strong className="font-semibold">{employeeName}</strong> ({employeeRole})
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
      </div>
      <PaymentCelebrationListener />
    </EmployeeCallbackProvider>
  );
}
