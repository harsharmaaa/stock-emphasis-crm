import { Suspense } from "react";
import { requireAdminSession } from "@/src/lib/auth-guard";
import {
  getInvoiceReportAction,
  getInvoiceReportFiltersAction,
} from "@/src/features/reports/invoice-report-actions";
import { InvoiceReportClient } from "@/src/features/reports/invoice-report-client";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Invoice & GST Report | Stock Emphasis CRM",
  description: "Comprehensive invoice reconciliation, GST split, KYC telemetry, and CSV export.",
};

interface AdminReportsPageProps {
  searchParams?: Promise<{
    fromDate?: string;
    toDate?: string;
    dateType?: "invoiceDate" | "paymentDate";
    status?: string;
    productId?: string;
    executiveId?: string;
    managerId?: string;
    teamId?: string;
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
      <span className="text-xs font-medium">Loading invoice report...</span>
    </div>
  );
}

async function AdminReportsLoader({ searchParams }: AdminReportsPageProps) {
  await requireAdminSession();

  const resolvedParams = searchParams ? await searchParams : {};
  const page = Math.max(1, Number(resolvedParams.page) || 1);
  const pageSize = Math.min(100, Math.max(5, Number(resolvedParams.pageSize) || 25));

  const [filtersRes, reportRes] = await Promise.all([
    getInvoiceReportFiltersAction("ADMIN"),
    getInvoiceReportAction(
      {
        fromDate: resolvedParams.fromDate,
        toDate: resolvedParams.toDate,
        dateType: resolvedParams.dateType,
        status: resolvedParams.status,
        productId: resolvedParams.productId,
        executiveId: resolvedParams.executiveId,
        managerId: resolvedParams.managerId,
        teamId: resolvedParams.teamId,
        state: resolvedParams.state,
        paymentModeId: resolvedParams.paymentModeId,
        search: resolvedParams.search,
        page,
        pageSize,
      },
      "ADMIN"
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
        executiveId: resolvedParams.executiveId,
        managerId: resolvedParams.managerId,
        teamId: resolvedParams.teamId,
        state: resolvedParams.state,
        paymentModeId: resolvedParams.paymentModeId,
        search: resolvedParams.search,
      }}
      portalRole="ADMIN"
      baseRoute="/admin/reports"
      canExportCsv={true}
      canEditKycKra={true}
    />
  );
}

export default function AdminReportsPage({ searchParams }: AdminReportsPageProps) {
  return (
    <Suspense fallback={<ReportLoadingSkeleton />}>
      <AdminReportsLoader searchParams={searchParams} />
    </Suspense>
  );
}
