"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Mail,
  PenSquare,
  Inbox,
  Send,
  Users,
  Folder,
  FolderOpen,
  ChevronRight,
} from "lucide-react";

interface QuickMenuFolder {
  id: string;
  name: string;
  messageCount: number;
}

interface EmailQuickMenuProps {
  basePath: string;
}

export function EmailQuickMenu({ basePath }: EmailQuickMenuProps) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [folders, setFolders] = useState<QuickMenuFolder[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const hoverCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deferredEventTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const isEmailRoute = pathname.startsWith(basePath);

  const fetchSummary = useCallback(async () => {
    try {
      const res = await fetch("/api/email/summary", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        unreadCount?: number;
        folders?: QuickMenuFolder[];
      };
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
      if (Array.isArray(data.folders)) {
        setFolders(data.folders);
      }
    } catch {
      // Ignore transient polling failures
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadSummary = async () => {
      if (!isMounted) return;
      if (typeof document !== "undefined" && document.hidden) return;
      await fetchSummary();
    };

    void loadSummary();

    const intervalId = setInterval(() => {
      void loadSummary();
    }, 45_000);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        void loadSummary();
      }
    };

    const handleUnreadUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<{ unreadCount?: number }>;
      if (deferredEventTimerRef.current) {
        clearTimeout(deferredEventTimerRef.current);
      }
      deferredEventTimerRef.current = setTimeout(() => {
        if (!isMounted) return;
        const nextCount = customEvent.detail?.unreadCount;
        if (typeof nextCount === "number") {
          setUnreadCount(nextCount);
        } else {
          void fetchSummary();
        }
      }, 0);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("se-email-unread-updated", handleUnreadUpdated);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
      if (deferredEventTimerRef.current) {
        clearTimeout(deferredEventTimerRef.current);
      }
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("se-email-unread-updated", handleUnreadUpdated);
    };
  }, [fetchSummary]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleEscape);
      if (hoverCloseTimerRef.current) {
        clearTimeout(hoverCloseTimerRef.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    if (hoverCloseTimerRef.current) {
      clearTimeout(hoverCloseTimerRef.current);
    }
    hoverCloseTimerRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 180);
  };

  return (
    <div
      ref={containerRef}
      className="relative print:hidden shrink-0"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] ${
          isEmailRoute || isOpen
            ? "bg-[#4F6DF5]/15 border-[#4F6DF5]/35 text-[#4F6DF5] dark:text-[#60A5FA]"
            : "bg-white/60 dark:bg-white/[0.04] border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/[0.08]"
        }`}
        aria-label="Internal Email"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        title="Internal Email"
      >
        <Mail className="size-3.5 shrink-0" />
        <span className="hidden sm:inline">Email</span>
        {unreadCount > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold leading-tight">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-[340px] sm:w-[390px] rounded-2xl glass-dropdown border border-slate-200/80 dark:border-white/[0.12] shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="grid grid-cols-2 gap-3">
            {/* Left Column: Core Mail Actions */}
            <div className="space-y-1">
              <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Internal Mail
              </p>

              <Link
                href={`${basePath}?tab=compose`}
                onClick={() => setIsOpen(false)}
                role="menuitem"
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-[#4F6DF5] dark:text-[#60A5FA] bg-[#4F6DF5]/10 hover:bg-[#4F6DF5]/15 transition-colors"
              >
                <PenSquare className="size-3.5 shrink-0" />
                <span>Compose</span>
              </Link>

              <Link
                href={`${basePath}?tab=inbox`}
                onClick={() => setIsOpen(false)}
                role="menuitem"
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Inbox className="size-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                  <span>Inbox</span>
                </span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#4F6DF5] text-white text-[10px] font-bold leading-none">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </Link>

              <Link
                href={`${basePath}?tab=sent`}
                onClick={() => setIsOpen(false)}
                role="menuitem"
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] transition-colors"
              >
                <Send className="size-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Sent Mail</span>
              </Link>

              <Link
                href={`${basePath}?tab=groups`}
                onClick={() => setIsOpen(false)}
                role="menuitem"
                className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] transition-colors"
              >
                <Users className="size-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
                <span>Groups</span>
              </Link>
            </div>

            {/* Right Column: Folders */}
            <div className="space-y-1 border-l border-slate-200/70 dark:border-white/[0.08] pl-3">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Folders
              </p>

              <Link
                href={`${basePath}?tab=folders`}
                onClick={() => setIsOpen(false)}
                role="menuitem"
                className="flex items-center justify-between gap-2 px-2 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] transition-colors"
              >
                <span className="flex items-center gap-2">
                  <FolderOpen className="size-3.5 shrink-0 text-amber-500" />
                  <span>Folder</span>
                </span>
                <ChevronRight className="size-3 text-slate-400" />
              </Link>

              <div className="max-h-40 overflow-y-auto space-y-0.5 pt-0.5">
                {folders.length === 0 ? (
                  <p className="px-2 py-1.5 text-[11px] text-slate-400 dark:text-slate-500 italic">
                    No custom folders
                  </p>
                ) : (
                  folders.map((folder) => (
                    <Link
                      key={folder.id}
                      href={`${basePath}?tab=folders&folderId=${encodeURIComponent(folder.id)}`}
                      onClick={() => setIsOpen(false)}
                      role="menuitem"
                      className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/[0.08] transition-colors"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <Folder className="size-3 shrink-0 text-slate-400" />
                        <span className="truncate">{folder.name}</span>
                      </span>
                      {folder.messageCount > 0 && (
                        <span className="text-[10px] text-slate-400 font-medium shrink-0">
                          {folder.messageCount}
                        </span>
                      )}
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
