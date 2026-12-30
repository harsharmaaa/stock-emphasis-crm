"use client";

import { Trophy, Megaphone, Sparkles, Users, UserCheck } from "lucide-react";
import type { FloorTargetAchievementItem } from "./target-achievements";

interface AnnouncementsFeedProps {
  items: FloorTargetAchievementItem[];
  announcementBanner?: string | null;
  formatINR: (val: number) => string;
}

function AnnouncementRow({
  item,
  formatINR,
}: {
  item: FloorTargetAchievementItem;
  formatINR: (val: number) => string;
}) {
  const isOverachiever = item.tier === "OVERACHIEVER";
  const isTeam = item.kind === "TEAM";
  const celebrationEmoji = isTeam ? "🏆" : isOverachiever ? "🔥" : "🎯";

  return (
    <div
      tabIndex={0}
      className="py-2.5 px-2 rounded-xl flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.03] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]/50 transition-colors"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <div
          className={`size-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 border ${
            isOverachiever
              ? "bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/25"
              : "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 border-emerald-500/25"
          }`}
        >
          {isOverachiever ? (
            <Sparkles className="size-3.5" />
          ) : (
            <Trophy className="size-3.5" />
          )}
        </div>

        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
              <span aria-hidden="true" className="mr-1">
                {celebrationEmoji}
              </span>
              Congratulations, {item.name}!
            </span>
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/[0.08]">
              {isTeam ? (
                <Users className="size-2.5" />
              ) : (
                <UserCheck className="size-2.5" />
              )}
              <span>{isTeam ? "Team" : "Employee"}</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono truncate">
            ₹{formatINR(item.achievedAmount)} / ₹{formatINR(item.targetAmount)}
          </p>
        </div>
      </div>

      <div className="text-right shrink-0 space-y-0.5">
        <span
          className={`inline-block px-1.5 py-0.5 rounded-full text-[10px] font-bold border ${
            isOverachiever
              ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25"
              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25"
          }`}
        >
          {isOverachiever ? "🎉 Overachiever" : "🎯 Target Achieved"}
        </span>
        <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 font-mono">
          {item.achievementPercent}%
        </div>
      </div>
    </div>
  );
}

export function AnnouncementsFeed({
  items,
  announcementBanner,
  formatINR,
}: AnnouncementsFeedProps) {
  const hasBanner = Boolean(announcementBanner?.trim());
  const durationSeconds = Math.max(8, items.length * 4);

  return (
    <div className="flex flex-col h-full min-h-0 gap-2">
      {hasBanner && (
        <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-800 dark:text-amber-200 leading-relaxed shrink-0">
          <div className="flex items-center gap-1.5 font-bold text-[11px] mb-0.5">
            <Megaphone className="size-3.5 shrink-0" />
            <span>Company Announcement</span>
          </div>
          <p className="text-[11px]">{announcementBanner}</p>
        </div>
      )}

      {items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-slate-600 dark:text-slate-400 space-y-1">
          <Trophy className="size-6 text-slate-300 dark:text-slate-600" />
          <p className="text-xs font-medium">No target announcements yet this month</p>
          <span className="text-[11px] text-slate-500">
            Employees and teams reaching 100% of their monthly target will appear here.
          </span>
        </div>
      ) : (
        <div className="relative flex-1 min-h-0 overflow-hidden group">
          <style>{`
            @keyframes announcements-vertical-ticker {
              0% { transform: translateY(0); }
              100% { transform: translateY(-50%); }
            }
            .announcements-ticker-track {
              animation: announcements-vertical-ticker ${durationSeconds}s linear infinite;
            }
            .group:hover .announcements-ticker-track,
            .group:focus-within .announcements-ticker-track {
              animation-play-state: paused;
            }
            @media (prefers-reduced-motion: reduce) {
              .announcements-ticker-track {
                animation: none !important;
              }
            }
          `}</style>
          <div className="announcements-ticker-track divide-y divide-slate-150 dark:divide-white/[0.05]">
            {items.map((item) => (
              <AnnouncementRow key={item.id} item={item} formatINR={formatINR} />
            ))}
            {items.map((item) => (
              <AnnouncementRow
                key={`${item.id}-dup`}
                item={item}
                formatINR={formatINR}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
