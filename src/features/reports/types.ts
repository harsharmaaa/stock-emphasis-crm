export interface InvoiceReportRow {
  id: string;
  leadId: string;
  sNo: number;
  datePayment: string;
  invoiceNo: string;
  invoiceAmount: number;
  client: string;
  mobile: string;
  alternateMobile: string;
  pan: string;
  dob: string;
  kra: string;
  kraStatus: string;
  clientStatus: string;
  mail: string;
  fatherSpouse: string;
  address: string;
  city: string;
  state: string;
  executive: string;
  manager: string;
  kycConsent: string;
  kycConsentBool: boolean;
  cgst: number;
  sgst: number;
  igst: number;
  totalGst: number;
  product: string;
  serviceFrom: string;
  serviceTo: string;
  duration: string;
  paymentMode: string;
  status: string;
}

export interface InvoiceReportFilterOptions {
  statuses: string[];
  products: { id: string; name: string }[];
  executives: { id: string; name: string }[];
  managers: { id: string; name: string }[];
  teams: { id: string; name: string }[];
  states: string[];
  paymentModes: { id: string; name: string }[];
}

export interface GetInvoiceReportInput {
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
  page?: number;
  pageSize?: number;
}

export interface GetInvoiceReportResult {
  success: boolean;
  rows?: InvoiceReportRow[];
  totalCount?: number;
  totalPages?: number;
  currentPage?: number;
  pageSize?: number;
  totalAmount?: number;
  totalGstSum?: number;
  error?: string;
}
