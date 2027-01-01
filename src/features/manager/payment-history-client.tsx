"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  extractPaymentComments,
  type PaymentHistoryItem,
  type GetPaymentHistoryFilterOptions,
} from "@/src/features/payments/types";
import { getManagerPaymentHistoryAction } from "./payment-history-actions";
import { EditPaymentModal } from "@/src/features/payments/edit-payment-modal";
import { ViewPaymentDetailsModal } from "@/src/features/payments/view-payment-modal";
import { useViewAsReadOnly } from "@/src/components/layout/view-as-context";
import { usePermission } from "@/src/features/permissions/permission-context";
import {
  Search,
  RotateCcw,
  Calendar,
  Users,
  CreditCard,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Clock,
  XCircle,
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

  const [, startTransition] = useTransition();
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

    router.replace(`/manager/history/payments?${params.toString()}`, { scroll: false });

    startTransition(async () => {
      const res = await getManagerPaymentHistoryAction({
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
        setTotalCount(res.totalCount || 0);
        setTotalPages(res.totalPages || 1);
        setCurrentPage(res.currentPage || 1);
        setTotalAmount(res.totalAmount || 0);
        setUniqueClientCount(res.uniqueClientCount || 0);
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

  const handleSort = (column: SortColumn) => {
    const nextOrder = sortBy === column && sortOrder === "asc" ? "desc" : "asc";
    setSortBy(column);
    setSortOrder(nextOrder);
    executeFetch({ sortBy: column, sortOrder: nextOrder, page: 1 });
  };

  const renderSortIndicator = (column: SortColumn) => {
    if (sortBy !== column) {
      return <ArrowUpDown className="w-3 h-3 text-slate-600 dark:text-slate-400 group-hover:text-slate-600 transition-colors ml-1" />;
    }
    return sortOrder === "asc" ? (
      <ArrowUp className="w-3 h-3 text-blue-600 dark:text-blue-400 ml-1" />
    ) : (
      <ArrowDown className="w-3 h-3 text-blue-600 dark:text-blue-400 ml-1" />
    );
  };

  const renderStatusBadge = (statusStr: string) => {
    const normalized = statusStr.toLowerCase();
    if (normalized.includes("approved")) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60 shadow-sm">
          <CheckCircle2 className="w-3 h-3" />
          Approved
        </span>
      );
    }
    if (normalized.includes("pending")) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60 shadow-sm">
          <Clock className="w-3 h-3" />
          Pending
        </span>
      );
    }
    if (normalized.includes("reject")) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60 shadow-sm">
          <XCircle className="w-3 h-3" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700 shadow-sm">
        {statusStr}
      </span>
    );
  };

  const startRecord = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalCount);

  return (
    <div className="space-y-6">
      {/* Title */}
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <CreditCard className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Payment History</span>
          </span>
        }
        description="View verified client collection transactions, payment methods, and billing ledger across your team."
        actions={
          <Badge tone="info" className="font-mono">
            {totalCount} Records
          </Badge>
        }
      />

      {/* Top Filter Card — 2 Rows Layout */}
      <Card className="p-4 transition-all">
        {/* Row 1 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-3">
          {/* 1. From Date */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-600 dark:text-slate-400">
              <Calendar className="w-3.5 h-3.5" />
            </div>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                executeFetch({ fromDate: e.target.value, page: 1 });
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
              title="From Payment Date"
            />
          </div>

          {/* 2. Payment Status */}
          <div>
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                executeFetch({ status: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Payment Status ---</option>
              {initialFilters.statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </div>

          {/* 3. Lead Added By */}
          <div>
            <Select
              value={leadAddedById}
              onChange={(e) => {
                setLeadAddedById(e.target.value);
                executeFetch({ leadAddedById: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Lead Added By ---</option>
              {initialFilters.users.map((u) => (
                <option key={`leadAdded-${u.id}`} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </div>

          {/* 4. Payment Added By */}
          <div>
            <Select
              value={paymentAddedById}
              onChange={(e) => {
                setPaymentAddedById(e.target.value);
                executeFetch({ paymentAddedById: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Payment Added By ---</option>
              {initialFilters.users.map((u) => (
                <option key={`paymentAdded-${u.id}`} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </div>

          {/* 5. Lead Owner */}
          <div>
            <Select
              value={leadOwnerId}
              onChange={(e) => {
                setLeadOwnerId(e.target.value);
                executeFetch({ leadOwnerId: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Lead Owner ---</option>
              {initialFilters.users.map((u) => (
                <option key={`leadOwner-${u.id}`} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          </div>

          {/* 6. Team */}
          <div>
            <Select
              value={teamId}
              onChange={(e) => {
                setTeamId(e.target.value);
                executeFetch({ teamId: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Team ---</option>
              {initialFilters.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Row 2 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 items-center">
          {/* 1. To Date */}
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-600 dark:text-slate-400">
              <Calendar className="w-3.5 h-3.5" />
            </div>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                executeFetch({ toDate: e.target.value, page: 1 });
              }}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
              title="To Payment Date"
            />
          </div>

          {/* 2. Payment Mode */}
          <div>
            <Select
              value={paymentModeId}
              onChange={(e) => {
                setPaymentModeId(e.target.value);
                executeFetch({ paymentModeId: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Payment Mode ---</option>
              {initialFilters.paymentModes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>

          {/* 3. Lead Source */}
          <div>
            <Select
              value={leadSource}
              onChange={(e) => {
                setLeadSource(e.target.value);
                executeFetch({ leadSource: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Lead Source ---</option>
              {initialFilters.leadSources.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </Select>
          </div>

          {/* 4. Invoice Id */}
          <div className="relative">
            <input
              type="text"
              placeholder="Invoice Id"
              value={invoiceId}
              onChange={(e) => setInvoiceId(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  executeFetch({ invoiceId, page: 1 });
                }
              }}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
            />
          </div>

          {/* 5. Payment Type */}
          <div>
            <Select
              value={paymentType}
              onChange={(e) => {
                setPaymentType(e.target.value);
                executeFetch({ paymentType: e.target.value, page: 1 });
              }}
              className="w-full px-3 py-2 text-xs rounded-lg"
            >
              <option value="">--- Payment Type ---</option>
              {initialFilters.paymentTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>

          {/* 6. Reset Filters */}
          <div>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            ) : (
              <div className="w-full py-2 text-xs text-center text-slate-600 dark:text-slate-400">
                All filters active
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Main Table Card */}
      <Card className="overflow-hidden transition-all">
        {/* Table Top Toolbar */}
        <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {/* Search */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-600 dark:text-slate-400" />
            <input
              type="text"
              placeholder="Search records..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  executeFetch({ search, page: 1 });
                }
              }}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Page Size Selector */}
          <div className="flex items-center gap-2 self-end sm:self-auto">
            <span className="text-xs text-slate-500 dark:text-slate-400">=</span>
            <Select
              value={pageSize}
              onChange={(e) => {
                const nextSize = parseInt(e.target.value, 10);
                setPageSize(nextSize);
                executeFetch({ pageSize: nextSize, page: 1 });
              }}
              className="w-auto min-w-[72px] px-2.5 py-1.5 text-xs rounded-lg font-medium"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </Select>
          </div>
        </div>

        {/* Scrollable Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 font-semibold select-none">
                <th
                  onClick={() => handleSort("serialNo")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group"
                >
                  <div className="flex items-center">
                    <span>S.No.</span>
                    {renderSortIndicator("serialNo")}
                  </div>
                </th>
                <th className="py-3 px-3">Lead Added</th>
                <th className="py-3 px-3">Payment Added</th>
                <th className="py-3 px-3">Lead Owner</th>
                <th
                  onClick={() => handleSort("clientName")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group"
                >
                  <div className="flex items-center">
                    <span>Client</span>
                    {renderSortIndicator("clientName")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("amount")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group"
                >
                  <div className="flex items-center">
                    <span>Payment</span>
                    {renderSortIndicator("amount")}
                  </div>
                </th>
                <th className="py-3 px-3">Mode</th>
                <th className="py-3 px-3">Txn Id</th>
                <th
                  onClick={() => handleSort("status")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group"
                >
                  <div className="flex items-center">
                    <span>Status</span>
                    {renderSortIndicator("status")}
                  </div>
                </th>
                <th
                  onClick={() => handleSort("invoiceNumber")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group"
                >
                  <div className="flex items-center">
                    <span>Invoice</span>
                    {renderSortIndicator("invoiceNumber")}
                  </div>
                </th>
                <th className="py-3 px-3">Description</th>
                {canViewComments && (
                  <th className="py-3 px-3">Comment</th>
                )}
                <th
                  onClick={() => handleSort("paymentDate")}
                  className="py-3 px-3 cursor-pointer hover:text-slate-900 dark:hover:text-white transition-colors group"
                >
                  <div className="flex items-center">
                    <span>Payment Date</span>
                    {renderSortIndicator("paymentDate")}
                  </div>
                </th>
                <th className="py-3 px-3">Source</th>
                {(canEditPayment || canViewKyc) && (
                  <th className="py-3 px-3 text-center">Action</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={13 + (canViewComments ? 1 : 0) + (canEditPayment || canViewKyc ? 1 : 0)} className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-400">
                      <CreditCard className="w-8 h-8 opacity-40" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        No payment records found
                      </p>
                      <p className="text-xs text-slate-500 max-w-sm">
                        There are currently no client payment or collection transactions recorded matching the selected filters.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors text-slate-700 dark:text-slate-300"
                  >
                    {/* S.No. */}
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {p.serialNo}
                    </td>

                    {/* Lead Added */}
                    <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {p.leadAddedByName}
                    </td>

                    {/* Payment Added */}
                    <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {p.paymentAddedByName}
                    </td>

                    {/* Lead Owner */}
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {p.leadOwnerName}
                    </td>

                    {/* Client (Name & Mobile) */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {p.clientName}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
                        {p.clientMobile}
                      </div>
                    </td>

                    {/* Payment Amount */}
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      ₹{p.amount.toLocaleString("en-IN")}
                    </td>

                    {/* Mode */}
                    <td className="py-3 px-3 font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap uppercase text-[11px]">
                      {p.modeName}
                    </td>

                    {/* Txn Id */}
                    <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {p.transactionId}
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {renderStatusBadge(p.status)}
                    </td>

                    {/* Invoice */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      {p.invoiceNumber && p.invoiceNumber !== "N/A" ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/50">
                          {p.invoiceNumber}
                        </span>
                      ) : (
                        <span className="text-slate-600 dark:text-slate-400 text-[11px]">N/A</span>
                      )}
                    </td>

                    {/* Description */}
                    <td
                      className="py-3 px-3 text-slate-500 dark:text-slate-400 max-w-[160px] truncate"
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
                    <td className="py-3 px-3 whitespace-nowrap font-medium text-slate-700 dark:text-slate-300">
                      {p.paymentDate}
                    </td>

                    {/* Source */}
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {p.leadSource}
                      </span>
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

        {/* Summary Row (Matching screenshot summary: 'X Client' and 'Total = Y') */}
        {payments.length > 0 && (
          <div className="bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-200/80 dark:border-slate-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <div className="flex items-center gap-6">
              <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400">
                <Users className="w-3.5 h-3.5" />
                <span>{uniqueClientCount} Client{uniqueClientCount !== 1 ? "s" : ""}</span>
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <CreditCard className="w-3.5 h-3.5" />
                <span>Total = ₹{totalAmount.toLocaleString("en-IN")}</span>
              </span>
            </div>
          </div>
        )}

        {/* Footer Pagination Bar */}
        <div className="p-4 border-t border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50/50 dark:bg-white/[0.02]">
          <div className="text-xs text-muted-foreground font-medium">
            Showing {startRecord} to {endRecord} of {totalCount} entries
          </div>

          <Pagination
            page={currentPage}
            pages={totalPages}
            onChange={(pg) => {
              setCurrentPage(pg);
              executeFetch({ page: pg });
            }}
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
