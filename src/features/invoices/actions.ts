"use server";

import {
  requireAdminSession,
  requireComplianceOrAdminSession,
  requireEmployeeSession,
  requireManagerSession,
  assertNotImpersonating,
  handleActionError,
} from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { verifyLeadAccess } from "@/src/lib/lead-scope-guard";
import { prisma } from "@/src/lib/prisma";
import { Prisma } from "@prisma/client";
import { logActivity } from "@/src/lib/activity-logger";
import { revalidatePath } from "next/cache";
import {
  ALL_INVOICE_STATUS_OPTIONS,
  normalizeInvoiceStatusKey,
} from "./types";

import type {
  AdminApprovalInvoiceItem,
  InvoiceTimelineEvent,
  UpdateInvoiceInput,
  LeadInvoiceItem,
  AdminInvoiceProductOption,
  CreateAdminInvoiceInput,
} from "./types";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDisplayDate(date: Date | null | undefined): string {
  if (!date) return "N/A";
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

function formatLongDate(date: Date | null | undefined): string {
  if (!date) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = MONTH_NAMES[date.getMonth()];
  const year = date.getFullYear();
  return `${day} ${month} ${year}`;
}

interface LinkedPaymentSummary {
  paymentMode: string | null;
  discount: number;
  adjustment: number;
  txnCharge: number;
}

export async function getLinkedPaymentMapBySerialAction(
  serials: string[]
): Promise<Record<string, LinkedPaymentSummary>> {
  await requireEmployeeSession({ redirect: false });
  const map: Record<string, LinkedPaymentSummary> = {};
  const boundedSerials = serials.slice(0, 200);
  if (boundedSerials.length === 0) return map;

  const payments = await prisma.payment.findMany({
    where: { invoiceNumber: { in: boundedSerials } },
    take: 200,
    select: {
      invoiceNumber: true,
      modeName: true,
      amount: true,
      description: true,
      paymentMode: { select: { name: true, charges: true } },
    },
  });

  for (const p of payments) {
    if (!p.invoiceNumber || map[p.invoiceNumber]) continue;
    const paymentMode = p.paymentMode?.name || p.modeName || null;
    const pct = p.paymentMode?.charges || 0;
    const txnCharge =
      pct > 0 ? Math.round(Number(p.amount) * (pct / 100) * 100) / 100 : 0;

    let discount = 0;
    let adjustment = 0;
    if (p.description) {
      const discMatches = [...p.description.matchAll(/Disc:\s*₹\s*([0-9]+(?:\.[0-9]+)?)/gi)];
      for (const m of discMatches) discount += parseFloat(m[1]) || 0;
      const adjMatches = [...p.description.matchAll(/Adj:\s*₹\s*([0-9]+(?:\.[0-9]+)?)/gi)];
      for (const m of adjMatches) adjustment += parseFloat(m[1]) || 0;
    }

    map[p.invoiceNumber] = { paymentMode, discount, adjustment, txnCharge };
  }

  // Fallback for direct Admin-created invoices without a linked Payment record
  const missingSerials = boundedSerials.filter((s) => !map[s]);
  if (missingSerials.length > 0) {
    const genLogs = await prisma.activityLog.findMany({
      where: {
        action: "INVOICE_GENERATED",
        OR: missingSerials.map((s) => ({ details: { contains: s } })),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: { details: true },
    });

    for (const log of genLogs) {
      if (!log.details) continue;
      for (const s of missingSerials) {
        if (!map[s] && log.details.includes(s)) {
          const modeMatch = log.details.match(/PaymentMode:\s*"([^"]+)"/i);
          if (modeMatch && modeMatch[1]?.trim()) {
            map[s] = {
              paymentMode: modeMatch[1].trim(),
              discount: 0,
              adjustment: 0,
              txnCharge: 0,
            };
          }
        }
      }
    }
  }

  return map;
}

function formatDateTime(date: Date): string {
  const day = String(date.getDate()).padStart(2, "0");
  const month = MONTH_NAMES[date.getMonth()];
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const mins = String(date.getMinutes()).padStart(2, "0");
  return `${day} ${month} ${year}, ${hours}:${mins}`;
}

/**
 * Loads pending and reviewable invoices for Admin & Compliance Officer queue.
 */
export async function getAdminApprovalInvoicesAction(params?: {
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  success: boolean;
  invoices?: AdminApprovalInvoiceItem[];
  pendingCount?: number;
  approvedCount?: number;
  cancelledCount?: number;
  totalCount?: number;
  totalPages?: number;
  currentPage?: number;
  pageSize?: number;
  error?: string;
}> {
  try {
    await requireComplianceOrAdminSession({ redirect: false });

    const statusFilter = params?.status?.trim().toUpperCase() || "PENDING";
    const where: Prisma.InvoiceWhereInput = {};

    if (statusFilter !== "ALL") {
      where.status = statusFilter;
    }

    if (params?.search && params.search.trim()) {
      const q = params.search.trim();
      where.OR = [
        { serialNo: { contains: q, mode: "insensitive" } },
        { productName: { contains: q, mode: "insensitive" } },
        { lead: { name: { contains: q, mode: "insensitive" } } },
        { lead: { mobile: { contains: q } } },
        { lead: { email: { contains: q, mode: "insensitive" } } },
        { createdBy: { name: { contains: q, mode: "insensitive" } } },
        { assignedTo: { name: { contains: q, mode: "insensitive" } } },
      ];
    }

    const page = Math.max(1, params?.page || 1);
    const pageSize = Math.max(1, Math.min(100, params?.pageSize || 10));
    const skip = (page - 1) * pageSize;

    const [invoices, totalCount, pendingCount, approvedCount, cancelledCount] = await Promise.all([
      prisma.invoice.findMany({
        where,
        orderBy: { createdAt: "desc" },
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
          createdBy: { select: { name: true } },
          assignedTo: { select: { name: true } },
          team: { select: { name: true } },
          product: { select: { id: true, name: true } },
        },
      }),
      prisma.invoice.count({ where }),
      prisma.invoice.count({ where: { status: "PENDING" } }),
      prisma.invoice.count({ where: { status: "APPROVED" } }),
      prisma.invoice.count({ where: { status: "CANCELLED" } }),
    ]);

    const serials = invoices.map((inv) => inv.serialNo);
    const commentsBySerial: Record<string, string> = {};

    if (serials.length > 0) {
      const logs = await prisma.activityLog.findMany({
        where: {
          action: { in: ["INVOICE_APPROVED", "UPDATE_INVOICE", "APPROVE_PAYMENT", "INVOICE_CANCELLED"] },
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

    const items: AdminApprovalInvoiceItem[] = invoices.map((inv) => {
      const rawStatus = (inv.status || "PENDING").toUpperCase();
      const status =
        rawStatus === "APPROVED"
          ? "Approved"
          : rawStatus === "CANCELLED"
            ? "Cancelled"
            : "Pending";
      const linkedPmt = paymentBySerial[inv.serialNo];

      return {
        id: inv.id,
        serialNo: inv.serialNo,
        leadId: inv.leadId,
        clientName: inv.lead?.name || "Unknown Client",
        clientMobile: inv.lead?.mobile || "N/A",
        clientEmail: inv.lead?.email || null,
        pan: inv.lead?.pan || null,
        aadhar: inv.lead?.aadhar || null,
        dob: formatDob(inv.lead?.dob),
        clientState: inv.lead?.state || null,
        clientGstin: inv.lead?.gstin || null,
        comment: commentsBySerial[inv.serialNo] || null,
        productName: inv.productName || inv.product?.name || "Advisory Service Package",
        productId: inv.productId || null,
        planType: inv.planType || "Monthly",
        durationLabel: inv.durationLabel || "30 Days",
        startDate: inv.startDate ? formatDisplayDate(inv.startDate) : null,
        endDate: inv.endDate ? formatDisplayDate(inv.endDate) : null,
        invoiceDate: formatDisplayDate(inv.invoiceDate),
        baseAmount: Number(inv.baseAmount),
        gstAmount: Number(inv.gstAmount),
        totalAmount: Number(inv.totalAmount),
        status,
        mailStatus: inv.mailStatus,
        createdByName: inv.createdBy?.name || "System",
        assignedToName: inv.assignedTo?.name || null,
        teamName: inv.team?.name || null,
        createdAt: inv.createdAt.toISOString(),
        paymentMode: linkedPmt?.paymentMode ?? null,
        discount: linkedPmt?.discount ?? 0,
        adjustment: linkedPmt?.adjustment ?? 0,
        txnCharge: linkedPmt?.txnCharge ?? 0,
      };
    });

    return {
      success: true,
      invoices: items,
      pendingCount,
      approvedCount,
      cancelledCount,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize) || 1,
      currentPage: page,
      pageSize,
    };
  } catch (err) {
    return handleActionError(err, "Failed to load approval invoices.");
  }
}

/**
 * Returns pending invoice count for navigation badge.
 */
export async function getPendingInvoicesCountAction(): Promise<{
  success: boolean;
  count?: number;
  error?: string;
}> {
  try {
    const session = await requireComplianceOrAdminSession({ redirect: false });
    if (!session) return { success: true, count: 0 };

    const count = await prisma.invoice.count({
      where: { status: "PENDING" },
    });

    return { success: true, count };
  } catch {
    return { success: true, count: 0 };
  }
}

/**
 * Approves a single invoice.
 */
export async function approveInvoiceAction({
  invoiceId,
  comment,
}: {
  invoiceId: string;
  comment?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const sessionUser = await requireComplianceOrAdminSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(sessionUser.id, sessionUser.role);
    if (!permCtx.bypassAll && !permCtx.effective.invoice.approve) {
      return { success: false, error: "Forbidden: Invoice approval permission is disabled for your profile." };
    }

    if (!invoiceId) {
      return { success: false, error: "Invoice ID is required." };
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        lead: { select: { id: true, name: true, mobile: true } },
      },
    });

    if (!invoice) {
      return { success: false, error: "Invoice not found." };
    }

    if (invoice.status === "APPROVED") {
      return { success: false, error: "Invoice has already been approved." };
    }

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: "APPROVED",
        updatedAt: new Date(),
      },
    });

    // Log Activity & Timeline event
    const commentNote = comment?.trim() ? ` Note: "${comment.trim()}".` : "";
    await logActivity({
      action: "INVOICE_APPROVED",
      details: `[Invoice: ${invoice.serialNo}] Approved by ${sessionUser.name} (${sessionUser.role}) for client "${invoice.lead?.name || "Client"}" (${invoice.lead?.mobile || "N/A"}). Amount: ₹${Number(invoice.totalAmount).toLocaleString("en-IN")}.${commentNote}`,
      actorId: sessionUser.id,
      targetTeamId: invoice.teamId || undefined,
    });

    revalidatePath("/admin/approvals/invoices");
    revalidatePath("/admin/history/invoices");
    revalidatePath("/manager/history/invoices");
    revalidatePath("/employee/invoices");

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to approve invoice.");
  }
}

