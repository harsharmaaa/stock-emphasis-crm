"use client";

import { useState, useEffect, useTransition } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Printer,
  Download,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  History,
  ShieldCheck,
} from "lucide-react";
import { getInvoiceStatusMeta, type InvoiceTimelineEvent } from "./types";
import { getInvoiceTimelineAction, logInvoicePrintAction } from "./actions";
import { usePermission } from "@/src/features/permissions/permission-context";

export interface ViewInvoiceData {
  id: string;
  serialNo: string;
  clientName: string;
  clientMobile: string;
  clientEmail: string | null;
  pan: string | null;
  aadhar?: string | null;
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
}

interface ViewInvoiceModalProps {
  invoice: ViewInvoiceData | null;
  isOpen: boolean;
  onClose: () => void;
  initialTab?: "invoice" | "timeline";
}

function numberToIndianWords(num: number): string {
  const a = [
    "", "One ", "Two ", "Three ", "Four ", "Five ", "Six ", "Seven ", "Eight ", "Nine ", "Ten ",
    "Eleven ", "Twelve ", "Thirteen ", "Fourteen ", "Fifteen ", "Sixteen ", "Seventeen ", "Eighteen ", "Nineteen ",
  ];
  const b = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const integer = Math.floor(num);
  if (integer === 0) return "Zero Rupees Only";

  const numStr = integer.toString();
  if (numStr.length > 9) return `Rupees ${num.toLocaleString("en-IN")} Only`;

  function inWords(n: number): string {
    let str = "";
    if (n > 19) {
      str += b[Math.floor(n / 10)] + " " + a[n % 10];
    } else {
      str += a[n];
    }
    return str.trim();
  }

  let words = "";
  let n = integer;

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  if (crore > 0) words += inWords(crore) + " Crore ";

  const lakh = Math.floor(n / 100000);
  n %= 100000;
  if (lakh > 0) words += inWords(lakh) + " Lakh ";

  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand > 0) words += inWords(thousand) + " Thousand ";

  const hundred = Math.floor(n / 100);
  n %= 100;
  if (hundred > 0) words += inWords(hundred) + " Hundred ";

  if (n > 0) {
    if (words !== "") words += "and ";
    words += inWords(n);
  }

  return `Rupees ${words.trim()} Only`;
}

