import { Suspense } from "react";
import { requireEmployeeSession } from "@/src/lib/auth-guard";
import { assertPagePermission } from "@/src/features/permissions/server";
import {
  getEmployeeTrialHistoryAction,
  getEmployeeTrialFiltersAction,
} from "@/src/features/trials/actions";
import { EmployeeTrialsClient } from "@/src/features/trials/employee-trials-client";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Free Trial | Staff Portal",
  description: "View and manage active and historical free trial subscriptions.",
};

function TrialsLoadingSkeleton() {
  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16 animate-pulse">
      {/* Header skeleton */}
      <div className="flex items-center justify-between p-4 rounded-2xl bg-white/70 dark:bg-[#0c1220]/75 border border-slate-200/80 dark:border-white/[0.08]">
        <div className="h-6 w-36 rounded-lg bg-slate-200/70 dark:bg-white/[0.08]" />
        <div className="h-8 w-24 rounded-xl bg-slate-200/70 dark:bg-white/[0.08]" />
      </div>

      {/* Filter box skeleton */}
      <div className="p-4 rounded-2xl bg-white/70 dark:bg-[#0c1220]/75 border border-slate-200/80 dark:border-white/[0.08] space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-9 rounded-xl bg-slate-100/80 dark:bg-slate-900/60" />
          ))}
        </div>
      </div>

      {/* Table skeleton */}
      <div className="rounded-2xl bg-white/70 dark:bg-[#0c1220]/75 border border-slate-200/80 dark:border-white/[0.08] p-12 flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-400 min-h-[320px]">
        <Loader2 className="size-8 animate-spin text-cyan-500" />
        <span className="text-xs font-medium">Loading free trials...</span>
      </div>
    </div>
  );
}

async function EmployeeTrialsLoader() {
  const employee = await requireEmployeeSession();
  await assertPagePermission(employee.id, employee.role, (p) => p.trial.enabled, "/employee");

  const [filtersRes, trialsRes] = await Promise.all([
    getEmployeeTrialFiltersAction(),
    getEmployeeTrialHistoryAction({ page: 1, pageSize: 10 }),
  ]);

  const leadSources = filtersRes.success && filtersRes.leadSources ? filtersRes.leadSources : [];
  const teams = filtersRes.success && filtersRes.teams ? filtersRes.teams : [];
  const employees = filtersRes.success && filtersRes.employees ? filtersRes.employees : [];

  const initialTrials = trialsRes.success && trialsRes.trials ? trialsRes.trials : [];
  const initialTotalCount = trialsRes.totalCount ?? 0;
  const initialTotalPages = trialsRes.totalPages ?? 1;

  return (
    <EmployeeTrialsClient
      initialTrials={initialTrials}
      initialTotalCount={initialTotalCount}
      initialTotalPages={initialTotalPages}
      leadSources={leadSources}
      teams={teams}
      employees={employees}
    />
  );
}

export default function EmployeeTrialsPage() {
  return (
    <Suspense fallback={<TrialsLoadingSkeleton />}>
      <EmployeeTrialsLoader />
    </Suspense>
  );
}
