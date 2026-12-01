import { Card, Skeleton } from "@/src/components/ui";

export default function EmployeeOverviewLoading() {
  return (
    <div className="space-y-6 w-full min-w-0" aria-busy="true" aria-label="Loading employee dashboard">
      {/* Header Skeleton */}
      <Card className="p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton w={128} h={16} className="rounded-full" />
          <Skeleton w={240} h={28} className="rounded-xl" />
          <Skeleton w={320} h={14} className="rounded-md max-w-full" />
        </div>
        <div className="flex items-center gap-2.5">
          <Skeleton w={96} h={36} className="rounded-xl" />
          <Skeleton w={112} h={36} className="rounded-xl" />
        </div>
      </Card>

      {/* Row 1: Target Card + Reminders Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <Card className="lg:col-span-7 p-6 space-y-4">
          <div className="flex justify-between items-center">
            <Skeleton w={160} h={20} />
            <Skeleton w={80} h={20} className="rounded-full" />
          </div>
          <Skeleton w={192} h={32} />
          <Skeleton w="100%" h={12} className="rounded-full" />
        </Card>

        <Card className="lg:col-span-5 p-4 space-y-3">
          <div className="flex gap-2">
            <Skeleton w={112} h={28} className="rounded-xl" />
            <Skeleton w={96} h={28} className="rounded-xl" />
            <Skeleton w={80} h={28} className="rounded-xl" />
          </div>
          <div className="space-y-2 pt-2">
            <Skeleton w="100%" h={32} className="rounded-xl" />
            <Skeleton w="100%" h={32} className="rounded-xl" />
          </div>
        </Card>
      </div>

      {/* Row 2: 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i} className="p-5 sm:p-6 space-y-4">
            <div className="flex justify-between items-center">
              <Skeleton w={80} h={12} />
              <Skeleton w={36} h={36} className="rounded-full" />
            </div>
            <Skeleton w={112} h={28} />
            <Skeleton w={96} h={10} />
          </Card>
        ))}
      </div>
    </div>
  );
}
