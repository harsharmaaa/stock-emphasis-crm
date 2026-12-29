"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FileSpreadsheet,
  Download,
  Search,
  RotateCcw,
  Calendar,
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
import { getInvoiceReportAction } from "./invoice-report-actions";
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
}: InvoiceReportClientProps) {
  const router = useRouter();
  const toast = useToast();

  const [rows, setRows] = useState<InvoiceReportRow[]>(initialRows);
  const [totalCount, setTotalCount] = useState<number>(initialTotalCount);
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
      const input = buildInput({ page: 1 });
      const params = new URLSearchParams();
      params.set("portalRole", portalRole);
      if (input.fromDate) params.set("fromDate", input.fromDate);
      if (input.toDate) params.set("toDate", input.toDate);
      if (input.dateType) params.set("dateType", input.dateType);
      if (input.status) params.set("status", input.status);
      if (input.productId) params.set("productId", input.productId);
      if (input.executiveId) params.set("executiveId", input.executiveId);
      if (input.managerId) params.set("managerId", input.managerId);
      if (input.teamId) params.set("teamId", input.teamId);
      if (input.state) params.set("state", input.state);
      if (input.paymentModeId) params.set("paymentModeId", input.paymentModeId);
      if (input.search) params.set("search", input.search);

      const res = await fetch(`/api/reports/invoices/export?${params.toString()}`, {
        method: "GET",
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
        toast?.error(
          "Export Failed",
          errBody?.error || `Unable to export invoice report (HTTP ${res.status}).`
        );
        return;
      }

      const blob = await res.blob();
      const contentDisposition = res.headers.get("Content-Disposition") || "";
      const filenameMatch = /filename="([^"]+)"/i.exec(contentDisposition);
      const filename = filenameMatch?.[1] || "invoice-report.csv";

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast?.success("CSV Exported", "Invoice report CSV downloaded.");
    } catch {
      toast?.error("Export Failed", "An unexpected error occurred while exporting CSV.");
    } finally {
      setIsExporting(false);
    }
  };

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
                <th className="py-2.5 px-3">Client Status</th>
                <th className="py-2.5 px-3">Mail</th>
                <th className="py-2.5 px-3">Father/Spouse</th>
                <th className="py-2.5 px-3">Address</th>
                <th className="py-2.5 px-3">City</th>
                <th className="py-2.5 px-3">State</th>
                <th className="py-2.5 px-3">Executive</th>
                <th className="py-2.5 px-3">Manager</th>
                <th className="py-2.5 px-3 text-right">CGST</th>
                <th className="py-2.5 px-3 text-right">SGST</th>
                <th className="py-2.5 px-3 text-right">IGST</th>
                <th className="py-2.5 px-3 text-right">Total GST</th>
                <th className="py-2.5 px-3">Product</th>
                <th className="py-2.5 px-3">Service From</th>
                <th className="py-2.5 px-3">Service To</th>
                <th className="py-2.5 px-3">Duration</th>
                <th className="py-2.5 px-3">Payment Mode</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {isPending && rows.length === 0 ? (
                <tr>
                  <td colSpan={27} className="py-12 text-center text-[var(--muted-foreground)]">
                    Loading invoice report...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={27} className="py-12 text-center text-[var(--muted-foreground)]">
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
    </div>
  );
}
