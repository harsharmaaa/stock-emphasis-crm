"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Download,
  Search,
  RotateCcw,
  Calendar,
  Pencil,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Pagination,
  Select,
  useToast,
} from "@/src/components/ui";
import {
  getInvoiceReportAction,
  exportInvoiceReportCsvAction,
} from "./invoice-report-actions";
import { updateLeadKycKraAction } from "@/src/features/leads/actions";
import { LeadDetailsDrawer } from "@/src/features/leads/lead-details-drawer";
import { LEAD_KRA_OPTIONS, LEAD_KRA_STATUS_OPTIONS } from "@/src/lib/utils";
import { getInvoiceStatusMeta } from "@/src/features/invoices/types";
import type {
  InvoiceReportRow,
  InvoiceReportFilterOptions,
  GetInvoiceReportInput,
} from "./types";

interface InvoiceReportClientProps {
  initialRows: InvoiceReportRow[];
  initialFilters: InvoiceReportFilterOptions;
  initialTotalCount: number;
  initialTotalPages: number;
  initialPage: number;
  initialPageSize: number;
  initialTotalAmount: number;
  initialTotalGstSum: number;
  initialParams: GetInvoiceReportInput;
  portalRole: "ADMIN" | "MANAGER" | "EMPLOYEE";
  baseRoute: string;
  canExportCsv: boolean;
  canEditKycKra?: boolean;
}

