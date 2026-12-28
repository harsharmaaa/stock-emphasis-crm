import { Suspense } from "react";
import { requireEmployeeSession } from "@/src/lib/auth-guard";
import { assertPagePermission, getUserPermissionContext } from "@/src/features/permissions/server";
import {
  getInvoiceReportAction,
  getInvoiceReportFiltersAction,
} from "@/src/features/reports/invoice-report-actions";
import { InvoiceReportClient } from "@/src/features/reports/invoice-report-client";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "My Invoice Report | Stock Emphasis CRM",
  description: "Personal invoice reconciliation, GST breakdown, and CSV export.",
};

interface EmployeeInvoiceReportPageProps {
  searchParams?: Promise<{
    fromDate?: string;
    toDate?: string;
    dateType?: "invoiceDate" | "paymentDate";
    status?: string;
    productId?: string;
    state?: string;
    paymentModeId?: string;
    search?: string;
    page?: string;
    pageSize?: string;
  }>;
}

function ReportLoadingSkeleton() {
  return (
    <div className="rounded-2xl bg-white/70 dark:bg-[#0c1220]/75 border border-slate-200/80 dark:border-white/[0.08] p-12 flex flex-col items-center justify-center gap-2 text-slate-500 min-h-[320px]">
      <Loader2 className="size-8 animate-spin text-[#4F6DF5]" />
      <span className="text-xs font-medium">Loading your invoice report...</span>
    </div>
  );
}

async function EmployeeInvoiceReportLoader({ searchParams }: EmployeeInvoiceReportPageProps) {
  const employee = await requireEmployeeSession();
  await assertPagePermission(
    employee.id,
    employee.role,
    (p) => p.report.enabled && p.report.invoice,
    "/employee"
  );
  const permCtx = await getUserPermissionContext(employee.id, employee.role);
  const canExportCsv =
    employee.role === "ADMIN" ||
    (permCtx.effective.report.enabled && permCtx.effective.report.invoice && permCtx.effective.report.exportCsv);
  const canEditKycKra =
    (permCtx.effective.compliance.enabled &&
      (permCtx.effective.compliance.kycEnabled ||
        permCtx.effective.compliance.kycUpload)) ||
    permCtx.effective.leadUpdate.enabled;

  const resolvedParams = searchParams ? await searchParams : {};
  const page = Math.max(1, Number(resolvedParams.page) || 1);
  const pageSize = Math.min(100, Math.max(5, Number(resolvedParams.pageSize) || 25));

  const [filtersRes, reportRes] = await Promise.all([
    getInvoiceReportFiltersAction("EMPLOYEE"),
    getInvoiceReportAction(
      {
        fromDate: resolvedParams.fromDate,
        toDate: resolvedParams.toDate,
        dateType: resolvedParams.dateType,
        status: resolvedParams.status,
        productId: resolvedParams.productId,
        state: resolvedParams.state,
        paymentModeId: resolvedParams.paymentModeId,
        search: resolvedParams.search,
        page,
        pageSize,
      },
      "EMPLOYEE"
    ),
  ]);

  const initialFilters =
    filtersRes.success && filtersRes.filters
      ? filtersRes.filters
      : { statuses: [], products: [], executives: [], managers: [], teams: [], states: [], paymentModes: [] };

  return (
    <InvoiceReportClient
      initialRows={reportRes.success && reportRes.rows ? reportRes.rows : []}
      initialFilters={initialFilters}
      initialTotalCount={reportRes.totalCount ?? 0}
      initialTotalPages={reportRes.totalPages ?? 1}
      initialPage={page}
      initialPageSize={pageSize}
      initialTotalAmount={reportRes.totalAmount ?? 0}
      initialTotalGstSum={reportRes.totalGstSum ?? 0}
      initialParams={{
        fromDate: resolvedParams.fromDate,
        toDate: resolvedParams.toDate,
        dateType: resolvedParams.dateType,
        status: resolvedParams.status,
        productId: resolvedParams.productId,
        state: resolvedParams.state,
        paymentModeId: resolvedParams.paymentModeId,
        search: resolvedParams.search,
      }}
      portalRole="EMPLOYEE"
      baseRoute="/employee/reports/invoices"
      canExportCsv={canExportCsv}
      canEditKycKra={canEditKycKra}
    />
  );
}

export default function EmployeeInvoiceReportPage({ searchParams }: EmployeeInvoiceReportPageProps) {
  return (
    <Suspense fallback={<ReportLoadingSkeleton />}>
      <EmployeeInvoiceReportLoader searchParams={searchParams} />
    </Suspense>
  );
}
