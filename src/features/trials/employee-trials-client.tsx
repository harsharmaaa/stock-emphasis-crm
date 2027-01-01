"use client";

import { useState, useTransition, useCallback } from "react";
import {
  Search,
  RotateCcw,
  Loader2,
  ScrollText,
  Pencil,
} from "lucide-react";
import { usePermission } from "@/src/features/permissions/permission-context";
import { useViewAsReadOnly } from "@/src/components/layout/view-as-context";
import { EditTrialModal, type EditableTrialItem } from "./edit-trial-modal";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Input,
  Pagination,
  Select,
  EmptyState,
} from "@/src/components/ui";
import {
  getEmployeeTrialHistoryAction,
  type EmployeeTrialHistoryItem,
  type GetEmployeeTrialHistoryInput,
} from "./actions";

interface EmployeeTrialsClientProps {
  initialTrials: EmployeeTrialHistoryItem[];
  initialTotalCount: number;
  initialTotalPages: number;
  leadSources: string[];
  teams: { id: string; name: string }[];
  employees: { id: string; name: string }[];
}

export function EmployeeTrialsClient({
  initialTrials,
  initialTotalCount,
  initialTotalPages,
  leadSources,
  teams,
  employees,
}: EmployeeTrialsClientProps) {
  const [trials, setTrials] = useState<EmployeeTrialHistoryItem[]>(initialTrials);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [editingTrial, setEditingTrial] = useState<EditableTrialItem | null>(null);
  const { can } = usePermission();
  const isImpersonating = useViewAsReadOnly();
  const canEditTrial = can((p) => p.trial.enabled && p.trial.edit);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Filters matching EmployeTrialHistory.png
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("ALL");
  const [selectedLeadSource, setSelectedLeadSource] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedTeamId, setSelectedTeamId] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const [isPending, startTransition] = useTransition();

  const fetchTrials = useCallback(
    (overrideParams: Partial<GetEmployeeTrialHistoryInput> = {}) => {
      startTransition(async () => {
        const params: GetEmployeeTrialHistoryInput = {
          employeeId: overrideParams.employeeId !== undefined ? overrideParams.employeeId : selectedEmployeeId,
          leadSource: overrideParams.leadSource !== undefined ? overrideParams.leadSource : selectedLeadSource,
          fromDate: overrideParams.fromDate !== undefined ? overrideParams.fromDate : fromDate,
          toDate: overrideParams.toDate !== undefined ? overrideParams.toDate : toDate,
          teamId: overrideParams.teamId !== undefined ? overrideParams.teamId : selectedTeamId,
          search: overrideParams.search !== undefined ? overrideParams.search : searchQuery,
          page: overrideParams.page !== undefined ? overrideParams.page : currentPage,
          pageSize: overrideParams.pageSize !== undefined ? overrideParams.pageSize : pageSize,
        };

        const res = await getEmployeeTrialHistoryAction(params);
        if (res.success && res.trials) {
          setTrials(res.trials);
          setTotalCount(res.totalCount ?? 0);
          setTotalPages(res.totalPages ?? 1);
          if (overrideParams.page !== undefined) {
            setCurrentPage(overrideParams.page);
          }
        }
      });
    },
    [
      selectedEmployeeId,
      selectedLeadSource,
      fromDate,
      toDate,
      selectedTeamId,
      searchQuery,
      currentPage,
      pageSize,
    ]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTrials({ page: 1, search: searchQuery });
  };

  const handleResetFilters = () => {
    setSelectedEmployeeId("ALL");
    setSelectedLeadSource("ALL");
    setFromDate("");
    setToDate("");
    setSelectedTeamId("ALL");
    setSearchQuery("");
    fetchTrials({
      employeeId: "ALL",
      leadSource: "ALL",
      fromDate: "",
      toDate: "",
      teamId: "ALL",
      search: "",
      page: 1,
    });
  };

  const renderStatusBadge = (status: EmployeeTrialHistoryItem["displayStatus"]) => {
    switch (status) {
      case "Running":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-500 text-white shadow-2xs">
            Running
          </span>
        );
      case "Approved":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-blue-500 text-white shadow-2xs">
            Approved
          </span>
        );
      case "Expired":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-[#ff7043] text-white shadow-2xs">
            Expire
          </span>
        );
      case "Pending":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-amber-500 text-white shadow-2xs">
            Pending
          </span>
        );
      case "Rejected":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-rose-500 text-white shadow-2xs">
            Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-slate-500 text-white shadow-2xs">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16 animate-in fade-in duration-200">
      {/* Page Title */}
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <ScrollText className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Free Trial History</span>
          </span>
        }
        description="Track your submitted client free trials, product allocations, and approval status."
        actions={
          <Badge tone="info" className="font-mono">
            {totalCount} Total Records
          </Badge>
        }
      />

      {/* 1. FILTER CARD */}
      <Card className="p-5 space-y-4">
        {/* Row 1: All (Employee), Lead Source, From Date, To Date */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Dropdown 1: All / Employee */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Employee
            </label>
            <Select
              value={selectedEmployeeId}
              onChange={(e) => {
                setSelectedEmployeeId(e.target.value);
                fetchTrials({ employeeId: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 rounded-xl text-xs"
            >
              <option value="ALL">All</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Dropdown 2: Lead Source */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Lead Source
            </label>
            <Select
              value={selectedLeadSource}
              onChange={(e) => {
                setSelectedLeadSource(e.target.value);
                fetchTrials({ leadSource: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 rounded-xl text-xs"
            >
              <option value="ALL">Lead Source</option>
              {leadSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </Select>
          </div>

          {/* Input 3: From Date */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                fetchTrials({ fromDate: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-white/[0.1] text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>

          {/* Input 4: To Date */}
          <div>
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                fetchTrials({ toDate: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-white/[0.1] text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
            />
          </div>
        </div>

        {/* Row 2: Team Dropdown & Reset Action */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-white/[0.04]">
          <div className="w-full sm:w-64">
            <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
              Team
            </label>
            <Select
              value={selectedTeamId}
              onChange={(e) => {
                setSelectedTeamId(e.target.value);
                fetchTrials({ teamId: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 rounded-xl text-xs"
            >
              <option value="ALL">Team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            <Button
              type="button"
              variant="sec"
              size="sm"
              onClick={handleResetFilters}
            >
              <RotateCcw className="size-3.5" />
              <span>Reset Filters</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* 2. DATA TABLE CARD */}
      <Card className="overflow-hidden">
        {/* Card Header & Search Bar */}
        <div className="p-4 sm:p-5 border-b border-border/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-foreground">
              Free Trial
            </h2>
            {isPending && <Loader2 className="size-4 animate-spin text-[#4F6DF5]" />}
          </div>

          {/* Search + Page Size */}
          <div className="flex items-center gap-3">
            <form onSubmit={handleSearchSubmit} className="relative w-full sm:w-64">
              <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for records..."
                className="pl-8 py-1.5 text-xs"
              />
            </form>

            <div className="flex items-center gap-1.5 shrink-0">
              <Select
                value={pageSize}
                onChange={(e) => {
                  const size = Number(e.target.value);
                  setPageSize(size);
                  fetchTrials({ pageSize: size, page: 1 });
                }}
                className="w-auto min-w-[72px] px-2.5 py-1.5 rounded-xl text-xs"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </Select>
            </div>
          </div>
        </div>

        {/* Table Content */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50/70 dark:bg-slate-900/40 text-[11px] font-bold text-slate-600 dark:text-slate-400 border-b border-slate-200/80 dark:border-white/[0.06] whitespace-nowrap">
              <tr>
                <th scope="col" className="py-3 px-4">
                  S.No.
                </th>
                <th scope="col" className="py-3 px-4">
                  Create Date
                </th>
                <th scope="col" className="py-3 px-4">
                  Created By
                </th>
                <th scope="col" className="py-3 px-4">
                  Client Name
                </th>
                <th scope="col" className="py-3 px-4">
                  Mobile
                </th>
                <th scope="col" className="py-3 px-4">
                  Product
                </th>
                <th scope="col" className="py-3 px-4">
                  From
                </th>
                <th scope="col" className="py-3 px-4">
                  To
                </th>
                <th scope="col" className="py-3 px-4">
                  Source
                </th>
                <th scope="col" className="py-3 px-4 text-center">
                  Status
                </th>
                {canEditTrial && (
                  <th scope="col" className="py-3 px-4 text-center">
                    Action
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
              {trials.length > 0 ? (
                trials.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.sNo}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.createDate}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {t.createdByName}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {t.clientName}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.mobile}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200">
                      <div className="whitespace-nowrap">{t.productName}</div>
                      {t.remarks && (
                        <div
                          className="text-[10px] text-amber-600 dark:text-amber-400 font-normal italic mt-0.5 max-w-[180px] truncate"
                          title={t.remarks}
                        >
                          Note: {t.remarks}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.startDate}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.endDate}
                    </td>
                    <td className="py-3 px-4 text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {t.leadSource}
                    </td>
                    <td className="py-3 px-4 text-center whitespace-nowrap">
                      {renderStatusBadge(t.displayStatus)}
                    </td>
                    {canEditTrial && (
                      <td className="py-3 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isImpersonating}
                          onClick={() =>
                            setEditingTrial({
                              id: t.id,
                              clientName: t.clientName,
                              productName: t.productName,
                              startDate: t.startDate,
                              endDate: t.endDate,
                              remarks: t.remarks,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/25 hover:bg-[#4F6DF5] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          title={isImpersonating ? "Read-only View As mode" : "Edit / Extend trial"}
                        >
                          <Pencil className="size-3" />
                          <span>Edit</span>
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={canEditTrial ? 11 : 10} className="py-8">
                    <EmptyState
                      icon="Inbox"
                      title="No free trial records found"
                      description="No free trial records found matching the applied criteria."
                      className="border-0 shadow-none bg-transparent"
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-border/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div>
            Page <span className="font-bold text-foreground">{currentPage}</span> of{" "}
            <span className="font-bold text-foreground">{totalPages}</span> ({totalCount} total)
          </div>

          <Pagination
            page={currentPage}
            pages={totalPages}
            onChange={(pg) => fetchTrials({ page: pg })}
          />
        </div>
      </Card>

      {canEditTrial && (
        <EditTrialModal
          trial={editingTrial}
          onClose={() => setEditingTrial(null)}
          onUpdated={() => fetchTrials({ page: currentPage })}
        />
      )}
    </div>
  );
}
