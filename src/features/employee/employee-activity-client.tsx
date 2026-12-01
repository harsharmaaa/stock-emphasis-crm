"use client";

import { useState } from "react";
import type { EmployeeActivityLog } from "./actions";
import { getEmployeeActivityLogsAction } from "./actions";
import {
  PageHeader,
  Card,
  Badge,
  EmptyState,
  Tabs,
  Pagination,
  Skeleton,
} from "@/src/components/ui";
import {
  History,
  Layers,
  Clock,
  User,
} from "lucide-react";

interface EmployeeActivityClientProps {
  initialLogs: EmployeeActivityLog[];
  initialTotalCount: number;
  initialTotalPages: number;
}

const ACTION_FILTERS = [
  { id: "ALL", label: "All My Activity" },
  { id: "INVENTORY_FOLLOW_UP", label: "Follow-ups" },
  { id: "TASK_COMPLETED", label: "Task Completed" },
  { id: "TEAM_MEMBER_ASSIGNED", label: "Team Assignments" },
  { id: "STATUS_TOGGLED", label: "Status Toggled" },
] as const;

export function EmployeeActivityClient({
  initialLogs,
  initialTotalCount,
  initialTotalPages,
}: EmployeeActivityClientProps) {
  const [logs, setLogs] = useState<EmployeeActivityLog[]>(initialLogs);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [currentPage, setCurrentPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [isLoading, setIsLoading] = useState(false);

  const fetchLogs = async (page: number, filter: string) => {
    setIsLoading(true);
    try {
      const res = await getEmployeeActivityLogsAction({
        page,
        pageSize: 15,
        actionFilter: filter,
      });

      if (res.success && res.logs) {
        setLogs(res.logs);
        setTotalCount(res.totalCount ?? 0);
        setTotalPages(res.totalPages ?? 1);
        setCurrentPage(page);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleFilterChange = (filter: string) => {
    setActiveFilter(filter);
    fetchLogs(1, filter);
  };

  const handlePageChange = (newPage: number) => {
    if (newPage >= 1 && newPage <= totalPages) {
      fetchLogs(newPage, activeFilter);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <History className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>My Activity History</span>
          </span>
        }
        description="Personal audit trail of your completed tasks, inspection notes, and team assignments"
        actions={
          <Badge tone="info" className="font-mono">
            {totalCount} Total Entries
          </Badge>
        }
      />

      {/* Filter Tabs */}
      <Card className="p-2">
        <Tabs
          mode="filter"
          label="Filter activity by event type"
          value={activeFilter}
          onChange={handleFilterChange}
          items={ACTION_FILTERS}
        />
      </Card>

      {/* Logs Feed */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="p-5 space-y-4" aria-busy="true" aria-label="Refreshing activity logs">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <div className="space-y-2 flex-1">
                  <Skeleton w={180} h={18} className="rounded-full" />
                  <Skeleton w="65%" h={14} />
                </div>
                <Skeleton w={96} h={14} />
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon="Clock"
            title="No activity recorded for this criteria."
            description="Your logged follow-ups and actions will be preserved here."
            className="border-0 shadow-none bg-transparent"
          />
        ) : (
          <div className="divide-y divide-border/60">
            {logs.map((log) => {
              const actionTone =
                log.action.includes("FOLLOW_UP") || log.action.includes("TASK")
                  ? "ok"
                  : log.action.includes("STATUS")
                  ? "warn"
                  : "info";

              return (
                <div
                  key={log.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={actionTone} className="text-[10px]">
                        {log.action}
                      </Badge>

                      {log.actor && (
                        <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-mono">
                          <User className="size-3" />
                          <span>By: {log.actor.name}</span>
                        </span>
                      )}

                      {log.targetTeam && (
                        <span className="text-[11px] text-[#4F6DF5] dark:text-[#60A5FA] flex items-center gap-1 font-medium">
                          <Layers className="size-3" />
                          <span>Team: {log.targetTeam.name}</span>
                        </span>
                      )}
                    </div>

                    {log.details && (
                      <p className="text-xs text-foreground/90 leading-relaxed font-sans">
                        {log.details}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-mono shrink-0 self-end sm:self-center">
                    <Clock className="size-3" />
                    <span>
                      {new Date(log.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-border/80 bg-slate-50/50 dark:bg-white/[0.02] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
            <span>
              Page <strong className="text-foreground">{currentPage}</strong> of{" "}
              <strong className="text-foreground">{totalPages}</strong>
            </span>

            <Pagination
              page={currentPage}
              pages={totalPages}
              onChange={handlePageChange}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