/**
 * Rejects or cancels an invoice.
 */
export async function rejectInvoiceAction({
  invoiceId,
  reason,
}: {
  invoiceId: string;
  reason?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const sessionUser = await requireComplianceOrAdminSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(sessionUser.id, sessionUser.role);
    if (!permCtx.bypassAll && !permCtx.effective.invoice.approve) {
      return { success: false, error: "Forbidden: Invoice approval permission is disabled for your profile." };
    }

    if (!invoiceId) {
      return { success: false, error: "Invoice ID is required." };
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        lead: { select: { id: true, name: true, mobile: true } },
      },
    });

    if (!invoice) {
      return { success: false, error: "Invoice not found." };
    }

    if (invoice.status === "CANCELLED") {
      return { success: false, error: "Invoice has already been cancelled." };
    }

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: "CANCELLED",
        updatedAt: new Date(),
      },
    });

    const reasonNote = reason?.trim() ? ` Reason: "${reason.trim()}".` : " Reason: Unspecified.";
    await logActivity({
      action: "INVOICE_CANCELLED",
      details: `[Invoice: ${invoice.serialNo}] Cancelled/Rejected by ${sessionUser.name} (${sessionUser.role}) for client "${invoice.lead?.name || "Client"}".${reasonNote}`,
      actorId: sessionUser.id,
      targetTeamId: invoice.teamId || undefined,
    });

    revalidatePath("/admin/approvals/invoices");
    revalidatePath("/admin/history/invoices");
    revalidatePath("/manager/history/invoices");
    revalidatePath("/employee/invoices");

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to reject invoice.");
  }
}

