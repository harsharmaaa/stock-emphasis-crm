"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  extractPaymentComments,
  type PaymentHistoryItem,
  type GetPaymentHistoryFilterOptions,
} from "./types";
import { getPaymentHistoryAction } from "./payment-history-actions";
import { EditPaymentModal } from "./edit-payment-modal";
import { ViewPaymentDetailsModal } from "./view-payment-modal";
import { useViewAsReadOnly } from "@/src/components/layout/view-as-context";
import { usePermission } from "@/src/features/permissions/permission-context";
import {
  Search,
  RotateCcw,
  CreditCard,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Pencil,
  Eye,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Badge,
  Pagination,
  Select,
} from "@/src/components/ui";

interface PaymentHistoryClientProps {
  initialPayments: PaymentHistoryItem[];
  initialFilters: GetPaymentHistoryFilterOptions;
  initialTotalCount: number;
  initialTotalPages: number;
  initialPage: number;
  initialPageSize: number;
  initialTotalAmount: number;
  initialUniqueClientCount: number;
  canEditPayment?: boolean;
  canViewComments?: boolean;
  basePath?: string;
  initialParams: {
    fromDate?: string;
    toDate?: string;
    status?: string;
    leadAddedById?: string;
    paymentAddedById?: string;
    leadOwnerId?: string;
    teamId?: string;
    paymentModeId?: string;
    leadSource?: string;
    invoiceId?: string;
    paymentType?: string;
    search?: string;
    sortBy?: "paymentDate" | "amount" | "status" | "clientName" | "serialNo" | "invoiceNumber" | "createdAt";
    sortOrder?: "asc" | "desc";
  };
}

type SortColumn =
  | "paymentDate"
  | "amount"
  | "status"
  | "clientName"
  | "serialNo"
  | "invoiceNumber"
  | "createdAt";

