export interface PaymentFormProduct {
  id: string;
  name: string;
  monthlyPrice: number | null;
  quarterlyPrice: number | null;
  halfYearlyPrice: number | null;
  yearlyPrice: number | null;
  pricingWithGst: boolean;
}

export interface PaymentFormMode {
  id: string;
  name: string;
  charges: number;
}

export interface PaymentItemInput {
  productId: string;
  productName?: string;
  pack: "Monthly" | "Quarterly" | "Half-Yearly" | "Yearly" | string;
  serviceRate: number;
  discount: number;
  adjustment: number;
  paid: number;
  fromDate: string;
}

export interface CreatePaymentInput {
  leadId: string;
  paymentModeId: string;
  paymentDate: string;
  transactionId?: string;
  paymentType?: string;
  description?: string;
  items: PaymentItemInput[];
}

export interface LeadPaymentViewItem {
  id: string;
  raisedByName: string;
  amount: number;
  modeName: string;
  status: string;
  invoiceNumber: string | null;
  description: string | null;
  date: string;
}

export interface AdminApprovalPaymentItem {
  id: string;
  raisedByName: string;
  clientName: string;
  clientMobile: string;
  clientEmail: string | null;
  pan: string | null;
  aadhar: string | null;
  dob: string | null;
  payment: number;
  modeName: string;
  transactionId: string | null;
  invoiceNumber: string | null;
  description: string | null;
  comment?: string;
  paymentDate: string;
  status: string;
  leadId: string;
}

export interface PaymentHistoryItem {
  id: string;
  serialNo: string;
  leadAddedByName: string;
  paymentAddedByName: string;
  leadOwnerName: string;
  clientName: string;
  clientMobile: string;
  clientEmail?: string | null;
  pan?: string | null;
  aadhar?: string | null;
  dob?: string | null;
  leadId: string;
  amount: number;
  modeName: string;
  paymentModeId: string | null;
  transactionId: string;
  status: string; // e.g. "Approved", "Pending", "Rejected"
  invoiceNumber: string;
  description: string;
  paymentDate: string; // Formatted date e.g. "03-Nov-26"
  rawPaymentDate: string; // ISO date
  leadSource: string;
  paymentType: string;
  teamName: string;
  createdAt: string;
  serviceStartDate?: string | null;
  serviceEndDate?: string | null;
  approvalComment?: string | null;
  denialReason?: string | null;
}

export function extractPaymentComments(rawDescription?: string | null): {
  cleanDescription: string;
  approvalComment: string | null;
  denialReason: string | null;
} {
  if (!rawDescription || !rawDescription.trim()) {
    return { cleanDescription: "", approvalComment: null, denialReason: null };
  }

  const parts = rawDescription.split(/\s*\|\s*/);
  const remaining: string[] = [];
  let approvalComment: string | null = null;
  let denialReason: string | null = null;

  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (/^Approval Comment:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^Approval Comment:\s*/i, "").trim();
      if (val) approvalComment = val;
    } else if (/^Denial Reason:\s*/i.test(trimmed)) {
      const val = trimmed.replace(/^Denial Reason:\s*/i, "").trim();
      if (val) denialReason = val;
    } else {
      remaining.push(trimmed);
    }
  }

  return {
    cleanDescription: remaining.join(" | "),
    approvalComment,
    denialReason,
  };
}

export interface UpdatePaymentInput {
  paymentId: string;
  amount: number;
  paymentDate: string;
  paymentModeId?: string | null;
  modeName?: string | null;
  paymentType?: string | null;
  transactionId?: string | null;
  description?: string | null;
  serviceStartDate?: string | null;
  serviceEndDate?: string | null;
}

export interface GetPaymentHistoryFilterOptions {
  statuses: string[];
  users: { id: string; name: string }[];
  teams: { id: string; name: string }[];
  paymentModes: { id: string; name: string }[];
  leadSources: string[];
  paymentTypes: string[];
}

export interface GetPaymentHistoryInput {
  fromDate?: string;
  toDate?: string;
  status?: string;
  leadAddedById?: string;
  paymentAddedById?: string;
  leadOwnerId?: string;
  teamId?: string;
  paymentModeId?: string;
  leadSource?: string;
  invoiceId?: string;
  paymentType?: string;
  search?: string;
  sortBy?: "paymentDate" | "amount" | "status" | "clientName" | "serialNo" | "invoiceNumber" | "createdAt";
  sortOrder?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface GetPaymentHistoryResult {
  success: boolean;
  payments?: PaymentHistoryItem[];
  totalCount?: number;
  totalPages?: number;
  currentPage?: number;
  pageSize?: number;
  totalAmount?: number;
  uniqueClientCount?: number;
  error?: string;
}

export interface LeadServiceRenewalResult {
  success: boolean;
  hasPreviousService?: boolean;
  previousEndDate?: string | null;
  previousEndDisplay?: string | null;
  recommendedStartDate?: string;
  hint?: string | null;
  error?: string;
}