/**
 * Batch approve multiple invoices.
 */
export async function batchApproveInvoicesAction(
  items: { invoiceId: string; comment?: string }[]
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    const sessionUser = await requireComplianceOrAdminSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) return { success: false, error: impersonationErr };

    if (!items || items.length === 0) {
      return { success: false, error: "No invoices selected." };
    }

    let successCount = 0;
    for (const item of items) {
      const res = await approveInvoiceAction({
        invoiceId: item.invoiceId,
        comment: item.comment,
      });
      if (res.success) successCount++;
    }

    return { success: true, count: successCount };
  } catch (err) {
    return handleActionError(err, "Failed to batch approve invoices.");
  }
}

/**
 * Batch reject multiple invoices.
 */
export async function batchRejectInvoicesAction(
  items: { invoiceId: string; reason?: string }[]
): Promise<{ success: boolean; count?: number; error?: string }> {
  try {
    const sessionUser = await requireComplianceOrAdminSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) return { success: false, error: impersonationErr };

    if (!items || items.length === 0) {
      return { success: false, error: "No invoices selected." };
    }

    let successCount = 0;
    for (const item of items) {
      const res = await rejectInvoiceAction({
        invoiceId: item.invoiceId,
        reason: item.reason,
      });
      if (res.success) successCount++;
    }

    return { success: true, count: successCount };
  } catch (err) {
    return handleActionError(err, "Failed to batch reject invoices.");
  }
}

/**
 * Updates an invoice (product, plan, duration, dates, amount with 18% GST recalculation, notes).
 */
