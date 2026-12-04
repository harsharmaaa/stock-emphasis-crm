"use client";

import { useState, useEffect, useRef, useSyncExternalStore, Suspense } from "react";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { signOut } from "next-auth/react";
import { AdminNav } from "./admin-nav";
import { WelcomeToast } from "@/src/components/shared/welcome-toast";
import { usePermission } from "@/src/features/permissions/permission-context";
import {
  Menu,
  ShieldCheck,
  Search,
  Bell,
  Sun,
  Moon,
  LogOut,
  Loader2,
  ChevronDown,
  Users,
  History,
  Settings,
  X,
  Smile,
  EyeOff,
  Eye,
  CalendarClock,
  ScrollText,
  Contact,
  CircleOff,
  Upload,
  Share2,
  SlidersHorizontal,
  UserPlus,
  UserCog,
  Network,
  MessageSquare,
  Mail,
  Lightbulb,
} from "lucide-react";
import { Badge } from "@/src/components/ui/Badge";
import { EmptyState } from "@/src/components/ui/EmptyState";

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  adminRole?: string;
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

export function AdminShell({
  adminName,
  adminEmail,
  adminRole = "ADMIN",
  children,
}: AdminShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { can } = usePermission();
  const canChat = can((p) => p.communication.enabled && p.communication.chating);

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

  // Settings dropdown state
  const [isSettingsMenuOpen, setIsSettingsMenuOpen] = useState(false);
  const settingsMenuTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleSettingsMouseEnter = () => {
    if (settingsMenuTimeoutRef.current) clearTimeout(settingsMenuTimeoutRef.current);
    setIsSettingsMenuOpen(true);
  };

  const handleSettingsMouseLeave = () => {
    settingsMenuTimeoutRef.current = setTimeout(() => {
      setIsSettingsMenuOpen(false);
    }, 180);
  };

  // Dropdown states
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  // Header search input state
  const searchParams = useSearchParams();
  const [headerSearch, setHeaderSearch] = useState("");
  const headerSearchInputRef = useRef<HTMLInputElement>(null);

  // Sync header search input with URL query param ?q= without cascading render effect
  const urlQuery = searchParams?.get("q") ?? "";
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
    // Notify external store subscribers
    themeListeners.forEach((listener) => listener());
  };

  // Submits search directly to Status Header Mapping page
  const handleHeaderSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = headerSearch.trim();
    if (trimmed) {
      router.push(`/admin/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/admin/search");
    }
  };

  // Global Ctrl+K / Cmd+K listener for search & Escape key listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        headerSearchInputRef.current?.focus();
        headerSearchInputRef.current?.select();
      } else if (e.key === "Escape") {
        setIsNotificationsOpen(false);
        setIsProfileOpen(false);
        setIsLeadsMenuOpen(false);
        setIsSettingsMenuOpen(false);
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
      <WelcomeToast name={adminName} />
      {/* Sidebar Navigation */}
      <Suspense fallback={null}>
        <AdminNav
          asideRef={sidebarRef}
          isOpen={sidebarOpen}
          onClose={() => {
            setSidebarOpen(false);
            if (isHovered) {
              setIsHovered(false);
            }
          }}
          adminName={adminName}
          adminEmail={adminEmail}
          adminRole={adminRole}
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
          {/* Left section: Hamburger, Search capsule, Leads dropdown, Settings dropdown, Chat, Email, Tips */}
          <div className="flex items-center gap-1 sm:gap-2 min-w-0">
            {/* Hamburger menu button */}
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
            <form onSubmit={handleHeaderSearchSubmit} className="relative shrink-0">
              <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-100/70 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-slate-400 focus-within:border-[#4F6DF5] focus-within:ring-1 focus-within:ring-[#4F6DF5] w-28 sm:w-36 md:w-40 lg:w-48 xl:w-56 focus-within:w-36 sm:focus-within:w-48 md:focus-within:w-56 lg:focus-within:w-64 text-xs transition-all duration-200 shadow-xs">
                <button type="submit" className="focus:outline-none cursor-pointer" aria-label="Submit search">
                  <Search className="size-3.5 text-slate-400 hover:text-[#4F6DF5] transition-colors shrink-0" />
                </button>
                <input
                  ref={headerSearchInputRef}
                  type="text"
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  placeholder="Search leads..."
                  className="w-full bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
                />
                <kbd className="hidden md:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9px] font-mono text-slate-400 bg-white/70 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.1] rounded shrink-0">
                  ⌘K
                </kbd>
              </div>
            </form>

            {/* Leads Dropdown Button + Hover Mega Menu (Desktop/Tablet) */}
            <div
              className="relative hidden sm:block"
              onMouseEnter={handleLeadsMouseEnter}
              onMouseLeave={handleLeadsMouseLeave}
            >
              <Link
                href="/admin/leads"
                prefetch={true}
                onClick={() => {
                  if (leadsMenuTimeoutRef.current) clearTimeout(leadsMenuTimeoutRef.current);
                  setIsLeadsMenuOpen(false);
                }}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-2xs cursor-pointer ${
                  pathname.startsWith("/admin/leads") || isLeadsMenuOpen
                    ? "bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/30 font-semibold"
                    : "text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06] border border-transparent"
                }`}
                aria-expanded={isLeadsMenuOpen}
                aria-haspopup="true"
                title="Leads — Click for All Leads, Hover for options"
              >
                <Smile className="size-3.5 shrink-0 text-[#4F6DF5] dark:text-[#60A5FA]" />
                <span className="hidden md:inline">Leads</span>
                <ChevronDown className={`size-3 transition-transform duration-150 ${isLeadsMenuOpen ? "rotate-180" : ""}`} />
              </Link>

              {/* Leads Hover Mega Dropdown Menu */}
              {isLeadsMenuOpen && (
                <div
                  className="absolute left-0 top-full mt-1.5 w-[min(600px,calc(100vw-2rem))] rounded-2xl bg-white/95 dark:bg-[#0c1220]/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150"
                  onMouseEnter={handleLeadsMouseEnter}
                  onMouseLeave={handleLeadsMouseLeave}
                >
                  <div className="grid grid-cols-12 gap-3">
                    {/* Column 1 */}
                    <div className="col-span-4 space-y-1">
                      <Link
                        href="/admin/leads/add"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <Smile className="size-4" />
                        </div>
                        <span className="text-xs font-medium truncate">Add Lead</span>
                      </Link>
                      <Link
                        href="/admin/leads?status=UNREAD"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <EyeOff className="size-4" />
                        </div>
                        <span className="text-xs font-medium truncate">Unread Leads</span>
                      </Link>
                      <Link
                        href="/admin/leads?status=READ"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <Eye className="size-4" />
                        </div>
                        <span className="text-xs font-medium truncate">Read Leads</span>
                      </Link>
                      <Link
                        href="/admin/leads?status=FOLLOW_UP"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <CalendarClock className="size-4" />
                        </div>
                        <span className="text-xs font-medium truncate">Followups</span>
                      </Link>
                    </div>

                    {/* Column 2 */}
                    <div className="col-span-4 space-y-1">
                      <Link
                        href="/admin/leads?status=TRIAL"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <ScrollText className="size-4" />
                        </div>
                        <span className="text-xs font-medium truncate">Trials</span>
                      </Link>
                      <Link
                        href="/admin/leads?status=CLIENT"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <Contact className="size-4" />
                        </div>
                        <span className="text-xs font-medium truncate">Clients</span>
                      </Link>
                      <Link
                        href="/admin/leads?status=DISPOSED"
                        onClick={() => setIsLeadsMenuOpen(false)}
                        className="flex items-center gap-3 p-2 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors group"
                      >
                        <div className="size-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-400 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] group-hover:bg-[#4F6DF5]/10 dark:group-hover:bg-[#4F6DF5]/15 transition-colors shrink-0">
                          <CircleOff className="size-4" />
                        </div>
                        <span className="text-xs font-medium truncate">Disposed</span>
                      </Link>
                    </div>

                    {/* Column 3 (with divider) */}
                    <div className="col-span-4 border-l border-slate-200 dark:border-slate-800 pl-3 space-y-1">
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
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Settings Dropdown Button (Desktop/Tablet) */}
            <div
              className="relative hidden sm:block"
              onMouseEnter={handleSettingsMouseEnter}
              onMouseLeave={handleSettingsMouseLeave}
            >
              <button
                type="button"
                onClick={() => setIsSettingsMenuOpen((prev) => !prev)}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  isSettingsMenuOpen
                    ? "bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA]"
                    : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
                aria-expanded={isSettingsMenuOpen}
                aria-haspopup="true"
                title="Settings"
              >
                <SlidersHorizontal className="size-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span className="hidden md:inline">Settings</span>
                <ChevronDown className={`size-3 text-slate-400 transition-transform ${isSettingsMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {isSettingsMenuOpen && (
                <div
                  className="absolute left-0 top-full mt-1.5 w-[min(500px,calc(100vw-2rem))] rounded-2xl bg-white/95 dark:bg-[#0c1220]/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-3.5 z-50 animate-in fade-in zoom-in-95 duration-150"
                  onMouseEnter={handleSettingsMouseEnter}
                  onMouseLeave={handleSettingsMouseLeave}
                >
                  <div className="grid grid-cols-2 gap-3">
                    {/* Column 1 */}
                    <div className="space-y-1">
                      {/* Add Employee */}
                      <Link
                        href="/admin/users/add"
                        onClick={() => setIsSettingsMenuOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-[#4F6DF5]/10 dark:hover:bg-[#4F6DF5]/15 transition-colors group cursor-pointer"
                      >
                        <div className="size-10 rounded-2xl bg-[#4F6DF5]/10 dark:bg-[#4F6DF5]/20 border border-[#4F6DF5]/20 dark:border-[#4F6DF5]/30 flex items-center justify-center text-[#4F6DF5] dark:text-[#60A5FA] shrink-0">
                          <UserPlus className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Add Employee
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            Add new user to CRM...
                          </p>
                        </div>
                      </Link>

                      {/* Employee List */}
                      <Link
                        href="/admin/users"
                        onClick={() => setIsSettingsMenuOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-[#4F6DF5]/10 dark:hover:bg-[#4F6DF5]/15 transition-colors group cursor-pointer"
                      >
                        <div className="size-10 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/40 flex items-center justify-center text-[#4F6DF5] dark:text-[#60A5FA] shrink-0">
                          <Users className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Employee List
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            List of all users...
                          </p>
                        </div>
                      </Link>

                      {/* Team (Placeholder - Non-functional) */}
                      <div
                        className="flex items-start gap-3 p-2.5 rounded-xl text-slate-400 dark:text-slate-500 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors group cursor-not-allowed"
                        title="Team management is accessible via Governance > Teams in the sidebar."
                      >
                        <div className="size-10 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/50 flex items-center justify-center text-slate-400 dark:text-slate-500 shrink-0">
                          <Network className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Team</span>
                            <span className="text-[9px] px-1 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-400">Nav</span>
                          </div>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                            Use Teams in sidebar...
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Column 2 */}
                    <div className="space-y-1 flex flex-col justify-between">
                      {/* Profile (Working!) */}
                      <Link
                        href="/admin/profiles"
                        onClick={() => setIsSettingsMenuOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-[#4F6DF5]/10 dark:hover:bg-[#4F6DF5]/15 transition-colors group cursor-pointer"
                      >
                        <div className="size-10 rounded-2xl bg-sky-50 dark:bg-sky-950/40 border border-sky-100 dark:border-sky-900/40 flex items-center justify-center text-sky-600 dark:text-sky-400 group-hover:scale-105 transition-transform shrink-0">
                          <UserCog className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Profile
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            Working level of employee..
                          </p>
                        </div>
                      </Link>

                      {/* Permissions */}
                      <Link
                        href="/admin/settings/permissions"
                        onClick={() => setIsSettingsMenuOpen(false)}
                        className="flex items-start gap-3 p-2.5 rounded-xl text-slate-700 dark:text-slate-300 hover:bg-[#4F6DF5]/10 dark:hover:bg-[#4F6DF5]/15 transition-colors group cursor-pointer"
                      >
                        <div className="size-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/40 flex items-center justify-center text-[#4F6DF5] dark:text-[#60A5FA] group-hover:scale-105 transition-transform shrink-0">
                          <ShieldCheck className="size-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-[#4F6DF5] dark:group-hover:text-[#60A5FA] transition-colors">
                            Permissions
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            User permission allotment..
                          </p>
                        </div>
                      </Link>

                      {/* More Button */}
                      <div className="p-2.5 flex items-center">
                        <Link
                          href="/admin/settings/configuration"
                          onClick={() => setIsSettingsMenuOpen(false)}
                          className="px-6 py-2 rounded-xl bg-[#4F6DF5] hover:bg-[#435dd4] active:bg-[#384fc0] text-white text-xs font-semibold shadow-sm shadow-[#4F6DF5]/25 transition-all inline-block text-center cursor-pointer"
                        >
                          More
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Team Chat */}
            {canChat && (
              <Link
                href="/admin/chat"
                prefetch={true}
                className={`print:hidden relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
                  pathname.startsWith("/admin/chat")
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

            {/* Email (Upcoming - Disabled) */}
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="hidden sm:flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-400 dark:text-slate-500 opacity-60 cursor-not-allowed shrink-0"
              title="Email Integration — Upcoming"
              aria-label="Email Integration (Upcoming)"
            >
              <Mail className="size-3.5 shrink-0" />
              <span className="hidden xl:inline">Email</span>
              <span className="hidden 2xl:inline px-1.5 py-0.2 rounded-full bg-slate-200/70 dark:bg-white/[0.08] text-slate-500 dark:text-slate-400 text-[9px] font-semibold leading-tight">
                Soon
              </span>
            </button>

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

          {/* Right Header Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={handleToggleTheme}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]"
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              title={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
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
                <div className="absolute right-0 mt-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl bg-white/95 dark:bg-[#0c1220]/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-4 z-40 animate-in fade-in zoom-in-95 duration-150">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-200/70 dark:border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        Notifications
                      </h3>
                      <Badge tone="info">
                        0 Unread
                      </Badge>
                    </div>
                    <button
                      onClick={() => setIsNotificationsOpen(false)}
                      className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg"
                      aria-label="Close notifications popover"
                    >
                      <X className="size-4" />
                    </button>
                  </div>

                  {/* UI Kit Empty State component */}
                  <EmptyState
                    title="All caught up"
                    description="No pending system alerts or security warnings. Real-time administrator activities are logged in the audit trail."
                    icon="Bell"
                    className="py-4 border-0 shadow-none bg-transparent"
                  />

                  <div className="pt-3 border-t border-slate-200/70 dark:border-white/[0.08] flex items-center justify-between text-xs">
                    <Link
                      href="/admin/activity"
                      onClick={() => setIsNotificationsOpen(false)}
                      className="text-[11px] font-medium text-[#4F6DF5] dark:text-[#60A5FA] hover:underline"
                    >
                      View Activity Log →
                    </Link>
                    <span className="text-[10px] text-slate-400">
                      Live Telemetry
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Dropdown */}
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
                aria-label="Admin profile menu"
                aria-expanded={isProfileOpen}
                aria-haspopup="true"
              >
                <div className="flex items-center justify-center size-7 rounded-lg bg-gradient-to-br from-[#4F6DF5] to-[#60A5FA] text-white font-bold text-xs shadow-xs shrink-0">
                  {adminName.slice(0, 2).toUpperCase()}
                </div>
                <div className="hidden xl:flex flex-col text-left">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 max-w-[110px] truncate leading-tight">
                    {adminName}
                  </span>
                  <span className="text-[10px] font-mono text-[#4F6DF5] dark:text-[#60A5FA] leading-tight">
                    {adminRole}
                  </span>
                </div>
                <ChevronDown className="size-3.5 text-slate-400 shrink-0" />
              </button>

              {/* Profile Dropdown Menu */}
              {isProfileOpen && (
                <div className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-2xl bg-white/95 dark:bg-[#0c1220]/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-3 z-40 animate-in fade-in zoom-in-95 duration-150">
                  {/* Authenticated Identity Details */}
                  <div className="p-2.5 rounded-xl bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {adminName}
                      </span>
                      <Badge tone="info">
                        <ShieldCheck className="size-2.5 mr-1 inline" />
                        {adminRole}
                      </Badge>
                    </div>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {adminEmail}
                    </p>
                    <div className="pt-1 flex items-center gap-1.5 text-[10px] text-slate-400">
                      <span className="size-1.5 rounded-full bg-emerald-500" />
                      <span>Full Governance Privileges</span>
                    </div>
                  </div>

                  {/* Navigation Links */}
                  <div className="py-2 space-y-0.5">
                    <Link
                      href="/admin/settings"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Settings className="size-4 text-slate-400" />
                      <span>System Settings</span>
                    </Link>
                    <Link
                      href="/admin/activity"
                      onClick={() => setIsProfileOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <History className="size-4 text-slate-400" />
                      <span>Audit Activity Log</span>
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

        {/* Page Content Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
