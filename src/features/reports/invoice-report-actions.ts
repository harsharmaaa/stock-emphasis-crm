"use server";

import {
  requireEmployeeSession,
  assertNotImpersonating,
  handleActionError,
} from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { prisma } from "@/src/lib/prisma";
import { logActivity } from "@/src/lib/activity-logger";
import { Prisma } from "@prisma/client";
import {
  ALL_INVOICE_STATUS_OPTIONS,
  INVOICE_BASE_STATUS_OPTIONS,
} from "@/src/features/invoices/types";
import type {
  InvoiceReportFilterOptions,
  GetInvoiceReportInput,
  GetInvoiceReportResult,
} from "./types";
import {
  resolveVerifiedPortalRole,
  getManagerScoping,
  buildScopedInvoiceReportWhere,
  INVOICE_REPORT_ROW_SELECT,
  hydrateInvoiceReportRows,
  INVOICE_REPORT_CSV_HEADERS,
  invoiceReportRowToCsvLine,
  escapeCsvCell,
  getInvoiceReportAuthContext,
} from "./invoice-report-shared";

export async function getInvoiceReportFiltersAction(
  portalRole?: "ADMIN" | "MANAGER" | "EMPLOYEE"
): Promise<{
  success: boolean;
  filters?: InvoiceReportFilterOptions;
  error?: string;
}> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const effectiveRole = resolveVerifiedPortalRole(sessionUser.role, portalRole);
    const isAdmin = sessionUser.role === "ADMIN";
    const permCtx = isAdmin
      ? null
      : await getUserPermissionContext(sessionUser.id, sessionUser.role);

    const canViewReport =
      isAdmin || Boolean(permCtx?.effective.report.enabled && permCtx?.effective.report.invoice);
    if (!canViewReport) {
      return { success: false, error: "Forbidden: Invoice report permission is disabled." };
    }

    const canManageInvoiceStatus =
      isAdmin ||
      Boolean(
        permCtx?.effective.invoice.enabled &&
          (permCtx?.effective.invoice.update || permCtx?.effective.invoice.approve)
      );

    let execWhere: Prisma.UserWhereInput = { isActive: true, deletedAt: null };
    let teamWhere: Prisma.TeamWhereInput = {};
    if (effectiveRole === "MANAGER") {
      const { allowedUserIds, relevantTeamIds } = await getManagerScoping(sessionUser.id);
      execWhere = { id: { in: allowedUserIds }, isActive: true, deletedAt: null };
      teamWhere = relevantTeamIds.length > 0 ? { id: { in: relevantTeamIds } } : { id: "__NONE__" };
    } else if (effectiveRole === "EMPLOYEE") {
      execWhere = { id: sessionUser.id, isActive: true, deletedAt: null };
      teamWhere = { id: "__NONE__" };
    }

    const [executives, managers, products, teams, paymentModes, stateRows] = await Promise.all([
      prisma.user.findMany({
        where: execWhere,
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      effectiveRole === "EMPLOYEE"
        ? Promise.resolve([])
        : prisma.user.findMany({
            where: { role: { in: ["MANAGER", "ADMIN"] }, isActive: true, deletedAt: null },
            select: { id: true, name: true },
            orderBy: { name: "asc" },
          }),
      prisma.product.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.team.findMany({
        where: teamWhere,
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.paymentMode.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.lead.groupBy({
        by: ["state"],
        where: { state: { not: null } },
      }),
    ]);

    const states = Array.from(
      new Set(
        stateRows
          .map((r) => r.state?.trim())
          .filter((s): s is string => Boolean(s))
      )
    ).sort();

    const statuses = (
      canManageInvoiceStatus ? ALL_INVOICE_STATUS_OPTIONS : INVOICE_BASE_STATUS_OPTIONS
    ).map((s) => s.label);

    return {
      success: true,
      filters: {
        statuses,
        products,
        executives,
        managers,
        teams,
        states,
        paymentModes,
      },
    };
  } catch (err) {
    return handleActionError(err, "Failed to load invoice report filters.");
  }
}

export async function getInvoiceReportAction(
  input: GetInvoiceReportInput = {},
  portalRole?: "ADMIN" | "MANAGER" | "EMPLOYEE"
): Promise<GetInvoiceReportResult> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const effectiveRole = resolveVerifiedPortalRole(sessionUser.role, portalRole);
    const isAdmin = sessionUser.role === "ADMIN";
    const permCtx = isAdmin
      ? null
      : await getUserPermissionContext(sessionUser.id, sessionUser.role);

    const canViewReport =
      isAdmin || Boolean(permCtx?.effective.report.enabled && permCtx?.effective.report.invoice);
    if (!canViewReport) {
      return { success: false, error: "Forbidden: Invoice report permission is disabled for your profile." };
    }

    const shouldHideMobile = !isAdmin && Boolean(permCtx?.effective.leads.sections.hideMobile);
    const canManageInvoiceStatus =
      isAdmin ||
      Boolean(
        permCtx?.effective.invoice.enabled &&
          (permCtx?.effective.invoice.update || permCtx?.effective.invoice.approve)
      );

    const where = await buildScopedInvoiceReportWhere(
      input,
      effectiveRole,
      sessionUser.id,
      canManageInvoiceStatus
    );

    const hasExplicitStatusFilter = Boolean(input.status && input.status.trim());
    const revenueWhere: Prisma.InvoiceWhereInput = hasExplicitStatusFilter
      ? where
      : {
          AND: [
            where,
            { status: { notIn: ["CANCELLED", "REJECTED", "REFUND", "START_REFUND", "END_REFUND"] } },
          ],
        };

    const page = Math.max(1, input.page || 1);
    const pageSize = Math.max(1, Math.min(100, input.pageSize || 25));
    const skip = (page - 1) * pageSize;

    const [rawInvoices, totalCount, agg] = await Promise.all([
      prisma.invoice.findMany({
        where,
        orderBy: { invoiceDate: "desc" },
        skip,
        take: pageSize,
        select: INVOICE_REPORT_ROW_SELECT,
      }),
      prisma.invoice.count({ where }),
      prisma.invoice.aggregate({
        where: revenueWhere,
        _sum: { totalAmount: true, gstAmount: true },
      }),
    ]);

    const rows = await hydrateInvoiceReportRows(
      rawInvoices,
      skip,
      shouldHideMobile,
      canManageInvoiceStatus,
      null
    );

    return {
      success: true,
      rows,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
      currentPage: page,
      pageSize,
      totalAmount: Number(agg._sum.totalAmount || 0),
      totalGstSum: Number(agg._sum.gstAmount || 0),
    };
  } catch (err) {
    return handleActionError(err, "Failed to load invoice report.");
  }
}

