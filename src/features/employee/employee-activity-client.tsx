"use client";

import { useState } from "react";
import type { EmployeeActivityLog } from "./actions";
import { getEmployeeActivityLogsAction } from "./actions";
import {
  History,
  Layers,
  Clock,
  Activity,
  User,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Badge,
  Tabs,
  EmptyState,
  Pagination,
} from "@/src/components/ui";

interface EmployeeActivityClientProps {
  initialLogs: EmployeeActivityLog[];
  initialTotalCount: number;
  initialTotalPages: number;
}

const ACTION_FILTERS = [
  { label: "All My Activity", value: "ALL" },
  { label: "Follow-ups", value: "INVENTORY_FOLLOW_UP" },
  { label: "Task Completed", value: "TASK_COMPLETED" },
  { label: "Team Assignments", value: "TEAM_MEMBER_ASSIGNED" },
  { label: "Status Toggled", value: "STATUS_TOGGLED" },
];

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
        title={
          <span className="flex items-center gap-2.5">
            <History className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>My Activity History</span>
          </span>
        }
        description="Personal audit trail of your completed tasks, inspection notes, and team assignments"
        className="pt-1"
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
          label="Filter activity history"
          value={activeFilter}
          onChange={handleFilterChange}
          items={ACTION_FILTERS.map((f) => ({ id: f.value, label: f.label }))}
        />
      </Card>

      {/* Logs Feed */}
      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-slate-500 dark:text-slate-400 text-xs flex items-center justify-center gap-2">
            <Activity className="size-4 animate-spin text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Refreshing activity logs...</span>
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon="Clock"
            title="No activity recorded for this criteria."
            description="Your logged follow-ups and actions will be preserved here."
            className="border-0 shadow-none bg-transparent"
          />
        ) : (
          <div className="divide-y divide-[var(--line)]">
            {logs.map((log) => {
              const badgeTone = log.action.includes("FOLLOW_UP")
                ? "ok"
                : log.action.includes("TASK")
                ? "info"
                : log.action.includes("TEAM")
                ? "info"
                : "warn";

              return (
                <div
                  key={log.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#4F6DF5]/[0.04] dark:hover:bg-white/[0.04] transition-colors"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={badgeTone} className="text-[10px] font-bold">
                        {log.action}
                      </Badge>

                      {log.actor && (
                        <span className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-1 font-mono">
                          <User className="size-3 text-slate-400 dark:text-slate-500" />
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
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-sans">
                        {log.details}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-mono shrink-0 self-end sm:self-center">
                    <Clock className="size-3 text-slate-400 dark:text-slate-500" />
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
          <div className="p-4 border-t border-[var(--line)] bg-white/40 dark:bg-slate-900/25 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
            <span>
              Page <strong className="text-slate-900 dark:text-white">{currentPage}</strong> of{" "}
              <strong className="text-slate-900 dark:text-white">{totalPages}</strong>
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
