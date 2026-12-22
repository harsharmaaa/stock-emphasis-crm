"use client";

import { useState, useEffect, useId } from "react";
import { X, Loader2, AlertCircle, Eye } from "lucide-react";
import { getLeadInvoicesAction } from "./actions";
import type { LeadInvoiceItem } from "./types";
import { ViewInvoiceModal, type ViewInvoiceData } from "./view-invoice-modal";

interface ViewLeadInvoicesModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: {
    id: string;
    name: string;
    mobile: string;
  } | null;
}

export function ViewLeadInvoicesModal({
  isOpen,
  onClose,
  lead,
}: ViewLeadInvoicesModalProps) {
  const titleId = useId();
  const [invoices, setInvoices] = useState<LeadInvoiceItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPrintInvoice, setSelectedPrintInvoice] = useState<ViewInvoiceData | null>(null);

  useEffect(() => {
    if (!isOpen || !lead?.id) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      setIsLoading(true);
      setError(null);

      getLeadInvoicesAction(lead.id)
        .then((res) => {
          if (cancelled) return;
          if (res.success && res.invoices) {
            setInvoices(res.invoices);
          } else {
            setError(res.error || "Failed to load invoices.");
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setError(err instanceof Error ? err.message : "Error loading invoices.");
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, lead?.id]);

  if (!isOpen || !lead) return null;

  return (
    <>
      <div
        className="no-print fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[85vh]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02]">
            <div>
              <h2
                id={titleId}
                className="text-base sm:text-lg font-bold text-slate-800 dark:text-white"
              >
                Invoice
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Client: <span className="font-semibold text-slate-700 dark:text-slate-200">{lead.name}</span> ({lead.mobile})
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {isLoading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-400">
                <Loader2 className="size-7 animate-spin text-cyan-500" />
                <span className="text-xs font-medium">Loading invoices...</span>
              </div>
            ) : error ? (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : invoices.length === 0 ? (
              <div className="py-16 text-center text-slate-400 dark:text-slate-500 text-xs font-medium">
                No invoices found for this client.
              </div>
            ) : (
              invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="rounded-xl border border-slate-200/90 dark:border-white/[0.08] bg-white/70 dark:bg-white/[0.02] shadow-xs overflow-hidden"
                >
                  {/* Blue Pill Row (Matching Image 3: INVOICE#XXX, Date, Total Paid, GST, Txn Charge) */}
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-50/80 dark:bg-white/[0.03] border-b border-slate-100 dark:border-white/[0.06] flex-wrap gap-2">
                    <div className="flex items-center flex-wrap gap-1.5 text-xs font-semibold">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#29b6f6] dark:bg-[#0284c7] text-white shadow-2xs">
                        INVOICE#{inv.serialNo}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#29b6f6] dark:bg-[#0284c7] text-white shadow-2xs">
                        {inv.invoiceDate}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#29b6f6] dark:bg-[#0284c7] text-white shadow-2xs">
                        Total Paid:{inv.paidAmount}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#29b6f6] dark:bg-[#0284c7] text-white shadow-2xs">
                        GST:{inv.gstAmount}
                      </span>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-medium bg-[#29b6f6] dark:bg-[#0284c7] text-white shadow-2xs">
                        Txn Charge:{inv.txnCharge}
                      </span>
                    </div>

                    {/* Eye icon to open single invoice printable view */}
                    <button
                      type="button"
                      onClick={() => setSelectedPrintInvoice(inv.viewInvoiceData)}
                      title={`View Tax Invoice #${inv.serialNo}`}
                      aria-label={`View Tax Invoice #${inv.serialNo}`}
                      className="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#4F6DF5] dark:hover:text-[#60A5FA] hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                    >
                      <Eye className="size-4" />
                    </button>
                  </div>

                  {/* Table details (Product, Pack, Pack Price, Discount, Paid, Tax, Service Duration, Start From, End On, Status) */}
                  <div className="overflow-x-auto p-2 sm:p-3">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-white/[0.06]">
                          <th className="py-2 px-2.5">Product</th>
                          <th className="py-2 px-2.5">Pack</th>
                          <th className="py-2 px-2.5 whitespace-nowrap">Pack Price</th>
                          <th className="py-2 px-2.5 whitespace-nowrap">Discount</th>
                          <th className="py-2 px-2.5 whitespace-nowrap">Paid</th>
                          <th className="py-2 px-2.5 whitespace-nowrap">Tax</th>
                          <th className="py-2 px-2.5 whitespace-nowrap">Service Duration</th>
                          <th className="py-2 px-2.5 whitespace-nowrap">Start From</th>
                          <th className="py-2 px-2.5 whitespace-nowrap">End On</th>
                          <th className="py-2 px-2.5 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="text-slate-700 dark:text-slate-300">
                          <td className="py-2.5 px-2.5 font-medium text-slate-900 dark:text-white">
                            {inv.productName}
                          </td>
                          <td className="py-2.5 px-2.5 text-slate-600 dark:text-slate-400">
                            {inv.planType}
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-400">
                            Rs. {inv.packPrice}/-
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-400">
                            Rs. {inv.discount}/-
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[11px] font-semibold whitespace-nowrap text-slate-900 dark:text-white">
                            Rs. {inv.paidAmount}/-
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[11px] whitespace-nowrap text-slate-600 dark:text-slate-400">
                            Rs. {inv.gstAmount}/-
                          </td>
                          <td className="py-2.5 px-2.5 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                            {inv.durationLabel}
                          </td>
                          <td className="py-2.5 px-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {inv.startDate}
                          </td>
                          <td className="py-2.5 px-2.5 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {inv.endDate}
                          </td>
                          <td className="py-2.5 px-2.5 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold text-white shadow-2xs ${
                                inv.status.toLowerCase() === "expire" || inv.status.toLowerCase() === "expired"
                                  ? "bg-[#ff7043]"
                                  : inv.status.toLowerCase() === "approved"
                                    ? "bg-[#00bfa5]"
                                    : "bg-blue-500"
                              }`}
                            >
                              {inv.status}
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Embedded ViewInvoiceModal for when user clicks eye icon on a specific invoice */}
      {selectedPrintInvoice && (
        <ViewInvoiceModal
          invoice={selectedPrintInvoice}
          isOpen={Boolean(selectedPrintInvoice)}
          onClose={() => setSelectedPrintInvoice(null)}
        />
      )}
    </>
  );
}