export async function updateInvoiceAction(
  input: UpdateInvoiceInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) {
      return { success: false, error: impersonationErr };
    }

    const isAdmin = sessionUser.role === "ADMIN";
    const permCtx = isAdmin
      ? null
      : await getUserPermissionContext(sessionUser.id, sessionUser.role);
    if (
      permCtx &&
      !permCtx.bypassAll &&
      (!permCtx.effective.invoice.enabled || !permCtx.effective.invoice.update)
    ) {
      return { success: false, error: "Forbidden: Invoice update permission is disabled for your profile." };
    }

    if (!input.invoiceId) {
      return { success: false, error: "Invoice ID is required." };
    }

    const existing = await prisma.invoice.findUnique({
      where: { id: input.invoiceId },
      include: {
        lead: { select: { id: true, name: true, mobile: true } },
      },
    });

    if (!existing) {
      return { success: false, error: "Invoice not found." };
    }

    // Enforce scope boundaries for non-admin editors
    if (sessionUser.role === "MANAGER") {
      const managerUser = await prisma.user.findUnique({
        where: { id: sessionUser.id },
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
            { managerId: sessionUser.id },
            ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const allowedUserIds = new Set([sessionUser.id, ...subordinates.map((s) => s.id)]);
      const inManagerScope =
        allowedUserIds.has(existing.createdById) ||
        (existing.assignedToId ? allowedUserIds.has(existing.assignedToId) : false) ||
        (existing.teamId ? relevantTeamIds.includes(existing.teamId) : false);

      if (!inManagerScope) {
        return { success: false, error: "Forbidden: You do not have access to edit this invoice." };
      }
    } else if (
      sessionUser.role === "EMPLOYEE" &&
      !permCtx?.effective.invoice.approve &&
      !permCtx?.effective.compliance.enabled
    ) {
      const inEmployeeScope =
        existing.createdById === sessionUser.id ||
        existing.assignedToId === sessionUser.id;

      if (!inEmployeeScope) {
        return { success: false, error: "Forbidden: You can only edit invoices within your own scope." };
      }
    }

    const updates: Prisma.InvoiceUpdateInput = {
      updatedAt: new Date(),
    };

    const diffs: string[] = [];

    if (input.productName !== undefined && input.productName.trim() !== (existing.productName || "")) {
      updates.productName = input.productName.trim();
      diffs.push(`Product: "${existing.productName}" -> "${input.productName.trim()}"`);
    }

    if (input.productId !== undefined && input.productId !== existing.productId) {
      updates.product = input.productId ? { connect: { id: input.productId } } : { disconnect: true };
    }

    if (input.planType !== undefined && input.planType.trim() !== (existing.planType || "")) {
      updates.planType = input.planType.trim();
      diffs.push(`Plan: "${existing.planType}" -> "${input.planType.trim()}"`);
    }

    if (input.durationLabel !== undefined && input.durationLabel.trim() !== (existing.durationLabel || "")) {
      updates.durationLabel = input.durationLabel.trim();
      diffs.push(`Duration: "${existing.durationLabel}" -> "${input.durationLabel.trim()}"`);
    }

    if (input.startDate) {
      const start = new Date(input.startDate);
      if (!isNaN(start.getTime())) {
        updates.startDate = start;
        diffs.push(`Start Date: ${formatDisplayDate(start)}`);
      }
    }

    if (input.endDate) {
      const end = new Date(input.endDate);
      if (!isNaN(end.getTime())) {
        updates.endDate = end;
        diffs.push(`End Date: ${formatDisplayDate(end)}`);
      }
    }

    if (input.totalAmount !== undefined && input.totalAmount > 0) {
      const totalAmount = Number(input.totalAmount);
      // Inclusive 18% GST math
      const baseAmount = Math.round(((totalAmount * 100) / 118) * 100) / 100;
      const gstAmount = Math.round((totalAmount - baseAmount) * 100) / 100;

      updates.totalAmount = new Prisma.Decimal(totalAmount.toFixed(2));
      updates.baseAmount = new Prisma.Decimal(baseAmount.toFixed(2));
      updates.gstAmount = new Prisma.Decimal(gstAmount.toFixed(2));

      diffs.push(`Total Amount: ₹${Number(existing.totalAmount)} -> ₹${totalAmount} (Base: ₹${baseAmount}, GST: ₹${gstAmount})`);
    }

    if (input.gstType) {
      diffs.push(`Tax Scheme: "${input.gstType === "CGST_SGST" ? "CGST (9%) + SGST (9%)" : "IGST (18%)"}"`);
    }

    await prisma.invoice.update({
      where: { id: input.invoiceId },
      data: updates,
    });

    const diffSummary = diffs.length > 0 ? diffs.join(", ") : "Minor details updated";
    const sanitizedNotes = input.notes?.trim()
      ? input.notes.trim().replace(/"/g, "'").replace(/\s+/g, " ")
      : "";
    const notesStr = sanitizedNotes ? ` Note: "${sanitizedNotes}"` : "";

    await logActivity({
      action: "INVOICE_EDITED",
      details: `[Invoice: ${existing.serialNo}] Edited by ${sessionUser.name} (${sessionUser.role}). [${diffSummary}].${notesStr}`,
      actorId: sessionUser.id,
      targetTeamId: existing.teamId || undefined,
    });

    revalidatePath("/admin/approvals/invoices");
    revalidatePath("/admin/history/invoices");
    revalidatePath("/manager/history/invoices");
    revalidatePath("/employee/invoices");

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to update invoice.");
  }
}

/**
 * Updates an invoice's workflow status (inline or modal) with strict RBAC, View-As, and scope checks.
 */
export async function updateInvoiceStatusAction(input: {
  invoiceId: string;
  status: string;
}): Promise<{ success: boolean; status?: string; label?: string; error?: string }> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) {
      return { success: false, error: impersonationErr };
    }

    const isAdmin = sessionUser.role === "ADMIN";
    const permCtx = isAdmin
      ? null
      : await getUserPermissionContext(sessionUser.id, sessionUser.role);
    const canManageStatus =
      isAdmin ||
      Boolean(
        permCtx?.bypassAll ||
        (permCtx?.effective.invoice.enabled &&
          (permCtx.effective.invoice.update || permCtx.effective.invoice.approve))
      );

    if (!canManageStatus) {
      return {
        success: false,
        error: "Forbidden: Invoice status update permission is disabled for your profile.",
      };
    }

    const invoiceId = typeof input.invoiceId === "string" ? input.invoiceId.trim() : "";
    if (!invoiceId) {
      return { success: false, error: "Invoice ID is required." };
    }

    const normalizedKey = normalizeInvoiceStatusKey(input.status);
    const matchedOpt = ALL_INVOICE_STATUS_OPTIONS.find((o) => o.value === normalizedKey);
    if (!normalizedKey || !matchedOpt) {
      return { success: false, error: "Invalid invoice status selected." };
    }

    if (matchedOpt.isExtended && !canManageStatus) {
      return {
        success: false,
        error: "Forbidden: Extended invoice statuses require update or approve permission.",
      };
    }

    const existing = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        lead: { select: { id: true, name: true, mobile: true } },
      },
    });

    if (!existing) {
      return { success: false, error: "Invoice not found." };
    }

    if (sessionUser.role === "MANAGER") {
      const managerUser = await prisma.user.findUnique({
        where: { id: sessionUser.id },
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
            { managerId: sessionUser.id },
            ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const allowedUserIds = new Set([sessionUser.id, ...subordinates.map((s) => s.id)]);
      const inManagerScope =
        allowedUserIds.has(existing.createdById) ||
        (existing.assignedToId ? allowedUserIds.has(existing.assignedToId) : false) ||
        (existing.teamId ? relevantTeamIds.includes(existing.teamId) : false);

      if (!inManagerScope) {
        return { success: false, error: "Forbidden: You do not have access to update this invoice." };
      }
    } else if (
      sessionUser.role === "EMPLOYEE" &&
      !permCtx?.effective.invoice.approve &&
      !permCtx?.effective.compliance.enabled
    ) {
      const inEmployeeScope =
        existing.createdById === sessionUser.id ||
        existing.assignedToId === sessionUser.id;

      if (!inEmployeeScope) {
        return { success: false, error: "Forbidden: You can only update invoices within your own scope." };
      }
    }

    await prisma.invoice.update({
      where: { id: invoiceId },
      data: {
        status: normalizedKey,
        updatedAt: new Date(),
      },
    });

    await logActivity({
      action: "INVOICE_STATUS_UPDATED",
      details: `[Invoice: ${existing.serialNo}] Status changed from "${existing.status}" to "${matchedOpt.label}" by ${sessionUser.name} (${sessionUser.role}) for "${existing.lead?.name || "Client"}".`,
      actorId: sessionUser.id,
      targetTeamId: existing.teamId || undefined,
    });

    revalidatePath("/admin/history/invoices");
    revalidatePath("/manager/history/invoices");
    revalidatePath("/employee/invoices");
    revalidatePath("/admin/approvals/invoices");
    revalidatePath("/admin/leads");

    return { success: true, status: normalizedKey, label: matchedOpt.label };
  } catch (err) {
    return handleActionError(err, "Failed to update invoice status.");
  }
}