export function PaymentHistoryClient({
  initialPayments,
  initialFilters,
  initialTotalCount,
  initialTotalPages,
  initialPage,
  initialPageSize,
  initialTotalAmount,
  initialUniqueClientCount,
  canEditPayment = false,
  canViewComments = false,
  basePath = "/employee/payments",
  initialParams,
}: PaymentHistoryClientProps) {
  const router = useRouter();
  const { permissionContext } = usePermission();
  const canViewKyc =
    !permissionContext ||
    permissionContext.bypassAll ||
    Boolean(
      permissionContext.effective.compliance.enabled ||
        permissionContext.effective.payment.approve ||
        permissionContext.effective.invoice.approve
    );
  const [viewingPayment, setViewingPayment] = useState<PaymentHistoryItem | null>(null);

  const [payments, setPayments] = useState<PaymentHistoryItem[]>(initialPayments);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount);
  const [totalPages, setTotalPages] = useState<number>(initialTotalPages);
  const [currentPage, setCurrentPage] = useState<number>(initialPage);
  const [pageSize, setPageSize] = useState<number>(initialPageSize);
  const [totalAmount, setTotalAmount] = useState<number>(initialTotalAmount);
  const [uniqueClientCount, setUniqueClientCount] = useState<number>(initialUniqueClientCount);
  const [prevInitialPayments, setPrevInitialPayments] = useState<PaymentHistoryItem[]>(initialPayments);

  if (initialPayments !== prevInitialPayments) {
    setPrevInitialPayments(initialPayments);
    setPayments(initialPayments);
    setTotalCount(initialTotalCount);
    setTotalPages(initialTotalPages);
    setTotalAmount(initialTotalAmount);
    setUniqueClientCount(initialUniqueClientCount);
  }

  // Filters
  const [fromDate, setFromDate] = useState<string>(initialParams.fromDate || "");
  const [toDate, setToDate] = useState<string>(initialParams.toDate || "");
  const [status, setStatus] = useState<string>(initialParams.status || "");
  const [leadAddedById, setLeadAddedById] = useState<string>(initialParams.leadAddedById || "");
  const [paymentAddedById, setPaymentAddedById] = useState<string>(initialParams.paymentAddedById || "");
  const [leadOwnerId, setLeadOwnerId] = useState<string>(initialParams.leadOwnerId || "");
  const [teamId, setTeamId] = useState<string>(initialParams.teamId || "");
  const [paymentModeId, setPaymentModeId] = useState<string>(initialParams.paymentModeId || "");
  const [leadSource, setLeadSource] = useState<string>(initialParams.leadSource || "");
  const [invoiceId, setInvoiceId] = useState<string>(initialParams.invoiceId || "");
  const [paymentType, setPaymentType] = useState<string>(initialParams.paymentType || "");
  const [search, setSearch] = useState<string>(initialParams.search || "");

  // Sorting
  const [sortBy, setSortBy] = useState<SortColumn>(initialParams.sortBy || "paymentDate");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">(initialParams.sortOrder || "desc");

  const [isPending, startTransition] = useTransition();
  const isImpersonating = useViewAsReadOnly();
  const [editingPayment, setEditingPayment] = useState<PaymentHistoryItem | null>(null);

  const hasActiveFilters = Boolean(
    fromDate ||
      toDate ||
      status ||
      leadAddedById ||
      paymentAddedById ||
      leadOwnerId ||
      teamId ||
      paymentModeId ||
      leadSource ||
      invoiceId ||
      paymentType ||
      search
  );

  const executeFetch = (overrides: {
    fromDate?: string;
    toDate?: string;
    status?: string;
    leadAddedById?: string;
    paymentAddedById?: string;
    leadOwnerId?: string;
    teamId?: string;
    paymentModeId?: string;
    leadSource?: string;
    invoiceId?: string;
    paymentType?: string;
    search?: string;
    sortBy?: SortColumn;
    sortOrder?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  }) => {
    const targetFrom = overrides.fromDate !== undefined ? overrides.fromDate : fromDate;
    const targetTo = overrides.toDate !== undefined ? overrides.toDate : toDate;
    const targetStatus = overrides.status !== undefined ? overrides.status : status;
    const targetLeadAdded = overrides.leadAddedById !== undefined ? overrides.leadAddedById : leadAddedById;
    const targetPaymentAdded = overrides.paymentAddedById !== undefined ? overrides.paymentAddedById : paymentAddedById;
    const targetLeadOwner = overrides.leadOwnerId !== undefined ? overrides.leadOwnerId : leadOwnerId;
    const targetTeam = overrides.teamId !== undefined ? overrides.teamId : teamId;
    const targetMode = overrides.paymentModeId !== undefined ? overrides.paymentModeId : paymentModeId;
    const targetSource = overrides.leadSource !== undefined ? overrides.leadSource : leadSource;
    const targetInvoice = overrides.invoiceId !== undefined ? overrides.invoiceId : invoiceId;
    const targetType = overrides.paymentType !== undefined ? overrides.paymentType : paymentType;
    const targetSearch = overrides.search !== undefined ? overrides.search : search;
    const targetSortBy = overrides.sortBy !== undefined ? overrides.sortBy : sortBy;
    const targetSortOrder = overrides.sortOrder !== undefined ? overrides.sortOrder : sortOrder;
    const targetPage = overrides.page !== undefined ? overrides.page : currentPage;
    const targetPageSize = overrides.pageSize !== undefined ? overrides.pageSize : pageSize;

    // Sync URL search params
    const params = new URLSearchParams();
    if (targetFrom) params.set("fromDate", targetFrom);
    if (targetTo) params.set("toDate", targetTo);
    if (targetStatus) params.set("status", targetStatus);
    if (targetLeadAdded) params.set("leadAddedById", targetLeadAdded);
    if (targetPaymentAdded) params.set("paymentAddedById", targetPaymentAdded);
    if (targetLeadOwner) params.set("leadOwnerId", targetLeadOwner);
    if (targetTeam) params.set("teamId", targetTeam);
    if (targetMode) params.set("paymentModeId", targetMode);
    if (targetSource) params.set("leadSource", targetSource);
    if (targetInvoice) params.set("invoiceId", targetInvoice);
    if (targetType) params.set("paymentType", targetType);
    if (targetSearch) params.set("search", targetSearch);
    if (targetSortBy) params.set("sortBy", targetSortBy);
    if (targetSortOrder) params.set("sortOrder", targetSortOrder);
    if (targetPage > 1) params.set("page", String(targetPage));
    if (targetPageSize !== 10) params.set("pageSize", String(targetPageSize));

    router.replace(`${basePath}?${params.toString()}`, { scroll: false });

    startTransition(async () => {
      const res = await getPaymentHistoryAction({
        fromDate: targetFrom || undefined,
        toDate: targetTo || undefined,
        status: targetStatus || undefined,
        leadAddedById: targetLeadAdded || undefined,
        paymentAddedById: targetPaymentAdded || undefined,
        leadOwnerId: targetLeadOwner || undefined,
        teamId: targetTeam || undefined,
        paymentModeId: targetMode || undefined,
        leadSource: targetSource || undefined,
        invoiceId: targetInvoice || undefined,
        paymentType: targetType || undefined,
        search: targetSearch || undefined,
        sortBy: targetSortBy,
        sortOrder: targetSortOrder,
        page: targetPage,
        pageSize: targetPageSize,
      });

      if (res.success && res.payments) {
        setPayments(res.payments);
        setTotalCount(res.totalCount ?? 0);
        setTotalPages(res.totalPages ?? 1);
        setCurrentPage(res.currentPage ?? targetPage);
        setPageSize(res.pageSize ?? targetPageSize);
        setTotalAmount(res.totalAmount ?? 0);
        setUniqueClientCount(res.uniqueClientCount ?? 0);
      }
    });
  };

  const handleClearFilters = () => {
    setFromDate("");
    setToDate("");
    setStatus("");
    setLeadAddedById("");
    setPaymentAddedById("");
    setLeadOwnerId("");
    setTeamId("");
    setPaymentModeId("");
    setLeadSource("");
    setInvoiceId("");
    setPaymentType("");
    setSearch("");
    setCurrentPage(1);

    executeFetch({
      fromDate: "",
      toDate: "",
      status: "",
      leadAddedById: "",
      paymentAddedById: "",
      leadOwnerId: "",
      teamId: "",
      paymentModeId: "",
      leadSource: "",
      invoiceId: "",
      paymentType: "",
      search: "",
      page: 1,
    });
  };

  const handleSort = (col: SortColumn) => {
    let nextOrder: "asc" | "desc" = "desc";
    if (sortBy === col) {
      nextOrder = sortOrder === "asc" ? "desc" : "asc";
    }
    setSortBy(col);
    setSortOrder(nextOrder);
    executeFetch({ sortBy: col, sortOrder: nextOrder, page: 1 });
  };

  const renderSortIndicator = (col: SortColumn) => {
    if (sortBy !== col) {
      return <ArrowUpDown className="w-3 h-3 ml-1 opacity-30 group-hover:opacity-100 transition-opacity" />;
    }
    return sortOrder === "asc" ? (
      <ArrowUp className="w-3 h-3 ml-1 text-emerald-600 dark:text-emerald-400" />
    ) : (
      <ArrowDown className="w-3 h-3 ml-1 text-emerald-600 dark:text-emerald-400" />
    );
  };

  const renderStatusBadge = (st: string) => {
    const s = st.toLowerCase();
    if (s.includes("approved")) {
      return <Badge tone="ok" dot>Approved</Badge>;
    }
    if (s.includes("rejected")) {
      return <Badge tone="err" dot>Rejected</Badge>;
    }
    return <Badge tone="warn" dot>Pending</Badge>;
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16 animate-in fade-in duration-200">
      {/* Top Header */}
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <CreditCard className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Payment History</span>
          </span>
        }
        description="Browse verified client collection transactions, payment methods, invoice references, and financial receipts."
        actions={
          <div className="grid grid-cols-3 gap-2 sm:gap-3 self-stretch sm:self-auto">
            <Card className="px-3 py-2 text-center">
              <span className="block text-[10px] font-semibold uppercase text-muted-foreground">Records</span>
              <span className="text-sm font-bold text-foreground font-mono">{totalCount}</span>
            </Card>
            <Card className="px-3 py-2 text-center border-emerald-500/25">
              <span className="block text-[10px] font-semibold uppercase text-emerald-600 dark:text-emerald-400">Total Collected</span>
              <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                ₹{totalAmount.toLocaleString("en-IN")}
              </span>
            </Card>
            <Card className="px-3 py-2 text-center">
              <span className="block text-[10px] font-semibold uppercase text-muted-foreground">Clients</span>
              <span className="text-sm font-bold text-foreground font-mono">{uniqueClientCount}</span>
            </Card>
          </div>
        }
      />

      {/* 2-Row Filter Bar */}
      <Card className="p-4 space-y-3">
        {/* Row 1 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Payment Date */}
          <div className="relative">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                executeFetch({ fromDate: e.target.value, page: 1 });
              }}
              title="Payment Date"
              className="inp px-3 py-1.5 text-xs rounded-xl font-medium"
            />
          </div>

          {/* Payment Status */}
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              executeFetch({ status: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Payment Status ---</option>
            {initialFilters.statuses.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>

          {/* Lead Added By */}
          <Select
            value={leadAddedById}
            onChange={(e) => {
              setLeadAddedById(e.target.value);
              executeFetch({ leadAddedById: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Lead Added By ---</option>
            {initialFilters.users.map((u) => (
              <option key={`leadAdded-${u.id}`} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>

          {/* Payment Added By */}
          <Select
            value={paymentAddedById}
            onChange={(e) => {
              setPaymentAddedById(e.target.value);
              executeFetch({ paymentAddedById: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Payment Added By ---</option>
            {initialFilters.users.map((u) => (
              <option key={`payAdded-${u.id}`} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>

          {/* Lead Owner */}
          <Select
            value={leadOwnerId}
            onChange={(e) => {
              setLeadOwnerId(e.target.value);
              executeFetch({ leadOwnerId: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Lead Owner ---</option>
            {initialFilters.users.map((u) => (
              <option key={`owner-${u.id}`} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>

          {/* Team */}
          <Select
            value={teamId}
            onChange={(e) => {
              setTeamId(e.target.value);
              executeFetch({ teamId: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Team ---</option>
            {initialFilters.teams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>

        {/* Row 2 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 items-center">
          {/* Lead Added Date */}
          <div className="relative">
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                executeFetch({ toDate: e.target.value, page: 1 });
              }}
              title="To Payment Date"
              className="inp px-3 py-1.5 text-xs rounded-xl font-medium"
            />
          </div>

          {/* Payment Mode */}
          <Select
            value={paymentModeId}
            onChange={(e) => {
              setPaymentModeId(e.target.value);
              executeFetch({ paymentModeId: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Payment Mode ---</option>
            {initialFilters.paymentModes.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </Select>

          {/* Lead Source */}
          <Select
            value={leadSource}
            onChange={(e) => {
              setLeadSource(e.target.value);
              executeFetch({ leadSource: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Lead Source ---</option>
            {initialFilters.leadSources.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>

          {/* Invoice ID */}
          <input
            type="text"
            placeholder="Invoice Id"
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") executeFetch({ invoiceId, page: 1 });
            }}
            className="inp px-3 py-1.5 text-xs rounded-xl font-mono"
          />

          {/* Payment Type */}
          <Select
            value={paymentType}
            onChange={(e) => {
              setPaymentType(e.target.value);
              executeFetch({ paymentType: e.target.value, page: 1 });
            }}
            className="w-full px-2.5 py-1.5 text-xs rounded-xl font-medium"
          >
            <option value="">--- Payment Type ---</option>
            {initialFilters.paymentTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>

          {/* Reset Filters Button */}
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={handleClearFilters}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-xl hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="size-3" />
              <span>Reset Filters</span>
            </button>
          ) : (
            <div className="text-[11px] text-slate-400 text-center">Active filters: None</div>
          )}
        </div>
      </Card>

      {/* Main Table Card */}
      <Card className="overflow-hidden">
        {/* Table Top Toolbar */}
        <div className="p-4 border-b border-slate-200/80 dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 size-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search for records..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  executeFetch({ search, page: 1 });
                }
              }}
              className="inp pl-9 pr-4 py-2 text-xs rounded-xl"
            />
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-xs text-slate-500 dark:text-slate-400">=</span>
            <Select
              value={pageSize}
              onChange={(e) => {
                const next = Number(e.target.value);
                setPageSize(next);
                executeFetch({ pageSize: next, page: 1 });
              }}
              className="w-auto min-w-[72px] px-2.5 py-1.5 text-xs rounded-xl font-medium"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </Select>
          </div>
        </div>
      </Card>

      {/* Main Table Card */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.03] text-slate-600 dark:text-slate-400 font-semibold select-none">
                <th
                  onClick={() => handleSort("serialNo")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group"
                >
                  <div className="flex items-center">
                    <span>S.No.</span>
                    {renderSortIndicator("serialNo")}
                  </div>
                </th>
                <th className="py-3 px-3 min-w-[110px]">Lead Added</th>
                <th className="py-3 px-3 min-w-[110px]">Payment Added</th>
                <th className="py-3 px-3 min-w-[110px]">Lead Owner</th>
                <th
                  onClick={() => handleSort("clientName")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group min-w-[150px]"
                >
                  <div className="flex items-center">
                    <span>Client</span>
                    {renderSortIndicator("clientName")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("amount")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group min-w-[90px]"
                >
                  <div className="flex items-center">
                    <span>Payment</span>
                    {renderSortIndicator("amount")}
                  </div>
                </th>
                <th className="py-3 px-3 min-w-[120px]">Mode</th>
                <th className="py-3 px-3 min-w-[90px]">Txn Id</th>
                <th
                  onClick={() => handleSort("status")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group min-w-[90px]"
                >
                  <div className="flex items-center">
                    <span>Status</span>
                    {renderSortIndicator("status")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("invoiceNumber")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group min-w-[90px]"
                >
                  <div className="flex items-center">
                    <span>Invoice</span>
                    {renderSortIndicator("invoiceNumber")}
                  </div>
                </th>
                <th className="py-3 px-3 min-w-[160px]">Description</th>
                {canViewComments && (
                  <th className="py-3 px-3 min-w-[160px]">Comment</th>
                )}
                <th
                  onClick={() => handleSort("paymentDate")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group min-w-[100px]"
                >
                  <div className="flex items-center">
                    <span>Payment Date</span>
                    {renderSortIndicator("paymentDate")}
                  </div>
                </th>
                <th className="py-3 px-3 min-w-[100px]">Source</th>
                {(canEditPayment || canViewKyc) && (
                  <th className="py-3 px-3 text-center min-w-[80px]">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
              {isPending ? (
                <tr>
                  <td colSpan={13 + (canViewComments ? 1 : 0) + (canEditPayment || canViewKyc ? 1 : 0)} className="py-16 text-center text-slate-400">
                    Loading records...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={13 + (canViewComments ? 1 : 0) + (canEditPayment || canViewKyc ? 1 : 0)} className="py-16 text-center text-slate-400">
                    No payment history records found matching your filters.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors text-slate-700 dark:text-slate-300"
                  >
                    {/* S.No. (e.g. 1--[457417]) */}
                    <td className="py-3 px-3 font-mono font-medium text-[11px] text-slate-900 dark:text-white whitespace-nowrap">
                      {p.serialNo}
                    </td>

                    {/* Lead Added */}
                    <td className="py-3 px-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {p.leadAddedByName}
                    </td>

                    {/* Payment Added */}
                    <td className="py-3 px-3 whitespace-nowrap text-slate-900 dark:text-white font-medium">
                      {p.paymentAddedByName}
                    </td>

                    {/* Lead Owner */}
                    <td className="py-3 px-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {p.leadOwnerName}
                    </td>

                    {/* Client */}
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {p.clientName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {p.clientMobile}
                      </div>
                    </td>

                    {/* Payment */}
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </td>

                    {/* Mode */}
                    <td className="py-3 px-3 uppercase text-[11px] font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {p.modeName}
                    </td>

                    {/* Txn Id */}
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {p.transactionId}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {renderStatusBadge(p.status)}
                    </td>

                    {/* Invoice */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {p.invoiceNumber && p.invoiceNumber !== "—" ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border border-cyan-500/30">
                          {p.invoiceNumber}
                        </span>
                      ) : (
                        <span className="text-slate-400 font-mono text-[11px]">—</span>
                      )}
                    </td>

                    {/* Description */}
                    <td
                      className="py-3 px-3 max-w-[200px] truncate text-[11px] text-slate-600 dark:text-slate-400"
                      title={p.description}
                    >
                      {extractPaymentComments(p.description).cleanDescription || "—"}
                    </td>

                    {/* Approval / Denial Comment */}
                    {canViewComments && (
                      <td className="py-3 px-3 max-w-[220px] text-[11px]">
                        {p.approvalComment ? (
                          <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-medium break-words">
                            {p.approvalComment}
                          </span>
                        ) : p.denialReason ? (
                          <span className="inline-block px-2 py-0.5 rounded-md bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20 font-medium break-words">
                            {p.denialReason}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>
                    )}

                    {/* Payment Date */}
                    <td className="py-3 px-3 whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-400 font-medium">
                      {p.paymentDate}
                    </td>

                    {/* Source */}
                    <td className="py-3 px-3 whitespace-nowrap text-[11px] text-slate-500">
                      {p.leadSource}
                    </td>

                    {(canEditPayment || canViewKyc) && (
                      <td className="py-3 px-3 whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1.5 justify-center">
                          {canViewKyc && (
                            <button
                              type="button"
                              onClick={() => setViewingPayment(p)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/[0.08] hover:bg-slate-200 dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
                              title="View payment & KYC details"
                            >
                              <Eye className="size-3" />
                              <span>View</span>
                            </button>
                          )}
                          {canEditPayment && (
                            <button
                              type="button"
                              disabled={isImpersonating}
                              onClick={() => setEditingPayment(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[#4F6DF5]/10 text-[#4F6DF5] dark:text-[#60A5FA] border border-[#4F6DF5]/25 hover:bg-[#4F6DF5] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={isImpersonating ? "Read-only View As mode" : "Edit payment details"}
                            >
                              <Pencil className="size-3" />
                              <span>Edit</span>
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
          <div>
            Showing {payments.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, totalCount)} of {totalCount} records
          </div>

          <Pagination
            page={currentPage}
            pages={totalPages}
            onChange={(pg) => executeFetch({ page: pg })}
          />
        </div>
      </Card>

      {canEditPayment && (
        <EditPaymentModal
          payment={editingPayment}
          paymentModes={initialFilters.paymentModes}
          paymentTypes={initialFilters.paymentTypes}
          onClose={() => setEditingPayment(null)}
          onUpdated={() => executeFetch({ page: currentPage })}
        />
      )}

      {canViewKyc && (
        <ViewPaymentDetailsModal
          payment={viewingPayment}
          canViewKyc={canViewKyc}
          onClose={() => setViewingPayment(null)}
        />
      )}
    </div>
  );
}
