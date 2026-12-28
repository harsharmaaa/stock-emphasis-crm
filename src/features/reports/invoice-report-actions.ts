"use server";

import {
  requireEmployeeSession,
  assertNotImpersonating,
  handleActionError,
} from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { maskMobileNumber } from "@/src/features/permissions/utils";
import { prisma } from "@/src/lib/prisma";
import { logActivity } from "@/src/lib/activity-logger";
import { Prisma } from "@prisma/client";
import {
  ALL_INVOICE_STATUS_OPTIONS,
  INVOICE_BASE_STATUS_OPTIONS,
  getInvoiceStatusMeta,
  normalizeInvoiceStatusKey,
} from "@/src/features/invoices/types";
import type {
  InvoiceReportRow,
  InvoiceReportFilterOptions,
  GetInvoiceReportInput,
  GetInvoiceReportResult,
} from "./types";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function formatDisplayDate(date?: Date | null): string {
  if (!date) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = MONTH_NAMES[date.getMonth()];
  const year = String(date.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

function formatDob(date?: Date | null): string {
  if (!date) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear());
  return `${day}-${month}-${year}`;
}

function resolveVerifiedPortalRole(
  sessionRole: string,
  requestedPortal?: "ADMIN" | "MANAGER" | "EMPLOYEE"
): "ADMIN" | "MANAGER" | "EMPLOYEE" {
  if (sessionRole === "ADMIN") {
    return requestedPortal || "ADMIN";
  }
  if (sessionRole === "MANAGER") {
    return requestedPortal === "EMPLOYEE" ? "EMPLOYEE" : "MANAGER";
  }
  return "EMPLOYEE";
}

async function getManagerScoping(managerId: string) {
  const managerUser = await prisma.user.findUnique({
    where: { id: managerId },
    select: {
      teamId: true,
      ledTeams: { select: { id: true } },
    },
  });

  const relevantTeamIds = [
    ...new Set([
      ...(managerUser?.ledTeams.map((t) => t.id) || []),
      ...(managerUser?.teamId ? [managerUser.teamId] : []),
    ]),
  ];

  const subordinates = await prisma.user.findMany({
    where: {
      OR: [
        { managerId },
        ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
      ],
    },
    select: { id: true },
  });

  const allowedUserIds = Array.from(new Set([managerId, ...subordinates.map((s) => s.id)]));
  return { allowedUserIds, relevantTeamIds };
}

function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function isIntraState(clientState?: string | null, companyState?: string | null): boolean {
  const cState = (clientState || "").trim().toLowerCase();
  if (!cState) return false;
  const orgState = (companyState || "madhya pradesh").trim().toLowerCase();
  if (cState === orgState) return true;
  if (
    (orgState.includes("madhya") || orgState === "mp") &&
    (cState.includes("madhya") || cState === "mp")
  ) {
    return true;
  }
  return false;
}

async function buildScopedInvoiceReportWhere(
  input: GetInvoiceReportInput,
  effectiveRole: "ADMIN" | "MANAGER" | "EMPLOYEE",
  sessionUserId: string,
  canManageInvoiceStatus: boolean
): Promise<Prisma.InvoiceWhereInput> {
  const andConditions: Prisma.InvoiceWhereInput[] = [];

  // 1. Role-based isolation
  if (effectiveRole === "EMPLOYEE") {
    andConditions.push({
      OR: [
        { createdById: sessionUserId },
        { assignedToId: sessionUserId },
        { lead: { allotToId: sessionUserId } },
      ],
    });
  } else if (effectiveRole === "MANAGER") {
    const { allowedUserIds, relevantTeamIds } = await getManagerScoping(sessionUserId);
    andConditions.push({
      OR: [
        { createdById: { in: allowedUserIds } },
        { assignedToId: { in: allowedUserIds } },
        { lead: { allotToId: { in: allowedUserIds } } },
        ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
      ],
    });
  }

  // 2. Status filter (masked if unauthorized)
  if (input.status && input.status.trim()) {
    const normalizedKey = normalizeInvoiceStatusKey(input.status);
    if (normalizedKey) {
      const isExtended = !INVOICE_BASE_STATUS_OPTIONS.some((b) => b.value === normalizedKey);
      andConditions.push({
        status:
          !canManageInvoiceStatus && isExtended
            ? "__UNAUTHORIZED_EXTENDED_STATUS__"
            : { equals: normalizedKey, mode: "insensitive" },
      });
    } else {
      andConditions.push({ status: { equals: input.status.trim(), mode: "insensitive" } });
    }
  }

  // 3. Product filter
  if (input.productId && input.productId.trim()) {
    andConditions.push({ productId: input.productId.trim() });
  }

  // 4. Executive / Manager / Team filters (Admin & Manager only)
  if (effectiveRole !== "EMPLOYEE") {
    if (input.executiveId && input.executiveId.trim()) {
      const execId = input.executiveId.trim();
      andConditions.push({
        OR: [{ assignedToId: execId }, { createdById: execId }],
      });
    }
    if (input.managerId && input.managerId.trim()) {
      const mgrId = input.managerId.trim();
      andConditions.push({
        OR: [
          { assignedTo: { managerId: mgrId } },
          { createdBy: { managerId: mgrId } },
          { team: { leaderId: mgrId } },
        ],
      });
    }
    if (input.teamId && input.teamId.trim()) {
      andConditions.push({ teamId: input.teamId.trim() });
    }
  }

  // 5. State filter
  if (input.state && input.state.trim()) {
    andConditions.push({
      lead: { state: { equals: input.state.trim(), mode: "insensitive" } },
    });
  }

  // 6. Payment Mode filter (via linked Payment.invoiceNumber === Invoice.serialNo)
  if (input.paymentModeId && input.paymentModeId.trim()) {
    const matchingPayments = await prisma.payment.findMany({
      where: {
        paymentModeId: input.paymentModeId.trim(),
        invoiceNumber: { not: null },
      },
      select: { invoiceNumber: true },
    });
    const serials = Array.from(
      new Set(
        matchingPayments
          .map((p) => p.invoiceNumber)
          .filter((s): s is string => Boolean(s))
      )
    );
    andConditions.push({
      serialNo: { in: serials.length > 0 ? serials : ["__NO_MATCH__"] },
    });
  }

  // 7. Date range filter (invoiceDate or paymentDate)
  if (input.fromDate || input.toDate) {
    const gte = input.fromDate ? new Date(`${input.fromDate}T00:00:00.000Z`) : undefined;
    const lte = input.toDate ? new Date(`${input.toDate}T23:59:59.999Z`) : undefined;

    if (input.dateType === "paymentDate") {
      const payDateWhere: Prisma.DateTimeFilter = {};
      if (gte && !isNaN(gte.getTime())) payDateWhere.gte = gte;
      if (lte && !isNaN(lte.getTime())) payDateWhere.lte = lte;

      const matchingPayments = await prisma.payment.findMany({
        where: {
          paymentDate: payDateWhere,
          invoiceNumber: { not: null },
        },
        select: { invoiceNumber: true },
      });
      const serials = Array.from(
        new Set(
          matchingPayments
            .map((p) => p.invoiceNumber)
            .filter((s): s is string => Boolean(s))
        )
      );
      andConditions.push({
        serialNo: { in: serials.length > 0 ? serials : ["__NO_MATCH__"] },
      });
    } else {
      const invDateWhere: Prisma.DateTimeFilter = {};
      if (gte && !isNaN(gte.getTime())) invDateWhere.gte = gte;
      if (lte && !isNaN(lte.getTime())) invDateWhere.lte = lte;
      andConditions.push({ invoiceDate: invDateWhere });
    }
  }

  // 8. Search (serialNo, client name, mobile, PAN)
  if (input.search && input.search.trim()) {
    const q = input.search.trim();
    andConditions.push({
      OR: [
        { serialNo: { contains: q, mode: "insensitive" } },
        { lead: { name: { contains: q, mode: "insensitive" } } },
        { lead: { mobile: { contains: q } } },
        { lead: { pan: { contains: q, mode: "insensitive" } } },
      ],
    });
  }

  return andConditions.length > 0 ? { AND: andConditions } : {};
}

async function hydrateInvoiceReportRows(
  rawInvoices: Array<{
    id: string;
    serialNo: string;
    productName: string | null;
    durationLabel: string | null;
    startDate: Date | null;
    endDate: Date | null;
    invoiceDate: Date;
    gstAmount: Prisma.Decimal;
    totalAmount: Prisma.Decimal;
    status: string;
    lead: {
      id: string;
      name: string;
      mobile: string;
      alternateMobile: string | null;
      pan: string | null;
      dob: Date | null;
      kra: string | null;
      kraStatus: string | null;
      kycConsent: boolean;
      status: string;
      email: string | null;
      fatherName: string | null;
      district: string | null;
      city: string | null;
      state: string | null;
    };
    product: { name: string } | null;
    createdBy: { name: string; manager: { name: string } | null } | null;
    assignedTo: { name: string; manager: { name: string } | null } | null;
    team: { name: string; leader: { name: string } | null } | null;
  }>,
  skipOffset: number,
  shouldHideMobile: boolean,
  canManageInvoiceStatus: boolean,
  companyState: string | null
): Promise<InvoiceReportRow[]> {
  const serials = rawInvoices.map((i) => i.serialNo).filter(Boolean);
  const linkedPayments =
    serials.length > 0
      ? await prisma.payment.findMany({
          where: { invoiceNumber: { in: serials } },
          orderBy: { createdAt: "desc" },
          select: {
            invoiceNumber: true,
            paymentDate: true,
            modeName: true,
            paymentMode: { select: { name: true } },
          },
        })
      : [];

  const paymentBySerial = new Map<
    string,
    { paymentDate: Date; modeLabel: string }
  >();
  for (const p of linkedPayments) {
    if (p.invoiceNumber && !paymentBySerial.has(p.invoiceNumber)) {
      paymentBySerial.set(p.invoiceNumber, {
        paymentDate: p.paymentDate,
        modeLabel: p.paymentMode?.name || p.modeName || "—",
      });
    }
  }

  return rawInvoices.map((inv, idx) => {
    const linked = paymentBySerial.get(inv.serialNo);
    const totalGst = Number(inv.gstAmount);
    const intra = isIntraState(inv.lead.state, companyState);
    const cgst = intra ? Math.round((totalGst / 2) * 100) / 100 : 0;
    const sgst = intra ? Math.round((totalGst - cgst) * 100) / 100 : 0;
    const igst = intra ? 0 : totalGst;

    const addressParts = [inv.lead.district, inv.lead.city, inv.lead.state]
      .map((v) => v?.trim())
      .filter((v): v is string => Boolean(v));
    const address = addressParts.length > 0 ? Array.from(new Set(addressParts)).join(", ") : "—";

    const executive = inv.assignedTo?.name || inv.createdBy?.name || "—";
    const manager =
      inv.assignedTo?.manager?.name ||
      inv.createdBy?.manager?.name ||
      inv.team?.leader?.name ||
      "—";

    const statusMeta = getInvoiceStatusMeta(inv.status, !canManageInvoiceStatus);

    return {
      id: inv.id,
      leadId: inv.lead.id,
      sNo: skipOffset + idx + 1,
      datePayment: formatDisplayDate(linked?.paymentDate || inv.invoiceDate),
      invoiceNo: inv.serialNo,
      invoiceAmount: Number(inv.totalAmount),
      client: inv.lead.name,
      mobile: shouldHideMobile ? maskMobileNumber(inv.lead.mobile) : inv.lead.mobile,
      alternateMobile: inv.lead.alternateMobile
        ? shouldHideMobile
          ? maskMobileNumber(inv.lead.alternateMobile)
          : inv.lead.alternateMobile
        : "—",
      pan: inv.lead.pan || "—",
      dob: formatDob(inv.lead.dob),
      kra: inv.lead.kra || "—",
      kraStatus: inv.lead.kraStatus || "—",
      clientStatus: inv.lead.status || "—",
      mail: inv.lead.email || "—",
      fatherSpouse: inv.lead.fatherName || "—",
      address,
      city: inv.lead.city || "—",
      state: inv.lead.state || "—",
      executive,
      manager,
      kycConsent: inv.lead.kycConsent ? "YES" : "NO",
      kycConsentBool: Boolean(inv.lead.kycConsent),
      cgst,
      sgst,
      igst,
      totalGst,
      product: inv.productName || inv.product?.name || "Advisory Service Package",
      serviceFrom: formatDisplayDate(inv.startDate),
      serviceTo: formatDisplayDate(inv.endDate),
      duration: inv.durationLabel || "—",
      paymentMode: linked?.modeLabel || "—",
      status: statusMeta.label,
    };
  });
}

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
            { status: { notIn: ["CANCELLED", "REJECTED", "START_REFUND", "END_REFUND"] } },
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
        select: {
          id: true,
          serialNo: true,
          productName: true,
          durationLabel: true,
          startDate: true,
          endDate: true,
          invoiceDate: true,
          gstAmount: true,
          totalAmount: true,
          status: true,
          lead: {
            select: {
              id: true,
              name: true,
              mobile: true,
              alternateMobile: true,
              pan: true,
              dob: true,
              kra: true,
              kraStatus: true,
              kycConsent: true,
              status: true,
              email: true,
              fatherName: true,
              district: true,
              city: true,
              state: true,
            },
          },
          product: { select: { name: true } },
          createdBy: { select: { name: true, manager: { select: { name: true } } } },
          assignedTo: { select: { name: true, manager: { select: { name: true } } } },
          team: { select: { name: true, leader: { select: { name: true } } } },
        },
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

    const effectiveRole = resolveVerifiedPortalRole(sessionUser.role, portalRole);
    const isAdmin = sessionUser.role === "ADMIN";
    const permCtx = isAdmin
      ? null
      : await getUserPermissionContext(sessionUser.id, sessionUser.role);

    const canExportCsv =
      isAdmin ||
      Boolean(
        permCtx?.effective.report.enabled &&
          permCtx?.effective.report.invoice &&
          permCtx?.effective.report.exportCsv
      );

    if (!canExportCsv) {
      return {
        success: false,
        error: "Forbidden: Invoice Report CSV export permission is disabled for your profile.",
      };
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

    const rawInvoices = await prisma.invoice.findMany({
      where,
      orderBy: { invoiceDate: "desc" },
      take: 5000,
      select: {
        id: true,
        serialNo: true,
        productName: true,
        durationLabel: true,
        startDate: true,
        endDate: true,
        invoiceDate: true,
        gstAmount: true,
        totalAmount: true,
        status: true,
        lead: {
          select: {
            id: true,
            name: true,
            mobile: true,
            alternateMobile: true,
            pan: true,
            dob: true,
            kra: true,
            kraStatus: true,
            kycConsent: true,
            status: true,
            email: true,
            fatherName: true,
            district: true,
            city: true,
            state: true,
          },
        },
        product: { select: { name: true } },
        createdBy: { select: { name: true, manager: { select: { name: true } } } },
        assignedTo: { select: { name: true, manager: { select: { name: true } } } },
        team: { select: { name: true, leader: { select: { name: true } } } },
      },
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

    const headers = [
      "S.NO.",
      "DATE PAYMENT",
      "INVOICE NO",
      "INVOICE",
      "CLIENT",
      "MO.NO.",
      "ALTERNET NO.",
      "PAN",
      "DATE OF BIRTH",
      "KRA",
      "KRA STATUS",
      "CLIENT STATUS",
      "MAIL",
      "FATHER/SPOUSE",
      "ADDRESS",
      "CITY",
      "STATE",
      "EXECUTIVE",
      "MANAGER",
      "KYC CONSENT",
      "CGST",
      "SGST",
      "IGST",
      "TOTAL GST",
      "PRODUCT",
      "SERVICE FROM",
      "SERVICE TO",
      "DURATION",
      "PAYMENT MODE",
    ];

    const csvLines = [
      headers.map(escapeCsvCell).join(","),
      ...rows.map((r) =>
        [
          r.sNo,
          r.datePayment,
          r.invoiceNo,
          r.invoiceAmount.toFixed(2),
          r.client,
          r.mobile,
          r.alternateMobile,
          r.pan,
          r.dob,
          r.kra,
          r.kraStatus,
          r.clientStatus,
          r.mail,
          r.fatherSpouse,
          r.address,
          r.city,
          r.state,
          r.executive,
          r.manager,
          r.kycConsent,
          r.cgst.toFixed(2),
          r.sgst.toFixed(2),
          r.igst.toFixed(2),
          r.totalGst.toFixed(2),
          r.product,
          r.serviceFrom,
          r.serviceTo,
          r.duration,
          r.paymentMode,
        ]
          .map(escapeCsvCell)
          .join(",")
      ),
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