/**
 * Returns structured timeline events for an invoice.
 * Gathers events from ActivityLog, linked Payment, and Invoice itself.
 */
export async function getInvoiceTimelineAction({
  invoiceId,
  serialNo,
}: {
  invoiceId: string;
  serialNo?: string;
}): Promise<{
  success: boolean;
  timeline?: InvoiceTimelineEvent[];
  latestNote?: string | null;
  error?: string;
}> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        createdBy: { select: { name: true, role: true } },
        lead: {
          select: {
            id: true,
            name: true,
            allotToId: true,
            payments: {
              where: serialNo ? { invoiceNumber: serialNo } : undefined,
              orderBy: { createdAt: "asc" },
              include: { createdBy: { select: { name: true, role: true } } },
            },
          },
        },
      },
    });

    if (!invoice) {
      return { success: false, error: "Invoice not found." };
    }

    if (
      sessionUser.role === "EMPLOYEE" &&
      invoice.createdById !== sessionUser.id &&
      invoice.assignedToId !== sessionUser.id &&
      invoice.lead?.allotToId !== sessionUser.id
    ) {
      return { success: false, error: "Forbidden: You do not have access to this invoice timeline." };
    }

    if (sessionUser.role === "MANAGER") {
      const managerUser = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: { teamId: true, ledTeams: { select: { id: true } } },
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
            { managerId: sessionUser.id },
            ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const allowedUserIds = new Set([sessionUser.id, ...subordinates.map((s) => s.id)]);
      const inManagerScope =
        allowedUserIds.has(invoice.createdById) ||
        (invoice.assignedToId ? allowedUserIds.has(invoice.assignedToId) : false) ||
        (invoice.teamId ? relevantTeamIds.includes(invoice.teamId) : false) ||
        (invoice.lead?.allotToId ? allowedUserIds.has(invoice.lead.allotToId) : false);

      if (!inManagerScope) {
        return { success: false, error: "Forbidden: You do not have access to this invoice timeline." };
      }
    }

    const permCtx =
      sessionUser.role === "ADMIN"
        ? null
        : await getUserPermissionContext(sessionUser.id, sessionUser.role);
    const canViewInvoiceComments =
      sessionUser.role === "ADMIN" ||
      Boolean(permCtx?.effective.invoice.enabled && permCtx?.effective.invoice.viewComments);

    const sNo = invoice.serialNo;

    // Search activity logs mentioning this invoice serialNo or leadId
    const activityLogs = await prisma.activityLog.findMany({
      where: {
        OR: [
          { details: { contains: sNo } },
          { details: { contains: `[Invoice: ${sNo}]` } },
        ],
      },
      orderBy: { createdAt: "asc" },
      take: 100,
      include: {
        actor: { select: { name: true, role: true } },
      },
    });

    const events: InvoiceTimelineEvent[] = [];

    // 1. Linked Payment raised event (if available)
    const linkedPayment = invoice.lead?.payments[0];
    if (linkedPayment) {
      events.push({
        id: `payment-raised-${linkedPayment.id}`,
        action: "CREATE_PAYMENT",
        label: "Payment Raised",
        timestamp: linkedPayment.createdAt.toISOString(),
        displayTime: formatDateTime(linkedPayment.createdAt),
        actorName: linkedPayment.createdBy?.name || "Employee",
        actorRole: linkedPayment.createdBy?.role || "EMPLOYEE",
        notes: `Payment of ₹${Number(linkedPayment.amount).toLocaleString("en-IN")} submitted via ${linkedPayment.modeName || "Payment Mode"}. Status: ${linkedPayment.status}`,
        badgeColor: "blue",
      });
    }

    // 2. Invoice Created / Payment Approved event
    events.push({
      id: `invoice-created-${invoice.id}`,
      action: "INVOICE_GENERATED",
      label: "Invoice Generated",
      timestamp: invoice.createdAt.toISOString(),
      displayTime: formatDateTime(invoice.createdAt),
      actorName: invoice.createdBy?.name || "System",
      actorRole: invoice.createdBy?.role || "ADMIN",
      notes: `Invoice ${invoice.serialNo} generated for ₹${Number(invoice.totalAmount).toLocaleString("en-IN")}. Initial Status: ${invoice.status}`,
      badgeColor: invoice.status === "APPROVED" ? "emerald" : "amber",
    });

    // 3. Activity log events
    for (const log of activityLogs) {
      let label = "Invoice Activity";
      let badgeColor: InvoiceTimelineEvent["badgeColor"] = "slate";

      switch (log.action) {
        case "INVOICE_APPROVED":
          label = "Invoice Approved";
          badgeColor = "emerald";
          break;
        case "INVOICE_CANCELLED":
          label = "Invoice Cancelled";
          badgeColor = "rose";
          break;
        case "INVOICE_EDITED":
          label = "Invoice Edited";
          badgeColor = "amber";
          break;
        case "INVOICE_PRINTED":
          label = "Tax Invoice Printed / PDF Exported";
          badgeColor = "blue";
          break;
        default:
          label = log.action.replace(/_/g, " ");
          badgeColor = "slate";
          break;
      }

      const rawDetails = log.details || undefined;
      const maskedDetails =
        !canViewInvoiceComments && rawDetails
          ? rawDetails
            .replace(/\s*(?:Note|Reason):\s*"[^"]*"\.?/gi, "")
            .replace(/\s*\|\s*Approval Comment:.*$/i, "")
            .trim()
          : rawDetails;

      events.push({
        id: log.id,
        action: log.action,
        label,
        timestamp: log.createdAt.toISOString(),
        displayTime: formatDateTime(log.createdAt),
        actorName: log.actor?.name || "System",
        actorRole: log.actor?.role || "ADMIN",
        notes: maskedDetails,
        badgeColor,
      });
    }

    // Sort all events chronologically
    events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    // Extract the latest recorded note or reason from activity logs (only when permitted)
    let latestNote: string | null = null;
    if (canViewInvoiceComments) {
      for (let i = events.length - 1; i >= 0; i--) {
        const ev = events[i];
        if (ev.notes) {
          const noteMatch = ev.notes.match(/Note:\s*"([^"]+)"/i) || ev.notes.match(/Reason:\s*"([^"]+)"/i);
          if (noteMatch && noteMatch[1]) {
            latestNote = noteMatch[1];
            break;
          }
        }
      }
    }

    return { success: true, timeline: events, latestNote };
  } catch (err) {
    return handleActionError(err, "Failed to load invoice timeline.");
  }
}

