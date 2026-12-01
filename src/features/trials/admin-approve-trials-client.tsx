"use client";

import { useState, useTransition } from "react";
import {
  Check,
  X,
  Search,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Tabs,
  Input,
  EmptyState,
  useToast,
} from "@/src/components/ui";
import {
  adminBulkProcessFreeTrialsAction,
  getAdminApprovalTrialsAction,
  type AdminApprovalTrialItem,
} from "./actions";

interface AdminApproveTrialsClientProps {
  initialTrials: AdminApprovalTrialItem[];
  initialPendingCount: number;
}

export function AdminApproveTrialsClient({
  initialTrials,
  initialPendingCount,
}: AdminApproveTrialsClientProps) {
  const toast = useToast();
  const [trials, setTrials] = useState<AdminApprovalTrialItem[]>(initialTrials);
  const [pendingCount, setPendingCount] = useState(initialPendingCount);

  // Selection state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Per-row comments map: trialId -> string
  const [comments, setComments] = useState<Record<string, string>>({});

  // Filters
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const [searchQuery, setSearchQuery] = useState("");

  const [isPending, startTransition] = useTransition();
  const [processingAction, setProcessingAction] = useState<"APPROVE" | "DENY" | null>(null);

  const fetchTrials = (statusOverride?: string, searchOverride?: string) => {
    startTransition(async () => {
      const targetStatus = statusOverride !== undefined ? statusOverride : statusFilter;
      const targetSearch = searchOverride !== undefined ? searchOverride : searchQuery;

      const res = await getAdminApprovalTrialsAction({
        status: targetStatus,
        search: targetSearch,
      });

      if (res.success && res.trials) {
        setTrials(res.trials);
        if (res.pendingCount !== undefined) {
          setPendingCount(res.pendingCount);
        }
        setSelectedIds([]);
      }
    });
  };

  const handleToggleSelectAll = () => {
    if (selectedIds.length === trials.length && trials.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(trials.map((t) => t.id));
    }
  };

  const handleToggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCommentChange = (id: string, text: string) => {
    setComments((prev) => ({ ...prev, [id]: text }));
  };

  const handleBulkProcess = async (action: "APPROVE" | "DENY", targetIds?: string[]) => {
    const idsToProcess = targetIds || selectedIds;

    if (idsToProcess.length === 0) {
      toast.error("Selection Required", `Please select at least one trial to ${action.toLowerCase()}.`);
      return;
    }

    setProcessingAction(action);

    try {
      const res = await adminBulkProcessFreeTrialsAction({
        trialIds: idsToProcess,
        action,
        remarksByTrialId: comments,
      });

      if (res.success) {
        toast.success(
          action === "APPROVE" ? "Trials Approved" : "Trials Denied",
          `Successfully ${action === "APPROVE" ? "approved" : "denied"} ${res.count || idsToProcess.length} trial subscription(s).`
        );
        fetchTrials();
      } else {
        toast.error("Process Failed", res.error || "Failed to process selected trials.");
      }
    } catch (err) {
      toast.error("Network Error", err instanceof Error ? err.message : "Error processing trials.");
    } finally {
      setProcessingAction(null);
    }
  };

  const renderStatusBadge = (status: string) => {
    const s = (status || "").toUpperCase();
    if (s === "APPROVED") {
      return <Badge tone="ok" dot>Approved</Badge>;
    }
    if (s === "REJECTED") {
      return <Badge tone="err" dot>Denied</Badge>;
    }
    return <Badge tone="warn" dot>Pending</Badge>;
  };

  const isAllSelected = trials.length > 0 && selectedIds.length === trials.length;

  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-16 animate-in fade-in duration-200">
      {/* Page Header */}
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <ShieldCheck className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Approve Free Trial</span>
            {pendingCount > 0 && (
              <Badge tone="warn" dot>
                {pendingCount} Pending
              </Badge>
            )}
          </span>
        }
        description="Review, approve, or deny employee-submitted free trial service requests."
        actions={
          <Tabs
            mode="filter"
            label="Filter trial requests by status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              fetchTrials(val);
            }}
            items={[
              { id: "PENDING", label: "Pending" },
              { id: "APPROVED", label: "Approved" },
              { id: "REJECTED", label: "Denied" },
              { id: "ALL", label: "All" },
            ]}
          />
        }
      />

      {/* 1. TOP BULK ACTIONS & SEARCH BAR */}
      <Card className="p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left: Bulk Approve & Deny Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={selectedIds.length === 0 || !!processingAction || isPending}
            loading={processingAction === "APPROVE"}
            onClick={() => handleBulkProcess("APPROVE")}
            className="!bg-emerald-600 hover:!bg-emerald-500 !shadow-emerald-600/20"
          >
            <Check className="size-3.5 stroke-[3]" />
            <span>Approve {selectedIds.length > 0 ? `(${selectedIds.length})` : ""}</span>
          </Button>

          <Button
            type="button"
            variant="danger"
            size="sm"
            disabled={selectedIds.length === 0 || !!processingAction || isPending}
            loading={processingAction === "DENY"}
            onClick={() => handleBulkProcess("DENY")}
          >
            <X className="size-3.5 stroke-[3]" />
            <span>Deny {selectedIds.length > 0 ? `(${selectedIds.length})` : ""}</span>
          </Button>

          {selectedIds.length > 0 && (
            <span className="text-xs text-muted-foreground font-medium">
              {selectedIds.length} selected
            </span>
          )}
        </div>

        {/* Right: Search & Refresh */}
        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="size-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchTrials(statusFilter, searchQuery)}
              placeholder="Search by client, product, owner..."
              className="pl-8 py-1.5 text-xs"
            />
          </div>

          <Button
            type="button"
            variant="sec"
            size="sm"
            iconOnly
            onClick={() => fetchTrials()}
            disabled={isPending}
            title="Refresh records"
            aria-label="Refresh records"
          >
            <RotateCcw className={`size-3.5 ${isPending ? "animate-spin text-[#4F6DF5]" : ""}`} />
          </Button>
        </div>
      </Card>

      {/* 2. DATA TABLE */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-foreground">
            <thead className="bg-slate-50/70 dark:bg-white/[0.03] text-[11px] font-bold text-muted-foreground border-b border-border/80 whitespace-nowrap uppercase tracking-wider">
              <tr>
                <th scope="col" className="py-3 px-3.5 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={isAllSelected}
                    onChange={handleToggleSelectAll}
                    className="size-4 rounded border-slate-300 text-[#4F6DF5] focus:ring-[#4F6DF5]/30 cursor-pointer"
                    aria-label="Select all"
                  />
                </th>
                <th scope="col" className="py-3 px-3.5">
                  Owner
                </th>
                <th scope="col" className="py-3 px-3.5">
                  Client
                </th>
                <th scope="col" className="py-3 px-3.5">
                  Mobile
                </th>
                <th scope="col" className="py-3 px-3.5">
                  Product
                </th>
                <th scope="col" className="py-3 px-3.5 whitespace-nowrap">
                  From Date
                </th>
                <th scope="col" className="py-3 px-3.5 whitespace-nowrap">
                  To Date
                </th>
                <th scope="col" className="py-3 px-3.5 min-w-[200px]">
                  Comment
                </th>
                <th scope="col" className="py-3 px-3.5 text-center">
                  Status
                </th>
                <th scope="col" className="py-3 px-3.5 text-center">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.04]">
              {trials.length > 0 ? (
                trials.map((trial) => {
                  const isChecked = selectedIds.includes(trial.id);
                  const currentComment = comments[trial.id] ?? trial.remarks ?? "";

                  return (
                    <tr
                      key={trial.id}
                      className={`hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors ${
                        isChecked ? "bg-cyan-500/[0.04] dark:bg-cyan-500/[0.08]" : ""
                      }`}
                    >
                      {/* Checkbox */}
                      <td className="py-3 px-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleRow(trial.id)}
                          className="size-4 rounded border-slate-300 text-[#4F6DF5] focus:ring-[#4F6DF5]/30 cursor-pointer"
                          aria-label={`Select trial for ${trial.clientName}`}
                        />
                      </td>

                      {/* Owner */}
                      <td className="py-3 px-3.5 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {trial.ownerName}
                      </td>

                      {/* Client */}
                      <td className="py-3 px-3.5 font-bold text-slate-900 dark:text-white whitespace-nowrap">
                        {trial.clientName}
                      </td>

                      {/* Mobile */}
                      <td className="py-3 px-3.5 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {trial.mobile}
                      </td>

                      {/* Product */}
                      <td className="py-3 px-3.5 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {trial.productName}
                      </td>

                      {/* From Date */}
                      <td className="py-3 px-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {trial.startDate}
                      </td>

                      {/* To Date */}
                      <td className="py-3 px-3.5 font-mono text-[11px] text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {trial.endDate}
                      </td>

                      {/* Comment Input */}
                      <td className="py-2.5 px-3.5">
                        <input
                          type="text"
                          value={currentComment}
                          onChange={(e) => handleCommentChange(trial.id, e.target.value)}
                          placeholder="Admin review notes..."
                          className="w-full px-2.5 py-1 text-xs rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.08] text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#4F6DF5]"
                        />
                      </td>

                      {/* Status Badge */}
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        {renderStatusBadge(trial.status)}
                      </td>

                      {/* Action buttons (Row Quick Approve / Deny) */}
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleBulkProcess("APPROVE", [trial.id])}
                            title="Approve Free Trial"
                            className="size-7 rounded-lg flex items-center justify-center bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500 hover:text-white transition-colors cursor-pointer"
                          >
                            <Check className="size-3.5 stroke-[2.5]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleBulkProcess("DENY", [trial.id])}
                            title="Deny Free Trial"
                            className="size-7 rounded-lg flex items-center justify-center bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-500 hover:text-white transition-colors cursor-pointer"
                          >
                            <X className="size-3.5 stroke-[2.5]" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={10} className="py-8">
                    <EmptyState
                      icon="CircleCheck"
                      title={`No ${statusFilter.toLowerCase()} trial requests`}
                      description={
                        statusFilter === "PENDING"
                          ? "All employee free trial requests have been processed."
                          : "No trial requests match the selected filter criteria."
                      }
                      className="border-0 shadow-none bg-transparent"
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
