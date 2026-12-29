import { getUserPermissionContext } from "@/src/features/permissions/server";
import { maskMobileNumber } from "@/src/features/permissions/utils";
import { prisma } from "@/src/lib/prisma";
import { Prisma, type Role } from "@prisma/client";
import {
  INVOICE_BASE_STATUS_OPTIONS,
  getInvoiceStatusMeta,
  normalizeInvoiceStatusKey,
} from "@/src/features/invoices/types";
import type { InvoiceReportRow, GetInvoiceReportInput } from "./types";

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function formatDisplayDate(date?: Date | null): string {
  if (!date) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = MONTH_NAMES[date.getMonth()];
  const year = String(date.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

export function formatDob(date?: Date | null): string {
  if (!date) return "—";
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear());
  return `${day}-${month}-${year}`;
}

export function resolveVerifiedPortalRole(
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

export async function getManagerScoping(managerId: string) {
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

export function escapeCsvCell(val: unknown): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function isIntraState(clientState?: string | null, companyState?: string | null): boolean {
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

export async function buildScopedInvoiceReportWhere(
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

export const INVOICE_REPORT_ROW_SELECT = {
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
      name: true,
      mobile: true,
      alternateMobile: true,
      pan: true,
      dob: true,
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
} satisfies Prisma.InvoiceSelect;

export type RawInvoiceReportRow = Prisma.InvoiceGetPayload<{
  select: typeof INVOICE_REPORT_ROW_SELECT;
}>;

export async function hydrateInvoiceReportRows(
  rawInvoices: RawInvoiceReportRow[],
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
      clientStatus: inv.lead.status || "—",
      mail: inv.lead.email || "—",
      fatherSpouse: inv.lead.fatherName || "—",
      address,
      city: inv.lead.city || "—",
      state: inv.lead.state || "—",
      executive,
      manager,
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

export const INVOICE_REPORT_CSV_HEADERS = [
  "S.NO.",
  "DATE PAYMENT",
  "INVOICE NO",
  "INVOICE",
  "CLIENT",
  "MO.NO.",
  "ALTERNET NO.",
  "PAN",
  "DATE OF BIRTH",
  "CLIENT STATUS",
  "MAIL",
  "FATHER/SPOUSE",
  "ADDRESS",
  "CITY",
  "STATE",
  "EXECUTIVE",
  "MANAGER",
  "CGST",
  "SGST",
  "IGST",
  "TOTAL GST",
  "PRODUCT",
  "SERVICE FROM",
  "SERVICE TO",
  "DURATION",
  "PAYMENT MODE",
] as const;

export function invoiceReportRowToCsvLine(r: InvoiceReportRow): string {
  return [
    r.sNo,
    r.datePayment,
    r.invoiceNo,
    r.invoiceAmount.toFixed(2),
    r.client,
    r.mobile,
    r.alternateMobile,
    r.pan,
    r.dob,
    r.clientStatus,
    r.mail,
    r.fatherSpouse,
    r.address,
    r.city,
    r.state,
    r.executive,
    r.manager,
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
    .join(",");
}

export async function getInvoiceReportAuthContext(
  sessionUserId: string,
  sessionUserRole: Role,
  requestedPortal?: "ADMIN" | "MANAGER" | "EMPLOYEE"
) {
  const effectiveRole = resolveVerifiedPortalRole(sessionUserRole, requestedPortal);
  const isAdmin = sessionUserRole === "ADMIN";
  const permCtx = isAdmin
    ? null
    : await getUserPermissionContext(sessionUserId, sessionUserRole);

  const canExportCsv =
    isAdmin ||
    Boolean(
      permCtx?.effective.report.enabled &&
        permCtx?.effective.report.invoice &&
        permCtx?.effective.report.exportCsv
    );

  const shouldHideMobile = !isAdmin && Boolean(permCtx?.effective.leads.sections.hideMobile);
  const canManageInvoiceStatus =
    isAdmin ||
    Boolean(
      permCtx?.effective.invoice.enabled &&
        (permCtx?.effective.invoice.update || permCtx?.effective.invoice.approve)
    );

  return {
    effectiveRole,
    isAdmin,
    permCtx,
    canExportCsv,
    shouldHideMobile,
    canManageInvoiceStatus,
  };
}