export function InvoiceReportClient({
  initialRows,
  initialFilters,
  initialTotalCount,
  initialTotalPages,
  initialPage,
  initialPageSize,
  initialTotalAmount,
  initialTotalGstSum,
  initialParams,
  portalRole,
  baseRoute,
  canExportCsv,
  canEditKycKra = false,
}: InvoiceReportClientProps) {
  const router = useRouter();
  const toast = useToast();

  const [rows, setRows] = useState<InvoiceReportRow[]>(initialRows);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount);
  const [savingRowKey, setSavingRowKey] = useState<string | null>(null);
  const [editDrawerLeadId, setEditDrawerLeadId] = useState<string | null>(null);
  const [kycModalRow, setKycModalRow] = useState<InvoiceReportRow | null>(null);
  const [modalKra, setModalKra] = useState<string>("");
  const [modalKraStatus, setModalKraStatus] = useState<string>("");
  const [modalKycConsent, setModalKycConsent] = useState<boolean>(false);
  const [isModalSaving, setIsModalSaving] = useState<boolean>(false);
  const [totalPages, setTotalPages] = useState<number>(initialTotalPages);
  const [currentPage, setCurrentPage] = useState<number>(initialPage);
  const [pageSize, setPageSize] = useState<number>(initialPageSize);
  const [totalAmount, setTotalAmount] = useState<number>(initialTotalAmount);
  const [totalGstSum, setTotalGstSum] = useState<number>(initialTotalGstSum);
  const [prevInitialRows, setPrevInitialRows] = useState<InvoiceReportRow[]>(initialRows);

  if (initialRows !== prevInitialRows) {
    setPrevInitialRows(initialRows);
    setRows(initialRows);
    setTotalCount(initialTotalCount);
    setTotalPages(initialTotalPages);
    setTotalAmount(initialTotalAmount);
    setTotalGstSum(initialTotalGstSum);
  }

  // Filters
  const [fromDate, setFromDate] = useState<string>(initialParams.fromDate || "");
  const [toDate, setToDate] = useState<string>(initialParams.toDate || "");
  const [dateType, setDateType] = useState<"invoiceDate" | "paymentDate">(
    initialParams.dateType || "invoiceDate"
  );
  const [status, setStatus] = useState<string>(initialParams.status || "");
  const [productId, setProductId] = useState<string>(initialParams.productId || "");
  const [executiveId, setExecutiveId] = useState<string>(initialParams.executiveId || "");
  const [managerId, setManagerId] = useState<string>(initialParams.managerId || "");
  const [teamId, setTeamId] = useState<string>(initialParams.teamId || "");
  const [stateFilter, setStateFilter] = useState<string>(initialParams.state || "");
  const [paymentModeId, setPaymentModeId] = useState<string>(initialParams.paymentModeId || "");
  const [search, setSearch] = useState<string>(initialParams.search || "");

  const [isPending, startTransition] = useTransition();
  const [isExporting, setIsExporting] = useState<boolean>(false);

  const hasActiveFilters = Boolean(
    fromDate ||
      toDate ||
      status ||
      productId ||
      executiveId ||
      managerId ||
      teamId ||
      stateFilter ||
      paymentModeId ||
      search
  );

  const buildInput = (overrides: Partial<GetInvoiceReportInput> = {}): GetInvoiceReportInput => ({
    fromDate: overrides.fromDate !== undefined ? overrides.fromDate : fromDate || undefined,
    toDate: overrides.toDate !== undefined ? overrides.toDate : toDate || undefined,
    dateType: overrides.dateType !== undefined ? overrides.dateType : dateType,
    status: overrides.status !== undefined ? overrides.status : status || undefined,
    productId: overrides.productId !== undefined ? overrides.productId : productId || undefined,
    executiveId: overrides.executiveId !== undefined ? overrides.executiveId : executiveId || undefined,
    managerId: overrides.managerId !== undefined ? overrides.managerId : managerId || undefined,
    teamId: overrides.teamId !== undefined ? overrides.teamId : teamId || undefined,
    state: overrides.state !== undefined ? overrides.state : stateFilter || undefined,
    paymentModeId: overrides.paymentModeId !== undefined ? overrides.paymentModeId : paymentModeId || undefined,
    search: overrides.search !== undefined ? overrides.search : search || undefined,
    page: overrides.page !== undefined ? overrides.page : currentPage,
    pageSize: overrides.pageSize !== undefined ? overrides.pageSize : pageSize,
  });

  const executeFetch = (overrides: Partial<GetInvoiceReportInput> = {}) => {
    const next = buildInput(overrides);
    const params = new URLSearchParams();
    if (next.fromDate) params.set("fromDate", next.fromDate);
    if (next.toDate) params.set("toDate", next.toDate);
    if (next.dateType && next.dateType !== "invoiceDate") params.set("dateType", next.dateType);
    if (next.status) params.set("status", next.status);
    if (next.productId) params.set("productId", next.productId);
    if (next.executiveId) params.set("executiveId", next.executiveId);
    if (next.managerId) params.set("managerId", next.managerId);
    if (next.teamId) params.set("teamId", next.teamId);
    if (next.state) params.set("state", next.state);
    if (next.paymentModeId) params.set("paymentModeId", next.paymentModeId);
    if (next.search) params.set("search", next.search);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    if (next.pageSize && next.pageSize !== 25) params.set("pageSize", String(next.pageSize));

    const qs = params.toString();
    router.replace(qs ? `${baseRoute}?${qs}` : baseRoute, { scroll: false });

    startTransition(async () => {
      const res = await getInvoiceReportAction(next, portalRole);
      if (res.success && res.rows) {
        setRows(res.rows);
        setTotalCount(res.totalCount ?? 0);
        setTotalPages(res.totalPages ?? 1);
        setCurrentPage(res.currentPage ?? 1);
        setTotalAmount(res.totalAmount ?? 0);
        setTotalGstSum(res.totalGstSum ?? 0);
      } else {
        toast?.error("Load Failed", res.error || "Failed to load invoice report.");
      }
    });
  };

  const handleResetFilters = () => {
    setFromDate("");
    setToDate("");
    setDateType("invoiceDate");
    setStatus("");
    setProductId("");
    setExecutiveId("");
    setManagerId("");
    setTeamId("");
    setStateFilter("");
    setPaymentModeId("");
    setSearch("");
    setCurrentPage(1);
    executeFetch({
      fromDate: "",
      toDate: "",
      dateType: "invoiceDate",
      status: "",
      productId: "",
      executiveId: "",
      managerId: "",
      teamId: "",
      state: "",
      paymentModeId: "",
      search: "",
      page: 1,
    });
  };

  const handleExportCsv = async () => {
    if (!canExportCsv || isExporting) return;
    setIsExporting(true);
    try {
      const res = await exportInvoiceReportCsvAction(buildInput({ page: 1 }), portalRole);
      if (res.success && res.csv) {
        const blob = new Blob([res.csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = res.filename || "invoice-report.csv";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast?.success("CSV Exported", `Downloaded ${res.count ?? 0} invoice record(s).`);
      } else {
        toast?.error("Export Failed", res.error || "Unable to export invoice report.");
      }
    } catch {
      toast?.error("Export Failed", "An unexpected error occurred while exporting CSV.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleKycKraInlineChange = async (
    row: InvoiceReportRow,
    patch: { kra?: string | null; kraStatus?: string | null; kycConsent?: boolean }
  ) => {
    const key = `${row.id}-kyc-kra`;
    setSavingRowKey(key);
    try {
      const res = await updateLeadKycKraAction({
        leadId: row.leadId,
        ...patch,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || "Failed to update KRA / KYC details.");
        return;
      }
      const updated = res.data;
      setRows((prev) =>
        prev.map((item) =>
          item.leadId === row.leadId
            ? {
                ...item,
                kra: updated.kra || "—",
                kraStatus: updated.kraStatus || "—",
                kycConsent: updated.kycConsent ? "YES" : "NO",
                kycConsentBool: updated.kycConsent,
              }
            : item
        )
      );
      toast.success("KRA / KYC updated");
    } catch {
      toast.error("Failed to update KRA / KYC details.");
    } finally {
      setSavingRowKey(null);
    }
  };

  const openKycKraModal = (row: InvoiceReportRow) => {
    setKycModalRow(row);
    setModalKra(row.kra === "—" ? "" : row.kra);
    setModalKraStatus(row.kraStatus === "—" ? "" : row.kraStatus);
    setModalKycConsent(row.kycConsentBool);
  };

  const handleSaveKycKraModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kycModalRow) return;
    setIsModalSaving(true);
    try {
      const res = await updateLeadKycKraAction({
        leadId: kycModalRow.leadId,
        kra: modalKra || null,
        kraStatus: modalKraStatus || null,
        kycConsent: modalKycConsent,
      });
      if (!res.success || !res.data) {
        toast.error(res.error || "Failed to update KRA / KYC details.");
        return;
      }
      const updated = res.data;
      setRows((prev) =>
        prev.map((item) =>
          item.leadId === kycModalRow.leadId
            ? {
                ...item,
                kra: updated.kra || "—",
                kraStatus: updated.kraStatus || "—",
                kycConsent: updated.kycConsent ? "YES" : "NO",
                kycConsentBool: updated.kycConsent,
              }
            : item
        )
      );
      toast.success("KRA / KYC updated");
      setKycModalRow(null);
    } catch {
      toast.error("Failed to update KRA / KYC details.");
    } finally {
      setIsModalSaving(false);
    }
  };

  const showEditColumn = portalRole === "ADMIN" || canEditKycKra;

  return (
    <div className="space-y-4">
      <PageHeader
        className="pt-0"
        title={
          <span className="flex items-center gap-2.5">
            <FileSpreadsheet className="size-6 text-[#4F6DF5] dark:text-[#60A5FA]" />
            <span>Invoice &amp; GST Report</span>
          </span>
        }
        description={
          portalRole === "ADMIN"
            ? "Organization-wide tax invoice reconciliation, KYC telemetry, GST split, and CSV export."
            : portalRole === "MANAGER"
              ? "Team-scoped invoice reconciliation, service validity, GST breakdown, and export."
              : "Your assigned client invoice report, service validity, and GST breakdown."
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {hasActiveFilters && (
              <Button type="button" variant="sec" size="sm" onClick={handleResetFilters}>
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Filters</span>
              </Button>
            )}
            {canExportCsv && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={isExporting}
                disabled={isExporting || isPending}
                onClick={handleExportCsv}
                className="gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CSV</span>
              </Button>
            )}
          </div>
        }
      />

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <span className="text-[11px] font-medium text-muted-foreground block mb-1">
            Total Invoice Value
          </span>
          <span className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
            ₹{totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </Card>
        <Card className="p-4">
          <span className="text-[11px] font-medium text-muted-foreground block mb-1">
            Total GST (CGST + SGST + IGST)
          </span>
          <span className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400">
            ₹{totalGstSum.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </Card>
        <Card className="p-4">
          <span className="text-[11px] font-medium text-muted-foreground block mb-1">
            Matching Invoices
          </span>
          <span className="text-xl font-bold font-mono text-foreground">{totalCount}</span>
        </Card>
      </div>

      {/* Filters Card */}
      <Card className="p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {/* Search */}
          <div className="space-y-1 sm:col-span-2 lg:col-span-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)]">Search</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setCurrentPage(1);
                    executeFetch({ page: 1, search });
                  }
                }}
                placeholder="Invoice No, Client, Mobile, PAN..."
                className="inp pl-8 pr-3 h-9 text-xs w-full"
              />
            </div>
          </div>

          {/* Date Type */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)]">Date Basis</label>
            <Select
              value={dateType}
              onChange={(e) => {
                const nextType = e.target.value === "paymentDate" ? "paymentDate" : "invoiceDate";
                setDateType(nextType);
                setCurrentPage(1);
                executeFetch({ dateType: nextType, page: 1 });
              }}
              className="h-9 text-xs"
            >
              <option value="invoiceDate">Invoice Date</option>
              <option value="paymentDate">Payment Date</option>
            </Select>
          </div>

          {/* From Date */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)] flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>From Date</span>
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                const v = e.target.value;
                setFromDate(v);
                setCurrentPage(1);
                executeFetch({ fromDate: v, page: 1 });
              }}
              className="inp h-9 text-xs w-full"
            />
          </div>

          {/* To Date */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)] flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              <span>To Date</span>
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                const v = e.target.value;
                setToDate(v);
                setCurrentPage(1);
                executeFetch({ toDate: v, page: 1 });
              }}
              className="inp h-9 text-xs w-full"
            />
          </div>

          {/* Status */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)]">Status</label>
            <Select
              value={status}
              onChange={(e) => {
                const v = e.target.value;
                setStatus(v);
                setCurrentPage(1);
                executeFetch({ status: v, page: 1 });
              }}
              className="h-9 text-xs"
            >
              <option value="">All Statuses</option>
              {initialFilters.statuses.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>

          {/* Product */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)]">Product</label>
            <Select
              value={productId}
              onChange={(e) => {
                const v = e.target.value;
                setProductId(v);
                setCurrentPage(1);
                executeFetch({ productId: v, page: 1 });
              }}
              className="h-9 text-xs"
            >
              <option value="">All Products</option>
              {initialFilters.products.map((prod) => (
                <option key={prod.id} value={prod.id}>
                  {prod.name}
                </option>
              ))}
            </Select>
          </div>

          {/* Payment Mode */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)]">Payment Mode</label>
            <Select
              value={paymentModeId}
              onChange={(e) => {
                const v = e.target.value;
                setPaymentModeId(v);
                setCurrentPage(1);
                executeFetch({ paymentModeId: v, page: 1 });
              }}
              className="h-9 text-xs"
            >
              <option value="">All Modes</option>
              {initialFilters.paymentModes.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.name}
                </option>
              ))}
            </Select>
          </div>

          {/* State */}
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-[var(--muted-foreground)]">State</label>
            <Select
              value={stateFilter}
              onChange={(e) => {
                const v = e.target.value;
                setStateFilter(v);
                setCurrentPage(1);
                executeFetch({ state: v, page: 1 });
              }}
              className="h-9 text-xs"
            >
              <option value="">All States</option>
              {initialFilters.states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </Select>
          </div>

          {portalRole !== "EMPLOYEE" && (
            <>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--muted-foreground)]">Executive</label>
                <Select
                  value={executiveId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setExecutiveId(v);
                    setCurrentPage(1);
                    executeFetch({ executiveId: v, page: 1 });
                  }}
                  className="h-9 text-xs"
                >
                  <option value="">All Executives</option>
                  {initialFilters.executives.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-medium text-[var(--muted-foreground)]">Manager</label>
                <Select
                  value={managerId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setManagerId(v);
                    setCurrentPage(1);
                    executeFetch({ managerId: v, page: 1 });
                  }}
                  className="h-9 text-xs"
                >
                  <option value="">All Managers</option>
                  {initialFilters.managers.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Report Table */}
      <Card className="overflow-hidden">
        <div className="px-4 py-2.5 border-b border-border/80 flex items-center justify-between text-xs text-[var(--muted-foreground)]">
          <span>
            {isPending ? "Refreshing report..." : `${totalCount} record(s)`}
          </span>
          <div className="flex items-center gap-2">
            <span>Rows:</span>
            <Select
              value={String(pageSize)}
              onChange={(e) => {
                const ps = Number(e.target.value) || 25;
                setPageSize(ps);
                setCurrentPage(1);
                executeFetch({ pageSize: ps, page: 1 });
              }}
              className="h-7 text-xs w-20"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead className="bg-[var(--panel-solid)] border-b border-[var(--border)] text-[var(--muted-foreground)] uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-2.5 px-3">S.No.</th>
                <th className="py-2.5 px-3">Date Payment</th>
                <th className="py-2.5 px-3">Invoice No</th>
                <th className="py-2.5 px-3 text-right">Invoice</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Client</th>
                <th className="py-2.5 px-3">Mo.No.</th>
                <th className="py-2.5 px-3">Alternet No.</th>
                <th className="py-2.5 px-3">PAN</th>
                <th className="py-2.5 px-3">Date of Birth</th>
                <th className="py-2.5 px-3">KRA</th>
                <th className="py-2.5 px-3">KRA Status</th>
                <th className="py-2.5 px-3">Client Status</th>
                <th className="py-2.5 px-3">Mail</th>
                <th className="py-2.5 px-3">Father/Spouse</th>
                <th className="py-2.5 px-3">Address</th>
                <th className="py-2.5 px-3">City</th>
                <th className="py-2.5 px-3">State</th>
                <th className="py-2.5 px-3">Executive</th>
                <th className="py-2.5 px-3">Manager</th>
                <th className="py-2.5 px-3">KYC Consent</th>
                <th className="py-2.5 px-3 text-right">CGST</th>
                <th className="py-2.5 px-3 text-right">SGST</th>
                <th className="py-2.5 px-3 text-right">IGST</th>
                <th className="py-2.5 px-3 text-right">Total GST</th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Service From</th>
                <th className="py-2.5 px-3">Service To</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Payment Mode</th>
                {showEditColumn && <th className="py-2.5 px-3 text-right">Edit</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {isPending && rows.length === 0 ? (
                <tr>
                  <td colSpan={showEditColumn ? 31 : 30} className="py-12 text-center text-[var(--muted-foreground)]">
                    Loading invoice report...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={showEditColumn ? 31 : 30} className="py-12 text-center text-[var(--muted-foreground)]">
                    No invoice records found matching your filters.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const statusMeta = getInvoiceStatusMeta(r.status);
                  return (
                    <tr
                      key={r.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono text-[var(--muted-foreground)]">{r.sNo}</td>
                      <td className="py-2.5 px-3">{r.datePayment}</td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-blue-600 dark:text-blue-400">
                        {r.invoiceNo}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        ₹{r.invoiceAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge tone={statusMeta.tone} dot>{statusMeta.label}</Badge>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[var(--text)]">{r.client}</td>
                      <td className="py-2.5 px-3 font-mono">{r.mobile}</td>
                      <td className="py-2.5 px-3 font-mono">{r.alternateMobile}</td>
                      <td className="py-2.5 px-3 font-mono">{r.pan}</td>
                      <td className="py-2.5 px-3">{r.dob}</td>
                      <td className="py-2.5 px-3">
                        {canEditKycKra ? (
                          <select
                            aria-label={`KRA for ${r.client}`}
                            value={r.kra === "—" ? "" : r.kra}
                            disabled={savingRowKey === `${r.id}-kyc-kra`}
                            onChange={(e) =>
                              handleKycKraInlineChange(r, {
                                kra: e.target.value || null,
                              })
                            }
                            className="h-7 rounded-md border border-[var(--border)] bg-[var(--panel-solid)] px-2 text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)] disabled:opacity-60"
                          >
                            <option value="">—</option>
                            {LEAD_KRA_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[var(--muted-foreground)]">{r.kra}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {canEditKycKra ? (
                          <select
                            aria-label={`KRA Status for ${r.client}`}
                            value={r.kraStatus === "—" ? "" : r.kraStatus}
                            disabled={savingRowKey === `${r.id}-kyc-kra`}
                            onChange={(e) =>
                              handleKycKraInlineChange(r, {
                                kraStatus: e.target.value || null,
                              })
                            }
                            className="h-7 rounded-md border border-[var(--border)] bg-[var(--panel-solid)] px-2 text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)] disabled:opacity-60"
                          >
                            <option value="">—</option>
                            {LEAD_KRA_STATUS_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt.replace(/_/g, " ")}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[var(--muted-foreground)]">
                            {r.kraStatus === "—" ? "—" : r.kraStatus.replace(/_/g, " ")}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">{r.clientStatus}</td>
                      <td className="py-2.5 px-3">{r.mail}</td>
                      <td className="py-2.5 px-3">{r.fatherSpouse}</td>
                      <td className="py-2.5 px-3 max-w-[200px] truncate" title={r.address}>
                        {r.address}
                      </td>
                      <td className="py-2.5 px-3">{r.city}</td>
                      <td className="py-2.5 px-3">{r.state}</td>
                      <td className="py-2.5 px-3">{r.executive}</td>
                      <td className="py-2.5 px-3">{r.manager}</td>
                      <td className="py-2.5 px-3">
                        {canEditKycKra ? (
                          <select
                            aria-label={`KYC Consent for ${r.client}`}
                            value={r.kycConsentBool ? "YES" : "NO"}
                            disabled={savingRowKey === `${r.id}-kyc-kra`}
                            onChange={(e) =>
                              handleKycKraInlineChange(r, {
                                kycConsent: e.target.value === "YES",
                              })
                            }
                            className="h-7 rounded-md border border-[var(--border)] bg-[var(--panel-solid)] px-2 text-xs text-[var(--text)] focus:outline-none focus:ring-1 focus:ring-[var(--brand)] disabled:opacity-60"
                          >
                            <option value="NO">NO</option>
                            <option value="YES">YES</option>
                          </select>
                        ) : (
                          <span className="text-[var(--muted-foreground)]">{r.kycConsent}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        ₹{r.cgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        ₹{r.sgst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        ₹{r.igst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold">
                        ₹{r.totalGst.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3">{r.product}</td>
                      <td className="py-2.5 px-3">{r.serviceFrom}</td>
                      <td className="py-2.5 px-3">{r.serviceTo}</td>
                      <td className="py-2.5 px-3">{r.duration}</td>
                      <td className="py-2.5 px-3">{r.paymentMode}</td>
                      {showEditColumn && (
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              if (portalRole === "ADMIN") {
                                setEditDrawerLeadId(r.leadId);
                              } else {
                                openKycKraModal(r);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--panel-solid)] px-2 py-1 text-[11px] font-medium text-[var(--text)] hover:border-[var(--brand)]/50 hover:text-[var(--brand)] transition-colors"
                            title={portalRole === "ADMIN" ? "Edit Lead & KRA/KYC" : "Edit KRA / KYC"}
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="p-4 border-t border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-muted-foreground">
          <div>
            Showing {rows.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, totalCount)} of {totalCount} records
          </div>
          <Pagination
            page={currentPage}
            pages={totalPages}
            onChange={(pg) => executeFetch({ page: pg })}
          />
        </div>
      </Card>

      {portalRole === "ADMIN" && (
        <LeadDetailsDrawer
          leadId={editDrawerLeadId}
          isOpen={Boolean(editDrawerLeadId)}
          onClose={() => setEditDrawerLeadId(null)}
          onLeadUpdated={() => {
            executeFetch({ page: currentPage });
          }}
          allotmentUsers={[]}
        />
      )}

      {portalRole !== "ADMIN" && canEditKycKra && kycModalRow && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 dark:bg-black/70 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-kyc-kra-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3
                  id="edit-kyc-kra-title"
                  className="text-base font-semibold text-slate-900 dark:text-slate-100"
                >
                  Edit KRA / KYC
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {kycModalRow.client} · {kycModalRow.invoiceNo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setKycModalRow(null)}
                disabled={isModalSaving}
                className="rounded-lg px-2 py-1 text-xs text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 disabled:opacity-50"
                aria-label="Close modal"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveKycKraModal} className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  KRA
                </label>
                <select
                  value={modalKra}
                  onChange={(e) => setModalKra(e.target.value)}
                  disabled={isModalSaving}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:bg-slate-800 disabled:opacity-60"
                >
                  <option value="" className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                    Select KRA
                  </option>
                  {LEAD_KRA_OPTIONS.map((opt) => (
                    <option
                      key={opt}
                      value={opt}
                      className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  KRA Status
                </label>
                <select
                  value={modalKraStatus}
                  onChange={(e) => setModalKraStatus(e.target.value)}
                  disabled={isModalSaving}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:bg-slate-800 disabled:opacity-60"
                >
                  <option value="" className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                    Select KRA Status
                  </option>
                  {LEAD_KRA_STATUS_OPTIONS.map((opt) => (
                    <option
                      key={opt}
                      value={opt}
                      className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {opt.replace(/_/g, " ")}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  KYC Consent
                </label>
                <select
                  value={modalKycConsent ? "YES" : "NO"}
                  onChange={(e) => setModalKycConsent(e.target.value === "YES")}
                  disabled={isModalSaving}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-blue-400 dark:focus:bg-slate-800 disabled:opacity-60"
                >
                  <option value="NO" className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                    NO
                  </option>
                  <option value="YES" className="bg-white text-slate-900 dark:bg-slate-800 dark:text-slate-100">
                    YES
                  </option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setKycModalRow(null)}
                  disabled={isModalSaving}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isModalSaving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50 transition-colors"
                >
                  {isModalSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