export async function exportInvoiceReportCsvAction(
  input: GetInvoiceReportInput = {},
  portalRole?: "ADMIN" | "MANAGER" | "EMPLOYEE"
): Promise<{ success: boolean; csv?: string; filename?: string; count?: number; error?: string }> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) {
      return { success: false, error: impersonationErr };
    }

    const {
      effectiveRole,
      canExportCsv,
      shouldHideMobile,
      canManageInvoiceStatus,
    } = await getInvoiceReportAuthContext(sessionUser.id, sessionUser.role, portalRole);

    if (!canExportCsv) {
      return {
        success: false,
        error: "Forbidden: Invoice Report CSV export permission is disabled for your profile.",
      };
    }

    const where = await buildScopedInvoiceReportWhere(
      input,
      effectiveRole,
      sessionUser.id,
      canManageInvoiceStatus
    );

    const rawInvoices = await prisma.invoice.findMany({
      where,
      orderBy: { invoiceDate: "desc" },
      take: 5000,
      select: INVOICE_REPORT_ROW_SELECT,
    });

    if (rawInvoices.length === 0) {
      return { success: false, error: "No invoice records found matching the selected filters." };
    }

    const rows = await hydrateInvoiceReportRows(
      rawInvoices,
      0,
      shouldHideMobile,
      canManageInvoiceStatus,
      null
    );

    const csvLines = [
      INVOICE_REPORT_CSV_HEADERS.map(escapeCsvCell).join(","),
      ...rows.map(invoiceReportRowToCsvLine),
    ];

    const csvWithBom = "\uFEFF" + csvLines.join("\r\n");
    const todayIso = new Date().toISOString().slice(0, 10);

    await logActivity({
      actorId: sessionUser.id,
      action: "INVOICE_REPORT_EXPORTED",
      details: `Exported ${rows.length} invoice report row(s) to CSV (${effectiveRole} portal).`,
    });

    return {
      success: true,
      csv: csvWithBom,
      filename: `invoice-report-${todayIso}.csv`,
      count: rows.length,
    };
  } catch (err) {
    return handleActionError(err, "Failed to export invoice report CSV.");
  }
}