/**
 * Logs print / PDF download event for an invoice.
 */
export async function logInvoicePrintAction({
  serialNo,
}: {
  invoiceId?: string;
  serialNo: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    let sessionUser: { id: string; name: string; role: string } | null = null;
    try {
      sessionUser = await requireComplianceOrAdminSession({ redirect: false });
    } catch {
      try {
        sessionUser = await requireManagerSession({ redirect: false });
      } catch {
        sessionUser = await requireEmployeeSession({ redirect: false });
      }
    }

    if (!sessionUser) {
      return { success: false, error: "Unauthorized." };
    }

    const permCtx = await getUserPermissionContext(
      sessionUser.id,
      sessionUser.role as "ADMIN" | "MANAGER" | "EMPLOYEE"
    );
    if (
      !permCtx.bypassAll &&
      (!permCtx.effective.invoice.enabled || !permCtx.effective.invoice.download)
    ) {
      return { success: false, error: "Forbidden: Invoice download/print permission is disabled for your profile." };
    }

    const cleanSerial = typeof serialNo === "string" ? serialNo.trim() : "";
    if (!cleanSerial) {
      return { success: false, error: "Invoice serial number is required." };
    }

    if (sessionUser.role !== "ADMIN") {
      const invoice = await prisma.invoice.findUnique({
        where: { serialNo: cleanSerial },
        select: { id: true, leadId: true, createdById: true, assignedToId: true },
      });

      if (!invoice) {
        return { success: false, error: "Invoice not found." };
      }

      const isDirectOwner =
        invoice.createdById === sessionUser.id ||
        invoice.assignedToId === sessionUser.id;

      if (!isDirectOwner) {
        const access = await verifyLeadAccess(
          {
            id: sessionUser.id,
            role: sessionUser.role as "ADMIN" | "MANAGER" | "EMPLOYEE",
          },
          invoice.leadId
        );
        if (!access.ok) {
          return { success: false, error: "Forbidden: You do not have access to this invoice." };
        }
      }
    }

    await logActivity({
      action: "INVOICE_PRINTED",
      details: `[Invoice: ${cleanSerial}] Tax Invoice was viewed, printed, or downloaded as PDF by ${sessionUser.name} (${sessionUser.role}).`,
      actorId: sessionUser.id,
    });

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to log print action.");
  }
}

/**
 * Fetches available products for invoice editing.
 */
export async function getInvoiceProductsAction(): Promise<{
  success: boolean;
  products?: { id: string; name: string }[];
  error?: string;
}> {
  try {
    await requireEmployeeSession({ redirect: false });
    const products = await prisma.product.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });

    return { success: true, products };
  } catch (err) {
    return handleActionError(err, "Failed to load products.");
  }
}

/**
 * Returns all invoices for a specific lead, ordered by invoice date desc.
 * Used by the Employee Lead history view (Image 3: FormLeadViewInvoiceAllInvoiceOfHislead.png).
 */
