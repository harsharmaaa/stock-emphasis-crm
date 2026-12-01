import { Suspense } from "react";
import { requireAdminSession } from "@/src/lib/auth-guard";
import {
  getManagerTrialHistoryAction,
  getManagerTrialHistoryFiltersAction,
  type TrialHistoryItem,
  type GetTrialHistoryFilterOptions,
} from "@/src/features/manager/trial-history-actions";
import { TrialHistoryClient } from "@/src/features/manager/trial-history-client";
import type { Metadata } from "next";
import { Card, Skeleton } from "@/src/components/ui";

export const metadata: Metadata = {
  title: "Trial History | Admin Console",
  description: "View and filter client free trial subscriptions across the organization.",
};

interface AdminTrialHistoryPageProps {
  searchParams?: Promise<{
    profile?: string;
    employeeId?: string;
    leadSource?: string;
    teamId?: string;
    fromDate?: string;
    toDate?: string;
    status?: string;
    search?: string;
    sortBy?: "createdAt" | "clientName" | "productName" | "startDate" | "endDate" | "status";
    sortOrder?: "asc" | "desc";
    page?: string;
    pageSize?: string;
  }>;
}

function AdminTrialHistoryLoadingSkeleton() {
  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16" aria-busy="true" aria-label="Loading trial history">
      <Card className="flex items-center justify-between p-4">
        <Skeleton w={176} h={24} className="rounded-lg" />
        <Skeleton w={96} h={24} className="rounded-full" />
      </Card>
      <Card className="p-5 space-y-3 min-h-[320px]">
        {[1, 2, 3, 4, 5, 6].map((row) => (
          <div key={row} className="flex items-center justify-between gap-4 py-1.5">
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

async function AdminTrialHistoryLoader({ searchParams }: AdminTrialHistoryPageProps) {
  await requireAdminSession();

  const resolvedParams = searchParams ? await searchParams : {};
  const page = Math.max(1, Number(resolvedParams.page) || 1);
  const pageSize = Math.min(100, Math.max(5, Number(resolvedParams.pageSize) || 10));

  const [filtersRes, trialsRes] = await Promise.all([
    getManagerTrialHistoryFiltersAction(),
    getManagerTrialHistoryAction({
      profile: resolvedParams.profile,
      employeeId: resolvedParams.employeeId,
      leadSource: resolvedParams.leadSource,
      teamId: resolvedParams.teamId,
      fromDate: resolvedParams.fromDate,
      toDate: resolvedParams.toDate,
      status: resolvedParams.status,
      search: resolvedParams.search,
      sortBy: resolvedParams.sortBy,
      sortOrder: resolvedParams.sortOrder,
      page,
      pageSize,
    }),
  ]);

  const defaultFilters: GetTrialHistoryFilterOptions = {
    profiles: [],
    employees: [],
    leadSources: [],
    teams: [],
  };

  const initialFilters = filtersRes.success && filtersRes.filters ? filtersRes.filters : defaultFilters;
  const initialTrials: TrialHistoryItem[] = trialsRes.success && trialsRes.trials ? trialsRes.trials : [];
  const initialTotalCount = trialsRes.totalCount ?? 0;
  const initialTotalPages = trialsRes.totalPages ?? 1;

  return (
    <TrialHistoryClient
      initialTrials={initialTrials}
      initialFilters={initialFilters}
      initialTotalCount={initialTotalCount}
      initialTotalPages={initialTotalPages}
      initialPage={page}
      initialPageSize={pageSize}
      basePath="/admin/history/trials"
      initialParams={{
        profile: resolvedParams.profile,
        employeeId: resolvedParams.employeeId,
        leadSource: resolvedParams.leadSource,
        teamId: resolvedParams.teamId,
        fromDate: resolvedParams.fromDate,
        toDate: resolvedParams.toDate,
        status: resolvedParams.status,
        search: resolvedParams.search,
        sortBy: resolvedParams.sortBy,
        sortOrder: resolvedParams.sortOrder,
      }}
    />
  );
}

export default function AdminTrialHistoryPage(props: AdminTrialHistoryPageProps) {
  return (
    <Suspense fallback={<AdminTrialHistoryLoadingSkeleton />}>
      <AdminTrialHistoryLoader {...props} />
    </Suspense>
  );
}
