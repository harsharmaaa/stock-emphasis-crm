"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

interface ApprovedPaymentEvent {
  id: string;
  employeeName: string;
  teamName: string | null;
  amount: number;
  updatedAt: string;
}

const CURSOR_STORAGE_KEY = "se_crm_pay_cel_cursor";
const SEEN_STORAGE_KEY = "se_crm_pay_cel_seen";
const MAX_SEEN_IDS = 200;
const POLL_INTERVAL_MS = 12_000;
const DISPLAY_DURATION_MS = 2400;
const EXIT_DURATION_MS = 650;

function formatINR(val: number): string {
  return new Intl.NumberFormat("en-IN", {
    maximumFractionDigits: 0,
  }).format(val);
}

function readSeenIds(): string[] {
  try {
    const raw = sessionStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(-MAX_SEEN_IDS)
      : [];
  } catch {
    return [];
  }
}

function writeSeenIds(ids: string[]): void {
  try {
    sessionStorage.setItem(
      SEEN_STORAGE_KEY,
      JSON.stringify(ids.slice(-MAX_SEEN_IDS))
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function PaymentCelebrationListener() {
  const [queue, setQueue] = useState<ApprovedPaymentEvent[]>([]);
  const [isExiting, setIsExiting] = useState(false);

  const cursorRef = useRef<string | null>(null);
  const seenIdsRef = useRef<string[]>([]);
  const isPollingRef = useRef(false);

  const pollApprovals = useCallback(async () => {
    if (typeof document === "undefined" || document.visibilityState !== "visible") {
      return;
    }
    if (isPollingRef.current) return;
    isPollingRef.current = true;

    try {
      if (!cursorRef.current) {
        try {
          const saved = sessionStorage.getItem(CURSOR_STORAGE_KEY);
          if (saved) {
            cursorRef.current = saved;
          } else {
            const baseline = new Date().toISOString();
            cursorRef.current = baseline;
            sessionStorage.setItem(CURSOR_STORAGE_KEY, baseline);
            return;
          }
        } catch {
          cursorRef.current = new Date().toISOString();
          return;
        }
      }

      if (seenIdsRef.current.length === 0) {
        seenIdsRef.current = readSeenIds();
      }

      const res = await fetch(
        `/api/payments/recent-approvals?since=${encodeURIComponent(cursorRef.current)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;

      const data = (await res.json()) as {
        serverTime?: string;
        approvals?: ApprovedPaymentEvent[];
      };

      const approvals = Array.isArray(data.approvals) ? data.approvals : [];
      const seenSet = new Set(seenIdsRef.current);
      const freshItems: ApprovedPaymentEvent[] = [];

      let latestCursor = cursorRef.current;

      for (const item of approvals) {
        if (item.updatedAt > latestCursor) {
          latestCursor = item.updatedAt;
        }
        if (!seenSet.has(item.id)) {
          seenSet.add(item.id);
          seenIdsRef.current.push(item.id);
          freshItems.push(item);
        }
      }

      if (freshItems.length > 0) {
        if (seenIdsRef.current.length > MAX_SEEN_IDS) {
          seenIdsRef.current = seenIdsRef.current.slice(-MAX_SEEN_IDS);
        }
        writeSeenIds(seenIdsRef.current);
        setQueue((prev) => [...prev, ...freshItems]);
      }

      const nextCursor =
        approvals.length > 0
          ? latestCursor
          : data.serverTime || cursorRef.current;
      cursorRef.current = nextCursor;
      try {
        sessionStorage.setItem(CURSOR_STORAGE_KEY, nextCursor);
      } catch {
        // Ignore storage errors
      }
    } catch {
      // Ignore transient network errors
    } finally {
      isPollingRef.current = false;
    }
  }, []);

  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      void pollApprovals();
    }, 0);

    const intervalId = window.setInterval(() => {
      void pollApprovals();
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void pollApprovals();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [pollApprovals]);

  const activeItem = queue[0] ?? null;

  const dismissActive = useCallback(() => {
    setIsExiting(true);
  }, []);

  useEffect(() => {
    if (!activeItem || isExiting) return;

    const timer = window.setTimeout(() => {
      setIsExiting(true);
    }, DISPLAY_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [activeItem, isExiting]);

  useEffect(() => {
    if (!isExiting) return;

    const timer = window.setTimeout(() => {
      setQueue((prev) => prev.slice(1));
      setIsExiting(false);
    }, EXIT_DURATION_MS);

    return () => window.clearTimeout(timer);
  }, [isExiting]);

  if (!activeItem) return null;

  const remainingCount = queue.length - 1;

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex justify-center px-4 w-full max-w-md"
    >
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes water-drop-ripple {
            0% {
              transform: scale(0.7);
              opacity: 0.65;
            }
            100% {
              transform: scale(1.95);
              opacity: 0;
            }
          }
          @keyframes water-drop-enter {
            0% {
              opacity: 0;
              transform: translateY(16px) scale(0.96);
            }
            100% {
              opacity: 1;
              transform: translateY(0) scale(1);
            }
          }
          @keyframes water-drop-shimmer {
            0% {
              transform: translateX(-120%);
              opacity: 0;
            }
            35% {
              opacity: 0.55;
            }
            100% {
              transform: translateX(140%);
              opacity: 0;
            }
          }
          @keyframes water-drop-progress {
            0% {
              transform: scaleX(1);
            }
            100% {
              transform: scaleX(0);
            }
          }
          .water-drop-card-enter {
            animation: water-drop-enter 280ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
          @keyframes water-drop-exit {
            0% {
              opacity: 1;
              transform: translateY(0) scale(1);
              filter: blur(0px);
            }
            100% {
              opacity: 0;
              transform: translateY(-500px) scale(0.985);
              filter: blur(2px);
            }
          }
          .water-drop-card-exit {
            animation: water-drop-exit ${EXIT_DURATION_MS}ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
          }
          .water-drop-ring-1 {
            animation: water-drop-ripple 1.8s cubic-bezier(0.16, 1, 0.3, 1) infinite;
          }
          .water-drop-ring-2 {
            animation: water-drop-ripple 1.8s cubic-bezier(0.16, 1, 0.3, 1) 0.55s infinite;
          }
          .water-drop-shimmer {
            animation: water-drop-shimmer 1.1s ease-out 1;
          }
          .water-drop-progress {
            animation: water-drop-progress ${DISPLAY_DURATION_MS}ms linear forwards;
          }
        }
      `}</style>

      <div
        key={activeItem.id}
        role="status"
        onClick={dismissActive}
        className={`pointer-events-auto relative overflow-hidden w-full rounded-2xl border border-emerald-400/35 dark:border-emerald-400/25 bg-white/85 dark:bg-[#0c1424]/85 backdrop-blur-xl shadow-2xl shadow-emerald-500/15 px-4 py-3 flex items-center gap-3 cursor-pointer ${isExiting
          ? "water-drop-card-exit motion-reduce:opacity-0"
          : "water-drop-card-enter opacity-100"
          }`}
      >
        {/* Subtle Glass Shimmer Sweep on Entrance */}
        <span
          aria-hidden="true"
          className="water-drop-shimmer motion-reduce:hidden pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-emerald-400/15 dark:via-cyan-400/15 to-transparent"
        />

        {/* Water-Drop Ripple Icon */}
        <div className="relative size-9 flex items-center justify-center shrink-0">
          <span
            aria-hidden="true"
            className="water-drop-ring-1 motion-reduce:animate-none absolute inset-0 rounded-full border border-emerald-400/50 dark:border-cyan-400/40"
          />
          <span
            aria-hidden="true"
            className="water-drop-ring-2 motion-reduce:animate-none absolute inset-0 rounded-full border border-cyan-400/40 dark:border-emerald-400/30"
          />
          <span className="relative size-8 rounded-full bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-400/40 flex items-center justify-center text-sm">
            <span aria-hidden="true">✨</span>
          </span>
        </div>

        {/* Message */}
        <div className="min-w-0 flex-1 relative z-10">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 tracking-wide">
              <span aria-hidden="true" className="mr-1">
                ✨
              </span>
              Payment Verified
            </span>
            {remainingCount > 0 && (
              <span className="px-1.5 py-0 rounded-full text-[10px] font-bold bg-[#4F6DF5]/15 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/25">
                +{remainingCount} more
              </span>
            )}
          </div>
          <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white truncate mt-0.5">
            <span aria-hidden="true">👤 </span>
            {activeItem.employeeName}
            {" • "}
            <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono">
              <span aria-hidden="true">💰 </span>₹{formatINR(activeItem.amount)}
            </span>
            {activeItem.teamName ? (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {" • "}
                {activeItem.teamName}
              </span>
            ) : null}
          </div>
        </div>

        {/* Dismiss */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismissActive();
          }}
          aria-label="Dismiss celebration"
          className="relative z-10 p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-white/[0.06] transition-colors shrink-0 cursor-pointer"
        >
          <X className="size-3.5" />
        </button>

        {/* Ultra-thin Bottom Progress Bar */}
        <span
          aria-hidden="true"
          className="water-drop-progress motion-reduce:hidden absolute bottom-0 left-0 right-0 h-[2px] origin-left bg-gradient-to-r from-emerald-500 via-cyan-400 to-emerald-400"
        />
      </div>
    </div>
  );
}
