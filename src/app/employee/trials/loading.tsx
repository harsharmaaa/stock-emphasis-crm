import { Card, Skeleton } from "@/src/components/ui";

export default function EmployeeTrialsLoading() {
  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16" aria-busy="true" aria-label="Loading free trials">
      {/* Header skeleton */}
      <Card className="flex items-center justify-between p-4">
        <Skeleton w={160} h={24} className="rounded-lg" />
        <Skeleton w={96} h={32} className="rounded-xl" />
      </Card>

      {/* Filter box skeleton */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} w="100%" h={36} className="rounded-xl" />
          ))}
        </div>
      </Card>

      {/* Table skeleton */}
      <Card className="p-5 space-y-3">
        {[1, 2, 3, 4, 5].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4">
            <Skeleton w={120} h={16} />
            <Skeleton w={160} h={16} />
            <Skeleton w={100} h={16} />
            <Skeleton w={80} h={22} className="rounded-full" />
          </div>
        ))}
      </Card>
    </div>
  );
}
