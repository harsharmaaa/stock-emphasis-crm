export interface AdminApprovalInvoiceItem {
  id: string;
  serialNo: string;
  leadId: string;
  clientName: string;
  clientMobile: string;
  clientEmail: string | null;
  pan: string | null;
  aadhar?: string | null;
  dob: string | null;
  clientState?: string | null;
  clientGstin?: string | null;
  latestNote?: string | null;
  productName: string;
  productId: string | null;
  planType: string;
  durationLabel: string;
  startDate: string | null;
  endDate: string | null;
  invoiceDate: string;
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  status: string; // "Approved" | "Pending" | "Cancelled"
  mailStatus: string | null;
  comment?: string | null;
  createdByName: string;
  assignedToName: string | null;
  teamName: string | null;
  createdAt: string;
  paymentMode?: string | null;
  discount?: number;
  adjustment?: number;
  txnCharge?: number;
}

export interface InvoiceTimelineEvent {
  id: string;
  action: string;
  label: string;
  timestamp: string; // ISO string
  displayTime: string;
  actorName: string;
  actorRole?: string;
  notes?: string;
  badgeColor: "emerald" | "amber" | "rose" | "blue" | "slate";
}

export interface UpdateInvoiceInput {
  invoiceId: string;
  productName?: string;
  productId?: string;
  planType?: string;
  durationLabel?: string;
  startDate?: string;
  endDate?: string;
  totalAmount?: number;
  gstType?: "CGST_SGST" | "IGST";
  notes?: string;
}

export interface InvoiceHistoryItem {
  id: string;
  serialNo: string;
  clientName: string;
  clientMobile: string;
  clientEmail: string | null;
  leadId: string;
  pan: string | null;
  aadhar?: string | null;
  dob: string | null;
  clientState: string | null;
  clientGstin: string | null;
  productName: string;
  productId: string | null;
  planType: string;
  durationLabel: string;
  startDate: string | null;
  endDate: string | null;
  invoiceDate: string; // Formatted e.g. "03-Nov-26"
  rawInvoiceDate: string; // ISO string
  baseAmount: number;
  gstAmount: number;
  totalAmount: number;
  status: string; // "Approved", "Pending", "Cancelled"
  mailStatus: string | null; // "Mail Sent", "Mail Not Sent"
  comment: string | null;
  createdByName: string;
  createdById: string;
  assignedToName: string | null;
  assignedToId: string | null;
  teamName: string | null;
  profile: string | null;
  createdAt: string;
  paymentMode?: string | null;
  discount?: number;
  adjustment?: number;
  txnCharge?: number;
}

export interface GetInvoiceHistoryFilterOptions {
  profiles: string[];
  employees: { id: string; name: string }[];
  products: { id: string; name: string }[];
  teams: { id: string; name: string }[];
  statuses: string[];
}

export interface GetInvoiceHistoryInput {
  profile?: string;
  employeeId?: string;
  productId?: string;
  teamId?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: "invoiceDate" | "totalAmount" | "serialNo" | "clientName" | "status" | "createdAt";
  sortOrder?: "asc" | "desc";
}

export interface GetInvoiceHistoryResult {
  success: boolean;
  invoices?: InvoiceHistoryItem[];
  totalCount?: number;
  totalPages?: number;
  currentPage?: number;
  pageSize?: number;
  totalAmount?: number;
  uniqueClientCount?: number;
  pendingCount?: number;
  approvedCount?: number;
  error?: string;
}

export interface LeadInvoiceItem {
  id: string;
  serialNo: string;
  leadId: string;
  productName: string;
  planType: string;
  packPrice: number;
  discount: number;
  paidAmount: number;
  gstAmount: number;
  txnCharge: number;
  durationLabel: string;
  startDate: string;
  endDate: string;
  invoiceDate: string;
  status: string;
  viewInvoiceData: {
    id: string;
    serialNo: string;
    clientName: string;
    clientMobile: string;
    clientEmail: string | null;
    pan: string | null;
    dob?: string | null;
    clientState?: string | null;
    clientGstin?: string | null;
    latestNote?: string | null;
    productName: string;
    planType: string;
    durationLabel: string;
    startDate?: string | null;
    endDate?: string | null;
    invoiceDate: string;
    baseAmount: number;
    gstAmount: number;
    totalAmount: number;
    status: string;
    mailStatus?: string | null;
    createdByName?: string;
    assignedToName?: string | null;
    teamName?: string | null;
    paymentMode?: string | null;
    discount?: number;
    adjustment?: number;
    txnCharge?: number;
  };
}