export async function getLeadInvoicesAction(
  leadId: string
): Promise<{ success: boolean; invoices?: LeadInvoiceItem[]; error?: string }> {
  try {
    const sessionUser = await requireEmployeeSession({ redirect: false });
    const permCtx = await getUserPermissionContext(sessionUser.id, sessionUser.role);
    if (!permCtx.bypassAll && !permCtx.effective.invoice.enabled) {
      return { success: false, error: "Forbidden: Invoice permission is disabled for your profile." };
    }

    const cleanLeadId = typeof leadId === "string" ? leadId.trim() : "";
    const access = await verifyLeadAccess(sessionUser, cleanLeadId);
    if (!access.ok) {
      return { success: false, error: access.error };
    }

    const invoices = await prisma.invoice.findMany({
      where: { leadId: cleanLeadId },
      orderBy: { invoiceDate: "desc" },
      take: 200,
      include: {
        lead: {
          select: {
            name: true,
            mobile: true,
            email: true,
            pan: true,
            dob: true,
            state: true,
            gstin: true,
          },
        },
        product: { select: { name: true, monthlyPrice: true } },
        createdBy: { select: { name: true } },
        assignedTo: { select: { name: true } },
        team: { select: { name: true } },
      },
    });

    const now = new Date();
    const serials = invoices.map((inv) => inv.serialNo);
    const paymentBySerial = await getLinkedPaymentMapBySerialAction(serials);

    const items: LeadInvoiceItem[] = invoices.map((inv) => {
      const baseAmount = Number(inv.baseAmount) || 0;
      const gstAmount = Number(inv.gstAmount) || 0;
      const totalAmount = Number(inv.totalAmount) || 0;
      const prodPrice = Number(inv.product?.monthlyPrice) || (baseAmount > 0 ? baseAmount : totalAmount);
      const packPrice = Math.max(prodPrice, totalAmount);
      const linkedPmt = paymentBySerial[inv.serialNo];
      const discount = linkedPmt ? linkedPmt.discount : Math.max(0, packPrice - totalAmount);
      const adjustment = linkedPmt?.adjustment ?? 0;
      const paymentMode = linkedPmt?.paymentMode ?? null;
      const txnCharge = linkedPmt?.txnCharge ?? 0;

      let displayStatus = inv.status || "Approved";
      if (inv.endDate && new Date(inv.endDate) < now) {
        displayStatus = "Expire";
      } else if (displayStatus.toUpperCase() === "APPROVED") {
        displayStatus = "Approved";
      }

      const formattedInvoiceDate = formatLongDate(inv.invoiceDate);
      const formattedStartDate = inv.startDate ? formatLongDate(inv.startDate) : "—";
      const formattedEndDate = inv.endDate ? formatLongDate(inv.endDate) : "—";

      let computedDuration = inv.durationLabel;
      if (!computedDuration && inv.startDate && inv.endDate) {
        const diffMs = new Date(inv.endDate).getTime() - new Date(inv.startDate).getTime();
        const diffDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
        computedDuration = `${diffDays} Days`;
      }

      return {
        id: inv.id,
        serialNo: inv.serialNo,
        leadId: inv.leadId,
        productName: inv.productName || inv.product?.name || "Service Plan",
        planType: inv.planType || "Monthly",
        packPrice,
        discount,
        paidAmount: totalAmount,
        gstAmount,
        txnCharge,
        durationLabel: computedDuration || "—",
        startDate: formattedStartDate,
        endDate: formattedEndDate,
        invoiceDate: formattedInvoiceDate,
        status: displayStatus,
        viewInvoiceData: {
          id: inv.id,
          serialNo: inv.serialNo,
          clientName: inv.lead?.name || "Client",
          clientMobile: inv.lead?.mobile || "",
          clientEmail: inv.lead?.email || null,
          pan: inv.lead?.pan || null,
          dob: inv.lead?.dob ? formatDob(inv.lead.dob) : null,
          clientState: inv.lead?.state || null,
          clientGstin: inv.lead?.gstin || null,
          productName: inv.productName || inv.product?.name || "Service Plan",
          planType: inv.planType || "Monthly",
          durationLabel: computedDuration || "—",
          startDate: formattedStartDate,
          endDate: formattedEndDate,
          invoiceDate: formattedInvoiceDate,
          baseAmount,
          gstAmount,
          totalAmount,
          status: inv.status,
          mailStatus: inv.mailStatus,
          createdByName: inv.createdBy?.name || "Staff",
          assignedToName: inv.assignedTo?.name || null,
          teamName: inv.team?.name || null,
          paymentMode,
          discount,
          adjustment,
          txnCharge,
        },
      };
    });

    return { success: true, invoices: items };
  } catch (err) {
    return handleActionError(err, "Failed to load lead invoices.");
  }
}

/**
 * Fetches active products with pack prices for Admin direct invoice creation.
 */
export async function getAdminInvoiceFormOptionsAction(): Promise<{
  success: boolean;
  products?: AdminInvoiceProductOption[];
  paymentModes?: { id: string; name: string; charges: number }[];
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    const [rawProducts, rawModes] = await Promise.all([
      prisma.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          monthlyPrice: true,
          quarterlyPrice: true,
          halfYearlyPrice: true,
          yearlyPrice: true,
        },
        orderBy: { name: "asc" },
      }),
      prisma.paymentMode.findMany({
        where: { isActive: true },
        select: { id: true, name: true, charges: true },
        orderBy: { name: "asc" },
      }),
    ]);

    const products: AdminInvoiceProductOption[] = rawProducts.map((p) => ({
      id: p.id,
      name: p.name,
      monthlyPrice: p.monthlyPrice !== null ? Number(p.monthlyPrice) : null,
      quarterlyPrice: p.quarterlyPrice !== null ? Number(p.quarterlyPrice) : null,
      halfYearlyPrice: p.halfYearlyPrice !== null ? Number(p.halfYearlyPrice) : null,
      yearlyPrice: p.yearlyPrice !== null ? Number(p.yearlyPrice) : null,
    }));

    return { success: true, products, paymentModes: rawModes };
  } catch (err) {
    return handleActionError(err, "Failed to load invoice product options.");
  }
}

