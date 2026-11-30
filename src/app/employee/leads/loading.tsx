import { Skeleton } from "@/src/components/ui/Skeleton";
import { Card } from "@/src/components/ui/Card";

export default function EmployeeLeadsLoading() {
  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16 animate-pulse" aria-busy="true">
      {/* 1. TOP CONTROLS & STATUS TABS BAR SKELETON */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none flex-wrap sm:flex-nowrap">
          {/* Add Button Skeleton */}
          <Skeleton w={76} h={36} className="rounded-xl shrink-0" />

          {/* Status Tabs Skeleton */}
          <div className="glass tabs-scroll inline-flex p-1 gap-1 rounded-[14px]">
            {["All", "Unread", "Read", "Followups", "Trials", "Clients", "Disposed"].map((tab) => (
              <Skeleton
                key={tab}
                w={80}
                h={32}
                className="rounded-[10px] shrink-0"
              />
            ))}
          </div>
        </div>

        {/* Right Action Buttons Skeleton (Filters, Fetch, Refresh) */}
        <div className="flex items-center gap-2 self-end lg:self-center shrink-0">
          <Skeleton w={84} h={36} className="rounded-xl" />
          <Skeleton w={80} h={36} className="rounded-xl" />
          <Skeleton w={36} h={36} className="rounded-xl" />
        </div>
      </div>

      {/* 2. SEARCH & PER PAGE BAR SKELETON */}
      <Card className="flex items-center justify-between gap-3 p-2.5 rounded-2xl shadow-xs">
        <Skeleton w="100%" h={36} className="max-w-lg rounded-xl" />
        <Skeleton w={80} h={36} className="rounded-xl shrink-0" />
      </Card>

      {/* 3. SORTING PILLS SKELETON */}
      <Card className="flex items-center justify-between gap-3 p-2.5 rounded-2xl shadow-xs overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-2">
          <Skeleton w={70} h={28} className="rounded-xl shrink-0" />
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <Skeleton key={i} w={72} h={28} className="rounded-xl shrink-0" />
          ))}
        </div>
        <Skeleton w={68} h={28} className="rounded-xl shrink-0" />
      </Card>

      {/* 4. LEADS ROW CARDS SKELETON */}
      <div className="space-y-3">
        {[1, 2, 3, 4, 5].map((idx) => (
          <Card
            key={idx}
            className="p-4 sm:p-5 rounded-2xl grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 lg:gap-6"
          >
            {/* Col 1: Metadata */}
            <div className="lg:col-span-3 space-y-2 border-b lg:border-b-0 lg:border-r border-slate-200/60 dark:border-white/[0.06] pb-3 lg:pb-0 lg:pr-4">
              <Skeleton w={80} h={16} className="rounded" />
              <Skeleton w={110} h={12} className="rounded" />
              <Skeleton w={130} h={14} className="rounded" />
              <Skeleton w={100} h={14} className="rounded" />
              <Skeleton w={120} h={12} className="rounded" />
            </div>

            {/* Col 2: Client Info */}
            <div className="lg:col-span-3 space-y-2 border-b lg:border-b-0 lg:border-r border-slate-200/60 dark:border-white/[0.06] pb-3 lg:pb-0 lg:pr-4">
              <Skeleton w={140} h={16} className="rounded" />
              <Skeleton w={110} h={14} className="rounded" />
              <Skeleton w={150} h={14} className="rounded" />
              <Skeleton w={120} h={12} className="rounded" />
            </div>

            {/* Col 3: Status & Interaction */}
            <div className="lg:col-span-3 space-y-2 border-b lg:border-b-0 lg:border-r border-slate-200/60 dark:border-white/[0.06] pb-3 lg:pb-0 lg:pr-4">
              <Skeleton w={90} h={20} className="rounded-md" />
              <Skeleton w="90%" h={12} className="rounded" />
              <Skeleton w={130} h={12} className="rounded" />
              <Skeleton w={70} h={16} className="rounded" />
              <Skeleton w={110} h={18} className="rounded-full" />
            </div>

            {/* Col 4: Quick Actions & Timestamps */}
            <div className="lg:col-span-3 space-y-2.5 flex flex-col justify-between h-full">
              <Skeleton w={200} h={32} className="rounded-xl" />
              <Skeleton w={130} h={12} className="rounded" />
              <div className="flex items-center gap-1.5">
                <Skeleton w={60} h={18} className="rounded-full" />
                <Skeleton w={80} h={18} className="rounded-full" />
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