export interface AdminInvoiceProductOption {
  id: string;
  name: string;
  monthlyPrice: number | null;
  quarterlyPrice: number | null;
  halfYearlyPrice: number | null;
  yearlyPrice: number | null;
}

export interface CreateAdminInvoiceInput {
  leadId: string;
  productId?: string;
  productName: string;
  planType: string;
  startDate?: string;
  endDate?: string;
  invoiceDate: string;
  totalAmount: number;
  status?: "APPROVED" | "PENDING";
  paymentMode?: string;
  comment?: string;
}

export type InvoiceStatusTone = "ok" | "warn" | "err" | "info";

export interface InvoiceStatusOption {
  value: string;
  label: string;
  tone: InvoiceStatusTone;
  isExtended?: boolean;
}

export const INVOICE_BASE_STATUS_OPTIONS: InvoiceStatusOption[] = [
  { value: "APPROVED", label: "Approved", tone: "ok" },
  { value: "PENDING", label: "Pending", tone: "warn" },
  { value: "CANCELLED", label: "Cancelled", tone: "err" },
  { value: "REJECTED", label: "Rejected", tone: "err" },
];

export const INVOICE_EXTENDED_STATUS_OPTIONS: InvoiceStatusOption[] = [
  { value: "HOLD", label: "Hold", tone: "warn", isExtended: true },
  { value: "START", label: "Start", tone: "ok", isExtended: true },
  { value: "END", label: "End", tone: "info", isExtended: true },
  { value: "REFUND", label: "Refund", tone: "err", isExtended: true },
  { value: "UPGRADATION", label: "Upgradation", tone: "info", isExtended: true },
  { value: "CROSS_SELLING", label: "Cross Selling", tone: "info", isExtended: true },
];

export const ALL_INVOICE_STATUS_OPTIONS: InvoiceStatusOption[] = [
  ...INVOICE_BASE_STATUS_OPTIONS,
  ...INVOICE_EXTENDED_STATUS_OPTIONS,
];

const STATUS_LOOKUP = new Map<string, InvoiceStatusOption>();
for (const opt of ALL_INVOICE_STATUS_OPTIONS) {
  STATUS_LOOKUP.set(opt.value.toUpperCase(), opt);
  STATUS_LOOKUP.set(opt.label.toUpperCase(), opt);
  STATUS_LOOKUP.set(opt.label.toUpperCase().replace(/\s+/g, "_"), opt);
}

// Backward-compatible lookup for legacy DB rows
const LEGACY_REFUND_OPT = INVOICE_EXTENDED_STATUS_OPTIONS.find((o) => o.value === "REFUND")!;
STATUS_LOOKUP.set("START_REFUND", LEGACY_REFUND_OPT);
STATUS_LOOKUP.set("START REFUND", LEGACY_REFUND_OPT);
STATUS_LOOKUP.set("END_REFUND", LEGACY_REFUND_OPT);
STATUS_LOOKUP.set("END REFUND", LEGACY_REFUND_OPT);

export function normalizeInvoiceStatusKey(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase();
  const match = STATUS_LOOKUP.get(cleaned) || STATUS_LOOKUP.get(cleaned.replace(/\s+/g, "_"));
  return match ? match.value : null;
}

export function getInvoiceStatusMeta(
  raw?: string | null,
  maskExtended: boolean = false
): InvoiceStatusOption {
  const key = normalizeInvoiceStatusKey(raw) || "PENDING";
  const found = STATUS_LOOKUP.get(key) || INVOICE_BASE_STATUS_OPTIONS[1];
  if (maskExtended && found.isExtended) {
    return INVOICE_BASE_STATUS_OPTIONS[1]; // Mask extended workflow statuses to Pending
  }
  return found;
}