async function generateNextInvoiceSerialNo(): Promise<string> {
  const latestInvoices = await prisma.invoice.findMany({
    select: { serialNo: true },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  let highestNum = 1000;
  for (const inv of latestInvoices) {
    const match = inv.serialNo.match(/Inv-(\d+)/i);
    if (match && match[1]) {
      const n = parseInt(match[1], 10);
      if (!isNaN(n) && n > highestNum) {
        highestNum = n;
      }
    }
  }

  if (highestNum === 1000) {
    const totalCount = await prisma.invoice.count();
    highestNum = Math.max(1000, 1000 + totalCount);
  }

  let nextSerial = `Inv-${highestNum + 1}`;
  let attempt = 1;
  while (attempt < 10) {
    const exists = await prisma.invoice.findUnique({
      where: { serialNo: nextSerial },
      select: { id: true },
    });
    if (!exists) break;
    highestNum++;
    nextSerial = `Inv-${highestNum + 1}`;
    attempt++;
  }

  return nextSerial;
}

/**
 * Creates a new invoice directly for a lead (Admin Leads List "+" action).
 */
export async function createAdminInvoiceAction(
  input: CreateAdminInvoiceInput
): Promise<{ success: boolean; serialNo?: string; error?: string }> {
  try {
    const sessionUser = await requireAdminSession({ redirect: false });

    const leadId = input.leadId?.trim();
    if (!leadId) {
      return { success: false, error: "Lead ID is required." };
    }

    const totalAmount = Number(input.totalAmount);
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      return { success: false, error: "Total amount must be greater than zero." };
    }

    if (!input.invoiceDate) {
      return { success: false, error: "Invoice date is required." };
    }

    const parsedInvoiceDate = new Date(input.invoiceDate);
    if (isNaN(parsedInvoiceDate.getTime())) {
      return { success: false, error: "Invalid invoice date." };
    }

    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: {
        id: true,
        name: true,
        mobile: true,
        allotToId: true,
        teamId: true,
        profile: true,
      },
    });

    if (!lead) {
      return { success: false, error: "Lead not found." };
    }

    const parsedStartDate = input.startDate ? new Date(input.startDate) : null;
    const validStartDate = parsedStartDate && !isNaN(parsedStartDate.getTime()) ? parsedStartDate : null;

    const parsedEndDate = input.endDate ? new Date(input.endDate) : null;
    const validEndDate = parsedEndDate && !isNaN(parsedEndDate.getTime()) ? parsedEndDate : null;

    let durationLabel: string | null = null;
    if (validStartDate && validEndDate) {
      const diffMs = validEndDate.getTime() - validStartDate.getTime();
      const diffDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
      durationLabel = `${diffDays} Days`;
    }

    // Inclusive 18% GST (118 rule)
    const baseAmount = Math.round(((totalAmount * 100) / 118) * 100) / 100;
    const gstAmount = Math.round((totalAmount - baseAmount) * 100) / 100;

    const serialNo = await generateNextInvoiceSerialNo();
    const status = input.status === "PENDING" ? "PENDING" : "APPROVED";

    await prisma.invoice.create({
      data: {
        serialNo,
        leadId: lead.id,
        productId: input.productId?.trim() || null,
        productName: input.productName?.trim() || "Advisory Service Package",
        planType: input.planType?.trim() || "Monthly",
        durationLabel,
        startDate: validStartDate,
        endDate: validEndDate,
        invoiceDate: parsedInvoiceDate,
        baseAmount: new Prisma.Decimal(baseAmount.toFixed(2)),
        gstAmount: new Prisma.Decimal(gstAmount.toFixed(2)),
        totalAmount: new Prisma.Decimal(totalAmount.toFixed(2)),
        status,
        mailStatus: "Mail Not Sent",
        createdById: sessionUser.id,
        assignedToId: lead.allotToId || sessionUser.id,
        teamId: lead.teamId || null,
        profile: lead.profile || null,
      },
    });

    const sanitizedComment = input.comment?.trim()
      ? input.comment.trim().replace(/"/g, "'").replace(/\s+/g, " ")
      : "";
    const commentStr = sanitizedComment ? ` Note: "${sanitizedComment}"` : "";

    const sanitizedPaymentMode = input.paymentMode?.trim()
      ? input.paymentMode.trim().replace(/"/g, "'").replace(/\s+/g, " ")
      : "";
    const paymentModeStr = sanitizedPaymentMode
      ? ` PaymentMode: "${sanitizedPaymentMode}"`
      : "";

    await logActivity({
      action: "INVOICE_GENERATED",
      details: `[Invoice: ${serialNo}] Created directly by Admin ${sessionUser.name} for lead "${lead.name}" (${lead.mobile}). Amount: ₹${totalAmount.toLocaleString("en-IN")} (Base: ₹${baseAmount}, GST: ₹${gstAmount}). Status: ${status}.${paymentModeStr}${commentStr}`,
      actorId: sessionUser.id,
      targetTeamId: lead.teamId || undefined,
    });

    revalidatePath("/admin/leads");
    revalidatePath("/admin/history/invoices");
    revalidatePath("/admin/approvals/invoices");
    revalidatePath("/manager/history/invoices");
    revalidatePath("/employee/invoices");

    return { success: true, serialNo };
  } catch (err) {
    return handleActionError(err, "Failed to create invoice.");
  }
}


