import { Suspense } from "react";
import { requireEmployeeSession } from "@/src/lib/auth-guard";
import { assertPagePermission, getUserPermissionContext } from "@/src/features/permissions/server";
import {
  getInvoiceHistoryAction,
  getInvoiceHistoryFiltersAction,
} from "@/src/features/invoices/invoice-history-actions";
import type {
  InvoiceHistoryItem,
  GetInvoiceHistoryFilterOptions,
} from "@/src/features/invoices/types";
import { InvoiceHistoryClient } from "@/src/features/invoices/invoice-history-client";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";

export const metadata: Metadata = {
  title: "My Invoices | Employee Portal",
  description: "View verified client tax invoices, service durations, and printable receipts for your assigned leads.",
};

interface EmployeeInvoicesPageProps {
  searchParams?: Promise<{
    profile?: string;
    productId?: string;
    status?: string;
    fromDate?: string;
    toDate?: string;
    search?: string;
    sortBy?: "invoiceDate" | "totalAmount" | "serialNo" | "clientName" | "status" | "createdAt";
    sortOrder?: "asc" | "desc";
    page?: string;
    pageSize?: string;
  }>;
}

function EmployeeInvoicesLoadingSkeleton() {
  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-16 animate-pulse">
      <div className="h-16 rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800" />
      <div className="rounded-2xl bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-12 flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-400 min-h-[320px]">
        <Loader2 className="size-8 animate-spin text-blue-500" />
        <span className="text-xs font-medium">Loading your client invoices...</span>
      </div>
    </div>
  );
}

async function EmployeeInvoicesLoader({ searchParams }: EmployeeInvoicesPageProps) {
  const employee = await requireEmployeeSession();
  await assertPagePermission(employee.id, employee.role, (p) => p.invoice.enabled, "/employee");
  const permCtx = await getUserPermissionContext(employee.id, employee.role);
  const canViewComments =
    employee.role === "ADMIN" ||
    (permCtx.effective.invoice.enabled && permCtx.effective.invoice.viewComments);
  const canEditInvoice =
    employee.role === "ADMIN" ||
    (permCtx.effective.invoice.enabled && permCtx.effective.invoice.update);
  const canUpdateInvoiceStatus =
    employee.role === "ADMIN" ||
    (permCtx.effective.invoice.enabled &&
      (permCtx.effective.invoice.update || permCtx.effective.invoice.approve));

  const resolvedParams = searchParams ? await searchParams : {};
  const page = Math.max(1, Number(resolvedParams.page) || 1);
  const pageSize = Math.min(100, Math.max(5, Number(resolvedParams.pageSize) || 10));

  const [filtersRes, invoicesRes] = await Promise.all([
    getInvoiceHistoryFiltersAction("EMPLOYEE"),
    getInvoiceHistoryAction(
      {
        profile: resolvedParams.profile,
        productId: resolvedParams.productId,
        status: resolvedParams.status,
        fromDate: resolvedParams.fromDate,
        toDate: resolvedParams.toDate,
        search: resolvedParams.search,
        sortBy: resolvedParams.sortBy,
        sortOrder: resolvedParams.sortOrder,
        page,
        pageSize,
      },
      "EMPLOYEE"
    ),
  ]);

  const defaultFilters: GetInvoiceHistoryFilterOptions = {
    profiles: [],
    employees: [],
    products: [],
    teams: [],
    statuses: [],
  };

  const initialFilters = filtersRes.success && filtersRes.filters ? filtersRes.filters : defaultFilters;
  const initialInvoices: InvoiceHistoryItem[] = invoicesRes.success && invoicesRes.invoices ? invoicesRes.invoices : [];
  const initialTotalCount = invoicesRes.totalCount ?? 0;
  const initialTotalPages = invoicesRes.totalPages ?? 1;
  const initialTotalAmount = invoicesRes.totalAmount ?? 0;
  const initialUniqueClientCount = invoicesRes.uniqueClientCount ?? 0;
  const initialPendingCount = invoicesRes.pendingCount ?? 0;
  const initialApprovedCount = invoicesRes.approvedCount ?? 0;

  return (
    <InvoiceHistoryClient
      initialInvoices={initialInvoices}
      initialFilters={initialFilters}
      initialTotalCount={initialTotalCount}
      initialTotalPages={initialTotalPages}
      initialPage={page}
      initialPageSize={pageSize}
      initialTotalAmount={initialTotalAmount}
      initialUniqueClientCount={initialUniqueClientCount}
      initialPendingCount={initialPendingCount}
      initialApprovedCount={initialApprovedCount}
      initialParams={{
        profile: resolvedParams.profile,
        productId: resolvedParams.productId,
        status: resolvedParams.status,
        fromDate: resolvedParams.fromDate,
        toDate: resolvedParams.toDate,
        search: resolvedParams.search,
        sortBy: resolvedParams.sortBy,
        sortOrder: resolvedParams.sortOrder,
      }}
      portalRole="EMPLOYEE"
      canViewComments={canViewComments}
      canEditInvoice={canEditInvoice}
      canUpdateInvoiceStatus={canUpdateInvoiceStatus}
      baseRoute="/employee/invoices"
    />
  );
}

export default function EmployeeInvoicesPage({ searchParams }: EmployeeInvoicesPageProps) {
  return (
    <div className="p-4 sm:p-6 max-w-[1600px] mx-auto space-y-6">
      <Suspense fallback={<EmployeeInvoicesLoadingSkeleton />}>
        <EmployeeInvoicesLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
