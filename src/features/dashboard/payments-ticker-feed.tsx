"use client";

import { CreditCard } from "lucide-react";

export interface PaymentFeedTickerItem {
  id: string;
  leadName: string;
  amount: number;
  paymentDate: string | Date;
  modeName?: string | null;
  ownerName?: string | null;
  paymentType?: string | null;
}

interface PaymentsTickerFeedProps {
  items: PaymentFeedTickerItem[];
  formatINR: (val: number) => string;
  emptySubtitle?: string;
}

function PaymentRow({
  p,
  formatINR,
}: {
  p: PaymentFeedTickerItem;
  formatINR: (val: number) => string;
}) {
  const metaSuffix = p.ownerName
    ? ` • ${p.ownerName}`
    : p.paymentType
      ? ` • ${p.paymentType}`
      : "";

  return (
    <div
      tabIndex={0}
      className="py-2.5 flex items-center justify-between gap-3 group hover:bg-slate-50/70 dark:hover:bg-white/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]/50 px-2 rounded-xl transition-colors"
    >
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
          {p.leadName}
        </p>
        <p className="text-xs text-slate-600 dark:text-slate-400 font-mono truncate">
          {p.modeName || "Standard Mode"}
          {metaSuffix}
        </p>
      </div>
      <div className="text-right shrink-0">
        <div className="text-xs font-black text-emerald-600 dark:text-emerald-400">
          +₹{formatINR(p.amount)}
        </div>
        <span className="text-[11px] text-slate-600 dark:text-slate-400 font-mono">
          {new Date(p.paymentDate).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            timeZone: "Asia/Kolkata",
          })}
        </span>
      </div>
    </div>
  );
}

export function PaymentsTickerFeed({
  items,
  formatINR,
  emptySubtitle = "Approved transactions will appear here in real-time.",
}: PaymentsTickerFeedProps) {
  if (items.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-600 dark:text-slate-400 space-y-2">
        <CreditCard className="size-8 text-slate-300 dark:text-slate-600" />
        <p className="text-xs font-medium">No recent payments recorded.</p>
        <span className="text-xs text-slate-500">{emptySubtitle}</span>
      </div>
    );
  }

  const durationSeconds = Math.max(8, items.length * 4);

  return (
    <div className="relative h-full min-h-0 overflow-hidden motion-reduce:overflow-y-auto group">
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          @keyframes payments-vertical-ticker {
            0% { transform: translateY(0); }
            100% { transform: translateY(-50%); }
          }
          .payments-ticker-track {
            animation: payments-vertical-ticker ${durationSeconds}s linear infinite;
          }
          .group:hover .payments-ticker-track,
          .group:focus-within .payments-ticker-track {
            animation-play-state: paused;
          }
        }
      `}</style>
      <div className="payments-ticker-track divide-y divide-slate-150 dark:divide-white/[0.05]">
        {items.map((p) => (
          <PaymentRow key={p.id} p={p} formatINR={formatINR} />
        ))}
        <div className="motion-reduce:hidden divide-y divide-slate-150 dark:divide-white/[0.05]">
          {items.map((p) => (
            <PaymentRow key={`${p.id}-dup`} p={p} formatINR={formatINR} />
          ))}
        </div>
      </div>
    </div>
  );
}
