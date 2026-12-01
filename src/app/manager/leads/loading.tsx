import { Card, Skeleton } from "@/src/components/ui";

export default function ManagerLeadsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading Team Leads">
      {/* Top Controls & Status Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <Skeleton w={80} h={36} className="rounded-xl" />
          <Card className="flex items-center gap-1.5 p-1.5">
            {["All", "Unread", "Read", "Followups", "Trials", "Clients"].map((tab) => (
              <Skeleton key={tab} w={76} h={28} className="rounded-xl" />
            ))}
          </Card>
        </div>
        <Skeleton w={80} h={32} className="rounded-xl self-end lg:self-center" />
      </div>

      {/* Search & Sort Bar */}
      <Card className="flex items-center justify-between gap-3 p-3">
        <Skeleton w={256} h={32} className="rounded-xl max-w-full" />
        <div className="flex items-center gap-2">
          <Skeleton w={112} h={28} className="rounded-lg" />
          <Skeleton w={80} h={28} className="rounded-lg" />
        </div>
      </Card>

      {/* Leads List Skeleton */}
      <Card className="overflow-hidden divide-y divide-border/60">
        {[1, 2, 3, 4, 5, 6].map((row) => (
          <div key={row} className="px-6 py-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Skeleton w={32} h={32} className="rounded-full shrink-0" />
              <Skeleton w={112} h={14} />
            </div>
            <Skeleton w={128} h={14} />
            <Skeleton w={80} h={24} className="rounded-full" />
            <Skeleton w={96} h={14} />
          </div>
        ))}
      </Card>
    </div>
  );
}