export function ViewInvoiceModal({
  invoice,
  isOpen,
  onClose,
  initialTab = "invoice",
}: ViewInvoiceModalProps) {
  const [activeTab, setActiveTab] = useState<"invoice" | "timeline">(initialTab);
  const [timeline, setTimeline] = useState<InvoiceTimelineEvent[]>([]);
  const [latestNote, setLatestNote] = useState<string | null>(invoice?.latestNote || null);
  const [isLoadingTimeline, setIsLoadingTimeline] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [, startTransition] = useTransition();
  const { can, permissionContext } = usePermission();
  const canDownloadInvoice = can((p) => p.invoice.enabled && p.invoice.download);
  const canViewKyc =
    !permissionContext ||
    permissionContext.bypassAll ||
    Boolean(
      permissionContext.effective.compliance.enabled ||
      permissionContext.effective.payment.approve ||
      permissionContext.effective.invoice.approve
    );

  useEffect(() => {
    const timer = setTimeout(() => {
      setActiveTab(initialTab);
      setLatestNote(invoice?.latestNote || null);
    }, 0);
    return () => clearTimeout(timer);
  }, [initialTab, invoice?.latestNote]);

  useEffect(() => {
    if (!isOpen || !invoice) return;

    let isMounted = true;
    const fetchTimeline = async () => {
      setIsLoadingTimeline(true);
      const res = await getInvoiceTimelineAction({
        invoiceId: invoice.id,
        serialNo: invoice.serialNo,
      });
      if (isMounted && res.success) {
        if (res.timeline) {
          setTimeline(res.timeline);
        }
        if (res.latestNote) {
          setLatestNote(res.latestNote);
        }
      }
      if (isMounted) {
        setIsLoadingTimeline(false);
      }
    };

    fetchTimeline();

    return () => {
      isMounted = false;
    };
  }, [isOpen, invoice]);

  if (!isOpen || !invoice || typeof document === "undefined") return null;

  const handlePrint = () => {
    // Log print action asynchronously
    startTransition(async () => {
      await logInvoicePrintAction({
        invoiceId: invoice.id,
        serialNo: invoice.serialNo,
      });
    });

    window.print();
  };

  const getStatusBadge = (status: string) => {
    const meta = getInvoiceStatusMeta(status);
    if (meta.tone === "ok") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
          <CheckCircle2 className="w-3 h-3" />
          {meta.label}
        </span>
      );
    }
    if (meta.tone === "err") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
          <AlertCircle className="w-3 h-3" />
          {meta.label}
        </span>
      );
    }
    if (meta.tone === "info") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
          <Clock className="w-3 h-3" />
          {meta.label}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
        <Clock className="w-3 h-3" />
        {meta.label}
      </span>
    );
  };

  // Indian GST split calculation: CGST (9%) + SGST (9%) vs IGST (18%)
  const stateStr = (invoice.clientState || "").toLowerCase();
  const isCgstSgst =
    stateStr.includes("madhya") ||
    stateStr === "mp" ||
    Boolean(invoice.clientGstin?.startsWith("23"));

  const totalGst = Number(invoice.gstAmount);
  const cgstAmount = Math.round((totalGst / 2) * 100) / 100;
  const sgstAmount = Math.round((totalGst - cgstAmount) * 100) / 100;
  const discountVal = Number(invoice.discount) || 0;
  const adjustmentVal = Number(invoice.adjustment) || 0;
  const txnChargeVal = Number(invoice.txnCharge) || 0;
  const paymentModeLabel = invoice.paymentMode || "INDUSIND BANK";

  return createPortal(
    <div className="print-modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Print Stylesheet override */}
      <style>{`
        @page {
          size: A4 portrait;
          margin: 5mm;
        }
        #printable-tax-invoice table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10px;
        }
        #printable-tax-invoice th {
          text-transform: none;
          letter-spacing: normal;
          font-size: 10px;
          font-weight: 400;
          color: #000000;
          padding: 2px 6px;
          line-height: 1.15;
          border-bottom: 1px solid #1e293b;
        }
        #printable-tax-invoice td {
          font-size: 10px;
          padding: 2px 6px;
          line-height: 1.15;
          border-top: 1px solid #1e293b;
        }
        #printable-tax-invoice tr.item-row td {
          padding-top: 4px;
          padding-bottom: 12px;
        }
        @media print {
          html,
          body {
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body > *:not(.print-modal-overlay) {
            display: none !important;
          }
          .print-modal-overlay,
          .print-modal-card,
          .print-modal-body {
            position: static !important;
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
            padding: 0 !important;
            margin: 0 !important;
            border: none !important;
            box-shadow: none !important;
            background: transparent !important;
            display: block !important;
            width: 100% !important;
            max-width: 100% !important;
          }
          #printable-tax-invoice {
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            box-shadow: none !important;
            border-color: #1e293b !important;
            break-inside: avoid;
            page-break-inside: avoid;
            page-break-after: avoid;
          }
          #printable-tax-invoice * {
            color: #000000 !important;
            border-color: #1e293b !important;
          }
          #printable-tax-invoice table th,
          #printable-tax-invoice table td {
            padding-top: 2px !important;
            padding-bottom: 2px !important;
            line-height: 1.15 !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div className="print-modal-card bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="no-print flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Invoice {invoice.serialNo}
                </h3>
                {getStatusBadge(invoice.status)}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Created {invoice.invoiceDate} • Client: {invoice.clientName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tab switchers */}
            <div className="flex bg-slate-200/70 dark:bg-slate-800 p-0.5 rounded-xl text-xs font-semibold mr-2">
              <button
                type="button"
                onClick={() => setActiveTab("invoice")}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${activeTab === "invoice"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Tax Invoice
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("timeline")}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${activeTab === "timeline"
                  ? "bg-white dark:bg-slate-700 text-blue-600 dark:text-blue-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  }`}
              >
                <History className="w-3.5 h-3.5" />
                Audit Timeline
              </button>
            </div>

            {canDownloadInvoice && (
              <>
                <button
                  type="button"
                  onClick={handlePrint}
                  title="Print / Save PDF"
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors flex items-center gap-1.5 text-xs font-medium"
                >
                  <Printer className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  <span className="hidden sm:inline">Print</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrint}
                  title="Download PDF"
                  className="p-2 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 text-blue-600 dark:text-blue-400 transition-colors flex items-center gap-1.5 text-xs font-medium"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Download PDF</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="print-modal-body flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {/* Internal Remarks / Compliance Note (On-screen ONLY, excluded from printable/downloadable Tax Invoice) */}
          {latestNote && activeTab === "invoice" && (
            <div className="no-print p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs animate-in fade-in duration-150">
              <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400 mb-1">
                <FileText className="w-4 h-4" />
                <span>Internal Remarks / Approval Comment:</span>
              </div>
              <p className="text-slate-800 dark:text-slate-200 italic font-medium leading-relaxed">
                &ldquo;{latestNote}&rdquo;
              </p>
            </div>
          )}

          {activeTab === "invoice" ? (
            /* PRINTABLE TAX INVOICE (Exact single-page A4 layout matching Invoice-1823 (1).pdf) */
            <div
              id="printable-tax-invoice"
              className="bg-white text-black border border-slate-800 p-0 font-sans text-[10px] leading-tight"
            >
              {/* Top Company Title Row */}
              <div className="text-center font-bold text-[11px] py-1 border-b border-slate-800">
                Stock Emphasis
              </div>

              {/* 3-Column Header: Logo | Company Details | Original for Recipient */}
              <div className="grid grid-cols-12 border-b border-slate-800">
                <div className="col-span-3 p-2 flex items-center justify-center">
                  {!logoError ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src="/stock-emphasis-logo.png"
                      alt="Stock Emphasis"
                      onError={() => setLogoError(true)}
                      className="max-h-12 w-auto object-contain"
                    />
                  ) : (
                    <div className="size-10 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 text-white flex items-center justify-center font-black text-sm">
                      SE
                    </div>
                  )}
                </div>

                <div className="col-span-7 px-2 py-1.5 border-l border-r border-slate-800 space-y-[2px] text-[9.5px] leading-[1.3]">
                  <p>GSTIN : 23DPNPR0615R1ZB</p>
                  <p>Address: 404, 4th Floor, Shekhar Central, INDORE, MADHYA PRADESH, 452001</p>
                  <p>
                    Email : support@stockemphasis.com &nbsp; Mobile : +91-83490-46664
                  </p>
                  <p>
                    Website : www.stockemphasis.com &nbsp; SEBI Reg. No. : INH000020022
                  </p>
                </div>

                <div className="col-span-2 px-2 py-1.5 flex items-start justify-start text-left text-[9.5px] leading-tight">
                  Original for Recipient
                </div>
              </div>

              {/* Centered Invoice Heading */}
              <div className="text-center font-bold text-[13px] py-1 border-b border-slate-800">
                Invoice
              </div>

              {/* Invoice Meta & Bill To Party Rows */}
              <div className="divide-y divide-slate-800 border-b border-slate-800 text-[10px]">
                <div className="px-2 py-[2.5px]">
                  <span>Serial No :</span>{" "}
                  <span className="font-semibold">{invoice.serialNo}</span>
                </div>
                <div className="px-2 py-[2.5px]">
                  <span>Invoice date :</span> {invoice.invoiceDate}
                </div>
                <div className="px-2 py-[2.5px]">
                  <span>Billing State :</span> Madhya Pradesh(23)
                </div>
                <div className="px-2 py-[2.5px]">
                  <span>Reverse Charge (Y/N) :</span> N
                </div>
                <div className="px-2 py-[2.5px]">
                  <span>SAC CODE :</span>{" "}
                  <span>997156</span>
                </div>
                <div className="px-2 py-[2.5px]">Bill to Party :</div>
                <div className="px-2 py-[2.5px]">
                  <span>Name :</span>{" "}
                  <span className="font-semibold">{invoice.clientName}</span>
                </div>
                <div className="px-2 py-[2.5px]">
                  <span>Mobile No.:</span>{" "}
                  <span>{invoice.clientMobile}</span>
                </div>
                <div className="px-2 py-[2.5px]">
                  <span>Address :</span> {invoice.clientState || "—"}
                </div>
                <div className="px-2 py-[2.5px]">
                  <span>State :</span> {invoice.clientState || "—"}
                </div>
                {invoice.clientEmail && (
                  <div className="px-2 py-[2.5px]">
                    <span>Email :</span> {invoice.clientEmail}
                  </div>
                )}
                {invoice.clientGstin && (
                  <div className="px-2 py-[2.5px]">
                    <span>GSTIN :</span>{" "}
                    <span>{invoice.clientGstin}</span>
                  </div>
                )}
                {canViewKyc && (invoice.pan || invoice.dob || invoice.aadhar) && (
                  <div className="grid grid-cols-3 divide-x divide-slate-800">
                    <div className="px-2 py-[2.5px]">
                      <span>PAN :</span>{" "}
                      <span>{invoice.pan || "—"}</span>
                    </div>
                    <div className="px-2 py-[2.5px]">
                      <span>DOB :</span>{" "}
                      <span>{invoice.dob || "—"}</span>
                    </div>
                    <div className="px-2 py-[2.5px]">
                      <span>Aadhaar :</span>{" "}
                      <span>{invoice.aadhar || "—"}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Service Line & Summary Table */}
              <table className="w-full table-fixed text-left border-collapse text-[10px] leading-[1.15]">
                <colgroup>
                  <col className="w-[8%]" />
                  <col className="w-[22%]" />
                  <col className="w-[20%]" />
                  <col className="w-[15%]" />
                  <col className="w-[15%]" />
                  <col className="w-[20%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="border-r border-slate-800 whitespace-nowrap">S. No.</th>
                    <th className="border-r border-slate-800 whitespace-nowrap">Product</th>
                    <th className="border-r border-slate-800 whitespace-nowrap">Pack</th>
                    <th className="border-r border-slate-800 whitespace-nowrap">Start On</th>
                    <th className="border-r border-slate-800 whitespace-nowrap">End On</th>
                    <th className="whitespace-nowrap">Service Charge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  <tr className="item-row">
                    <td className="border-r border-slate-800 align-top">1</td>
                    <td className="border-r border-slate-800 align-top break-words">
                      {invoice.productName}
                    </td>
                    <td className="border-r border-slate-800 align-top break-words">
                      {invoice.planType}
                      {invoice.durationLabel ? ` (${invoice.durationLabel})` : ""}
                    </td>
                    <td className="border-r border-slate-800 align-top whitespace-nowrap">
                      {invoice.startDate || "—"}
                    </td>
                    <td className="border-r border-slate-800 align-top whitespace-nowrap">
                      {invoice.endDate || "—"}
                    </td>
                    <td className="text-right tabular-nums align-top whitespace-nowrap">
                      ₹{invoice.baseAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="border-r border-slate-800 text-right">
                      Total
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap">
                      ₹{invoice.baseAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="border-r border-slate-800 text-right">
                      Discount
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap">
                      ₹{discountVal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="border-r border-slate-800 text-right">
                      Adjustment
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap">
                      ₹{adjustmentVal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="border-r border-slate-800 text-right">
                      Net Service Charges
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap">
                      ₹{invoice.baseAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  {isCgstSgst ? (
                    <>
                      <tr>
                        <td colSpan={5} className="border-r border-slate-800 text-right">
                          CGST (9%)
                        </td>
                        <td className="text-right tabular-nums whitespace-nowrap">
                          ₹{cgstAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                      <tr>
                        <td colSpan={5} className="border-r border-slate-800 text-right">
                          SGST (9%)
                        </td>
                        <td className="text-right tabular-nums whitespace-nowrap">
                          ₹{sgstAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </>
                  ) : (
                    <tr>
                      <td colSpan={5} className="border-r border-slate-800 text-right">
                        IGST (18%)
                      </td>
                      <td className="text-right tabular-nums whitespace-nowrap">
                        ₹{invoice.gstAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={5} className="border-r border-slate-800 text-right">
                      Transaction Charges
                    </td>
                    <td className="text-right tabular-nums whitespace-nowrap">
                      ₹{txnChargeVal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan={5} className="border-r border-slate-800 text-right">
                      Total Invoice Value
                    </td>
                    <td className="text-right font-semibold tabular-nums whitespace-nowrap">
                      ₹{invoice.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* Amount in Words */}
              <div className="px-2 py-1 border-t border-b border-slate-800 text-[10px]">
                <span>Total Invoice amount in words</span>{" "}
                <span className="font-semibold">{numberToIndianWords(invoice.totalAmount)}</span>
              </div>

              {/* Payment Block */}
              <div className="grid grid-cols-12 border-b border-slate-800 text-[10px]">
                <div className="col-span-7 border-r border-slate-800 divide-y divide-slate-800">
                  <div className="px-2 py-1">Company Name:-Stock Emphasis</div>
                  <div className="px-2 py-1">Payment Mode: {paymentModeLabel}</div>
                </div>
                <div className="col-span-5 divide-y divide-slate-800">
                  <div className="grid grid-cols-[42%_58%]">
                    <div className="px-2 py-1 border-r border-slate-800">Rec. Pmt. Details</div>
                    <div className="px-2 py-1 tabular-nums whitespace-nowrap">
                      Discount: ₹{discountVal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                  <div className="grid grid-cols-[42%_58%]">
                    <div className="px-2 py-1 border-r border-slate-800">-----</div>
                    <div className="px-2 py-1 tabular-nums whitespace-nowrap">
                      Total Paid INR: ₹{invoice.totalAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Terms & Conditions + Signatory Footer */}
              <div className="grid grid-cols-12 text-[7.5px] leading-[1.3]">
                <div className="col-span-7 p-2 border-r border-slate-800 space-y-[1.5px]">
                  <p className="font-bold text-[8px] mb-1">
                    TERMS &amp; CONDITIONS – STOCK EMPHASIS
                  </p>
                  <p>1. Investments and trading are subject to market risks.</p>
                  <p>2. No assured profits or guaranteed returns are promised.</p>
                  <p>3. All trading and investment decisions are the client&apos;s own responsibility.</p>
                  <p>4. Clients are advised to follow proper risk management and stop-loss practices.</p>
                  <p>5. Service fees, validity and refunds shall be governed by the invoice, Refund Policy and applicable SEBI regulations.</p>
                  <p>6. SEBI registration and exchange enlistment do not guarantee returns.</p>
                  <p>7. Clients must not share their trading, Demat or banking passwords, OTPs or login credentials.</p>
                  <p>8. If the client&apos;s registered mobile number has DND enabled, service-related SMS or messages may not be delivered.</p>
                  <p>9. For queries or grievances, contact: +91-8349046664.</p>
                  <p className="pt-1.5">Website: https://www.stockemphasis.com</p>
                </div>

                <div className="col-span-5 flex flex-col justify-between min-h-[115px]">
                  <div className="px-2 py-1 text-[8px] leading-snug">
                    Certified that the particulars given above are true and correct For Stock Emphasis
                  </div>
                  <div className="px-2 py-1 border-t border-slate-800 text-[10px]">
                    Authorized signatory
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* AUDIT TIMELINE VIEW */
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-blue-600" />
                    Complete Invoice Lifecycle & Audit Log
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Immutable history of all payment, approval, modification, and printing events.
                  </p>
                </div>
                {getStatusBadge(invoice.status)}
              </div>

              {isLoadingTimeline ? (
                <div className="py-12 flex flex-col items-center justify-center text-slate-400 space-y-2">
                  <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                  <p className="text-xs">Loading audit events...</p>
                </div>
              ) : timeline.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No timeline events found for this invoice.
                </div>
              ) : (
                <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
                  {timeline.map((event) => {
                    let dotColor = "bg-blue-500 ring-blue-100 dark:ring-blue-900/40";
                    if (event.badgeColor === "emerald") {
                      dotColor = "bg-emerald-500 ring-emerald-100 dark:ring-emerald-900/40";
                    } else if (event.badgeColor === "amber") {
                      dotColor = "bg-amber-500 ring-amber-100 dark:ring-amber-900/40";
                    } else if (event.badgeColor === "rose") {
                      dotColor = "bg-rose-500 ring-rose-100 dark:ring-rose-900/40";
                    }

                    return (
                      <div key={event.id} className="relative group">
                        {/* Dot */}
                        <div
                          className={`absolute -left-6 top-1.5 w-3 h-3 rounded-full ring-4 ${dotColor}`}
                        />

                        {/* Content Card */}
                        <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-850 hover:bg-white dark:hover:bg-slate-800 transition-colors shadow-sm space-y-1.5">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                            <span className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
                              {event.label}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {event.displayTime}
                            </span>
                          </div>

                          {event.notes && (
                            <p className="text-xs text-slate-600 dark:text-slate-300">
                              {event.notes}
                            </p>
                          )}

                          <div className="flex items-center gap-2 text-[11px] text-slate-400 pt-0.5">
                            <span className="flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3 text-slate-400" />
                              Actor: <strong className="text-slate-700 dark:text-slate-300">{event.actorName}</strong>
                              {event.actorRole && ` (${event.actorRole})`}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="no-print flex items-center justify-between px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80">
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <span>Serial: <strong className="font-mono text-blue-600 dark:text-blue-400">{invoice.serialNo}</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
