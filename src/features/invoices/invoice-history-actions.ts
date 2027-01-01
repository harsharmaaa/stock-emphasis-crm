"use server";

import {
  requireEmployeeSession,
  handleActionError,
} from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { prisma } from "@/src/lib/prisma";
import { Prisma } from "@prisma/client";
import { getLinkedPaymentMapBySerialAction } from "./actions";

import {
  ALL_INVOICE_STATUS_OPTIONS,
  INVOICE_BASE_STATUS_OPTIONS,
  getInvoiceStatusMeta,
  normalizeInvoiceStatusKey,
  type InvoiceHistoryItem,
  type GetInvoiceHistoryFilterOptions,
  type GetInvoiceHistoryInput,
  type GetInvoiceHistoryResult,
} from "./types";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDisplayDate(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = MONTH_NAMES[date.getMonth()];
  const year = String(date.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

function formatDob(date: Date | null | undefined): string | null {
  if (!date) return null;
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Manager scoping helper
 */
async function getManagerScoping(managerId: string, isAdmin: boolean) {
  if (isAdmin) {
    return { isAdmin: true, allowedUserIds: [], relevantTeamIds: [] };
  }

  const managerUser = await prisma.user.findUnique({
    where: { id: managerId },
    select: {
      teamId: true,
      ledTeams: { select: { id: true, name: true } },
    },
  });

  const ledTeams = managerUser?.ledTeams || [];
  const relevantTeamIds = [
    ...new Set([
      ...ledTeams.map((t) => t.id),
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

  return { isAdmin: false, allowedUserIds, relevantTeamIds };
}

function resolveVerifiedInvoiceHistoryRole(
  verifiedRole: string,
  requestedPortalRole?: "ADMIN" | "MANAGER" | "EMPLOYEE"
): "ADMIN" | "MANAGER" | "EMPLOYEE" {
  if (verifiedRole === "ADMIN") {
    return requestedPortalRole ?? "ADMIN";
  }
  if (verifiedRole === "MANAGER") {
    return requestedPortalRole === "EMPLOYEE" ? "EMPLOYEE" : "MANAGER";
  }
  return "EMPLOYEE";
}

/**
 * Returns dynamic database-backed filter options for Invoice History based on verified user role.
 */
export async function getInvoiceHistoryFiltersAction(portalRole?: "ADMIN" | "MANAGER" | "EMPLOYEE"): Promise<{
  success: boolean;
  filters?: GetInvoiceHistoryFilterOptions;
  error?: string;
}> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const role = resolveVerifiedInvoiceHistoryRole(sessionUser.role, portalRole);
    const userId = sessionUser.id;
    const permCtx =
      sessionUser.role === "ADMIN"
        ? null
        : await getUserPermissionContext(sessionUser.id, sessionUser.role);
    const canManageInvoiceStatus =
      sessionUser.role === "ADMIN" ||
      Boolean(
        permCtx?.effective.invoice.enabled &&
          (permCtx?.effective.invoice.update || permCtx?.effective.invoice.approve)
      );

    let userWhere: Prisma.UserWhereInput = { isActive: true };
    let teamWhere: Prisma.TeamWhereInput = {};

    if (role === "MANAGER") {
      const { allowedUserIds, relevantTeamIds } = await getManagerScoping(userId, false);
      userWhere = { id: { in: allowedUserIds }, isActive: true };
      teamWhere = relevantTeamIds.length > 0 ? { id: { in: relevantTeamIds } } : { id: "__NONE__" };
    } else if (role === "EMPLOYEE") {
      userWhere = { id: userId, isActive: true };
      teamWhere = sessionUser.teamId ? { id: sessionUser.teamId } : { id: "__NONE__" };
    }

    const [scopedUsers, products, teams, profileAgg] = await Promise.all([
      prisma.user.findMany({
        where: userWhere,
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
      prisma.invoice.groupBy({
        by: ["profile"],
        where: { profile: { not: null } },
      }),
    ]);

    const profiles = profileAgg
      .map((p) => p.profile)
      .filter((p): p is string => Boolean(p && p.trim().length > 0));

    const statuses = (
      canManageInvoiceStatus ? ALL_INVOICE_STATUS_OPTIONS : INVOICE_BASE_STATUS_OPTIONS
    ).map((s) => s.label);

    return {
      success: true,
      filters: {
        profiles: Array.from(new Set(profiles)),
        employees: scopedUsers,
        products,
        teams,
        statuses,
      },
    };
  } catch (err) {
    return handleActionError(err, "Failed to load invoice filter options.");
  }
}

/**
 * Returns paginated, filtered, and sorted Invoice History records according to the caller's portal/role.
 */
export async function getInvoiceHistoryAction(
  input: GetInvoiceHistoryInput = {},
  portalRole?: "ADMIN" | "MANAGER" | "EMPLOYEE"
): Promise<GetInvoiceHistoryResult> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const effectiveRole = resolveVerifiedInvoiceHistoryRole(sessionUser.role, portalRole);
    const permCtx =
      sessionUser.role === "ADMIN"
        ? null
        : await getUserPermissionContext(sessionUser.id, sessionUser.role);
    const canViewInvoiceComments =
      sessionUser.role === "ADMIN" ||
      Boolean(permCtx?.effective.invoice.enabled && permCtx?.effective.invoice.viewComments);
    const canViewKyc =
      sessionUser.role === "ADMIN" ||
      Boolean(
        permCtx?.effective.compliance.enabled ||
          permCtx?.effective.payment.approve ||
          permCtx?.effective.invoice.approve
      );
    const canManageInvoiceStatus =
      sessionUser.role === "ADMIN" ||
      Boolean(
        permCtx?.effective.invoice.enabled &&
          (permCtx?.effective.invoice.update || permCtx?.effective.invoice.approve)
      );
    const hasComplianceInvoiceAccess =
      sessionUser.role === "ADMIN" ||
      Boolean(permCtx?.effective.invoice.approve || permCtx?.effective.compliance.enabled);

    const where: Prisma.InvoiceWhereInput = {};

    // 1. Role-based scoping
    if (effectiveRole === "EMPLOYEE" && !hasComplianceInvoiceAccess) {
      where.OR = [
        { createdById: sessionUser.id },
        { assignedToId: sessionUser.id },
        { lead: { allotToId: sessionUser.id } },
      ];
    } else if (effectiveRole === "MANAGER") {
      const { allowedUserIds, relevantTeamIds } = await getManagerScoping(
        sessionUser.id,
        sessionUser.role === "ADMIN"
      );

      where.OR = [
        { createdById: { in: allowedUserIds } },
        { assignedToId: { in: allowedUserIds } },
        ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
      ];
    }
    // ADMIN has full visibility (no forced scope)

    // 2. Profile filter
    if (input.profile && input.profile.trim()) {
      where.profile = input.profile.trim();
    }

    // 3. Employee filter (createdById or assignedToId)
    if (input.employeeId && input.employeeId.trim()) {
      const empId = input.employeeId.trim();
      const empOr = [{ createdById: empId }, { assignedToId: empId }];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: empOr }];
        delete where.OR;
      } else {
        where.OR = empOr;
      }
    }

    // 4. Product filter
    if (input.productId && input.productId.trim()) {
      where.productId = input.productId.trim();
    }

    // 5. Team filter
    if (input.teamId && input.teamId.trim()) {
      where.teamId = input.teamId.trim();
    }

    // 6. Status filter
    if (input.status && input.status.trim()) {
      const normalizedKey = normalizeInvoiceStatusKey(input.status);
      if (normalizedKey) {
        const isExtended = !INVOICE_BASE_STATUS_OPTIONS.some((b) => b.value === normalizedKey);
        where.status =
          !canManageInvoiceStatus && isExtended
            ? "__UNAUTHORIZED_EXTENDED_STATUS__"
            : { equals: normalizedKey, mode: "insensitive" };
      } else {
        where.status = { equals: input.status.trim(), mode: "insensitive" };
      }
    }

    // 7. Date range filter (invoiceDate)
    if (input.fromDate || input.toDate) {
      where.invoiceDate = {};
      if (input.fromDate) {
        const from = new Date(input.fromDate);
        from.setHours(0, 0, 0, 0);
        where.invoiceDate.gte = from;
      }
      if (input.toDate) {
        const to = new Date(input.toDate);
        to.setHours(23, 59, 59, 999);
        where.invoiceDate.lte = to;
      }
    }

    // 8. Search query filter
    if (input.search && input.search.trim()) {
      const query = input.search.trim();
      const searchConditions: Prisma.InvoiceWhereInput[] = [
        { serialNo: { contains: query, mode: "insensitive" } },
        { productName: { contains: query, mode: "insensitive" } },
        { lead: { name: { contains: query, mode: "insensitive" } } },
        { lead: { mobile: { contains: query } } },
        { lead: { email: { contains: query, mode: "insensitive" } } },
        { createdBy: { name: { contains: query, mode: "insensitive" } } },
        { assignedTo: { name: { contains: query, mode: "insensitive" } } },
      ];

      if (where.AND && Array.isArray(where.AND)) {
        where.AND.push({ OR: searchConditions });
      } else if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConditions }];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    // 9. Sorting
    const sortBy = input.sortBy || "invoiceDate";
    const sortOrder = input.sortOrder || "desc";

    let orderBy: Prisma.InvoiceOrderByWithRelationInput = { invoiceDate: sortOrder };

    if (sortBy === "totalAmount") {
      orderBy = { totalAmount: sortOrder };
    } else if (sortBy === "serialNo") {
      orderBy = { serialNo: sortOrder };
    } else if (sortBy === "clientName") {
      orderBy = { lead: { name: sortOrder } };
    } else if (sortBy === "status") {
      orderBy = { status: sortOrder };
    } else if (sortBy === "createdAt") {
      orderBy = { createdAt: sortOrder };
    }

    // 10. Pagination
    const page = Math.max(1, input.page || 1);
    const pageSize = Math.max(1, Math.min(100, input.pageSize || 10));
    const skip = (page - 1) * pageSize;

    const hasExplicitStatusFilter = Boolean(input.status && input.status.trim());
    const revenueWhere: Prisma.InvoiceWhereInput = hasExplicitStatusFilter
      ? where
      : {
          AND: [
            where,
            {
              status: {
                notIn: ["CANCELLED", "REJECTED", "REFUND", "START_REFUND", "END_REFUND"],
              },
            },
          ],
        };

    // Execute queries in parallel
    const [rawInvoices, totalCount, aggregations, pendingCount, approvedCount] = await Promise.all([
      prisma.invoice.findMany({
        where,
        orderBy,
        skip,
        take: pageSize,
        include: {
          lead: {
            select: {
              id: true,
              name: true,
              mobile: true,
              email: true,
              pan: true,
              aadhar: true,
              dob: true,
              state: true,
              gstin: true,
            },
          },
          createdBy: { select: { id: true, name: true } },
          assignedTo: { select: { id: true, name: true } },
          team: { select: { name: true } },
          product: { select: { id: true, name: true } },
        },
      }),
      prisma.invoice.count({ where }),
      prisma.invoice.aggregate({
        where: revenueWhere,
        _sum: { totalAmount: true },
        _count: { leadId: true },
      }),
      prisma.invoice.count({ where: { ...where, status: "PENDING" } }),
      prisma.invoice.count({ where: { ...where, status: "APPROVED" } }),
    ]);

    // Query approval comments / notes for the fetched invoices
    const serials = rawInvoices.map((inv) => inv.serialNo);
    const commentsBySerial: Record<string, string> = {};

    if (canViewInvoiceComments && serials.length > 0) {
      const logs = await prisma.activityLog.findMany({
        where: {
          action: {
            in: [
              "INVOICE_EDITED",
              "INVOICE_GENERATED",
              "INVOICE_APPROVED",
              "INVOICE_REJECTED",
              "UPDATE_INVOICE",
              "APPROVE_PAYMENT",
              "INVOICE_CANCELLED",
            ],
          },
          OR: serials.map((s) => ({ details: { contains: s } })),
        },
        orderBy: { createdAt: "desc" },
        take: 200,
        select: { details: true },
      });

      for (const log of logs) {
        if (!log.details) continue;
        for (const s of serials) {
          if (!commentsBySerial[s] && log.details.includes(s)) {
            const match =
              log.details.match(/Note:\s*"([^"]+)"/i) ||
              log.details.match(/Reason:\s*"([^"]+)"/i) ||
              log.details.match(/Approval Comment:\s*([^|.]+)/i);
            if (match && match[1]?.trim()) {
              commentsBySerial[s] = match[1].trim();
            }
          }
        }
      }
    }

    const paymentBySerial = await getLinkedPaymentMapBySerialAction(serials);

    const invoices: InvoiceHistoryItem[] = rawInvoices.map((inv) => {
      const statusMeta = getInvoiceStatusMeta(inv.status, !canManageInvoiceStatus);
      const displayStatus = statusMeta.label;
      const linkedPmt = paymentBySerial[inv.serialNo];

      return {
        id: inv.id,
        serialNo: inv.serialNo,
        clientName: inv.lead?.name || "Unknown",
        clientMobile: inv.lead?.mobile || "N/A",
        clientEmail: canViewKyc ? inv.lead?.email || null : null,
        leadId: inv.leadId,
        pan: canViewKyc ? inv.lead?.pan || null : null,
        aadhar: canViewKyc ? inv.lead?.aadhar || null : null,
        dob: canViewKyc ? formatDob(inv.lead?.dob) : null,
        clientState: inv.lead?.state || null,
        clientGstin: inv.lead?.gstin || null,
        productName: inv.productName || inv.product?.name || "Advisory Service Package",
        productId: inv.productId || null,
        planType: inv.planType || "Monthly",
        durationLabel: inv.durationLabel || "30 Days",
        startDate: inv.startDate ? formatDisplayDate(inv.startDate) : null,
        endDate: inv.endDate ? formatDisplayDate(inv.endDate) : null,
        invoiceDate: formatDisplayDate(inv.invoiceDate),
        rawInvoiceDate: inv.invoiceDate.toISOString(),
        baseAmount: Number(inv.baseAmount),
        gstAmount: Number(inv.gstAmount),
        totalAmount: Number(inv.totalAmount),
        status: displayStatus,
        mailStatus: inv.mailStatus || "Mail Not Sent",
        comment: canViewInvoiceComments ? commentsBySerial[inv.serialNo] || null : null,
        createdByName: inv.createdBy?.name || "System",
        createdById: inv.createdById,
        assignedToName: inv.assignedTo?.name || null,
        assignedToId: inv.assignedToId || null,
        teamName: inv.team?.name || null,
        profile: inv.profile || null,
        createdAt: inv.createdAt.toISOString(),
        paymentMode: linkedPmt?.paymentMode ?? null,
        discount: linkedPmt?.discount ?? 0,
        adjustment: linkedPmt?.adjustment ?? 0,
        txnCharge: linkedPmt?.txnCharge ?? 0,
      };
    });

    const totalPages = Math.ceil(totalCount / pageSize) || 1;
    const totalAmount = Number(aggregations._sum.totalAmount || 0);
    const uniqueClientCount = aggregations._count.leadId || 0;

    return {
      success: true,
      invoices,
      totalCount,
      totalPages,
      currentPage: page,
      pageSize,
      totalAmount,
      uniqueClientCount,
      pendingCount,
      approvedCount,
    };
  } catch (err) {
    return handleActionError(err, "Failed to load invoice history.");
  }
}
