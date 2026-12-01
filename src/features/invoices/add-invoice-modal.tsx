"use client";

import { useState, useEffect, useId } from "react";
import { X, Loader2, Receipt, AlertCircle } from "lucide-react";
import { useToast } from "@/src/components/ui/Toast";
import {
  getAdminInvoiceFormOptionsAction,
  createAdminInvoiceAction,
} from "./actions";
import { getLeadServiceRenewalAction } from "@/src/features/payments/actions";
import type { AdminInvoiceProductOption } from "./types";

interface AddInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: {
    id: string;
    name: string;
    mobile: string;
    state?: string | null;
    gstin?: string | null;
  } | null;
  onSuccess?: () => void;
}

const PLAN_OPTIONS = ["Monthly", "Quarterly", "Half-Yearly", "Yearly"] as const;

const getTodayString = (): string => {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const computeEndDate = (startDateStr: string, planType: string): string => {
  if (!startDateStr) return "";
  const parts = startDateStr.split("-");
  if (parts.length !== 3) return "";
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const d = new Date(year, month, day);
  if (isNaN(d.getTime())) return "";

  const days =
    planType === "Quarterly"
      ? 90
      : planType === "Half-Yearly"
        ? 180
        : planType === "Yearly"
          ? 365
          : 30;
  d.setDate(d.getDate() + days);

  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export function AddInvoiceModal({
  isOpen,
  onClose,
  lead,
  onSuccess,
}: AddInvoiceModalProps) {
  const toast = useToast();
  const titleId = useId();

  const [products, setProducts] = useState<AdminInvoiceProductOption[]>([]);
  const [paymentModes, setPaymentModes] = useState<{ id: string; name: string; charges: number }[]>([]);
  const [isLoadingOptions, setIsLoadingOptions] = useState(false);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  const [productId, setProductId] = useState("");
  const [planType, setPlanType] = useState<string>("Monthly");
  const [paymentMode, setPaymentMode] = useState<string>("");
  const [invoiceDate, setInvoiceDate] = useState(getTodayString());
  const [startDate, setStartDate] = useState(getTodayString());
  const [endDate, setEndDate] = useState(() => computeEndDate(getTodayString(), "Monthly"));
  const [isEndDateUserEdited, setIsEndDateUserEdited] = useState(false);
  const [totalAmount, setTotalAmount] = useState<string>("");
  const [status, setStatus] = useState<"APPROVED" | "PENDING">("APPROVED");
  const [comment, setComment] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getPackPrice = (
    prod: AdminInvoiceProductOption | undefined,
    pack: string
  ): number => {
    if (!prod) return 0;
    if (pack === "Monthly") return prod.monthlyPrice ?? 0;
    if (pack === "Quarterly") return prod.quarterlyPrice ?? 0;
    if (pack === "Half-Yearly") return prod.halfYearlyPrice ?? 0;
    if (pack === "Yearly") return prod.yearlyPrice ?? 0;
    return prod.monthlyPrice ?? 0;
  };

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      setIsLoadingOptions(true);
      setOptionsError(null);
      setProductId("");
      setPlanType("Monthly");
      setPaymentMode("");
      const today = getTodayString();
      setInvoiceDate(today);
      setStartDate(today);
      setEndDate(computeEndDate(today, "Monthly"));
      setIsEndDateUserEdited(false);
      setTotalAmount("");
      setStatus("APPROVED");
      setComment("");

      if (lead?.id) {
        getLeadServiceRenewalAction({ leadId: lead.id })
          .then((renRes) => {
            if (cancelled) return;
            if (renRes.success && renRes.recommendedStartDate) {
              const nextStart = renRes.recommendedStartDate;
              setStartDate(nextStart);
              setEndDate(computeEndDate(nextStart, "Monthly"));
            }
          })
          .catch(() => { });
      }

      getAdminInvoiceFormOptionsAction()
        .then((res) => {
          if (cancelled) return;
          if (res.success && res.products) {
            setProducts(res.products);
            if (res.paymentModes) {
              setPaymentModes(res.paymentModes);
            }
          } else {
            setOptionsError(res.error || "Failed to load products.");
          }
        })
        .catch((err) => {
          if (cancelled) return;
          setOptionsError(
            err instanceof Error ? err.message : "Error loading products."
          );
        })
        .finally(() => {
          if (!cancelled) setIsLoadingOptions(false);
        });
    }, 0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, lead?.id]);

  if (!isOpen || !lead) return null;

  const handleProductChange = (newProductId: string) => {
    setProductId(newProductId);
    const prod = products.find((p) => p.id === newProductId);
    const price = getPackPrice(prod, planType);
    if (price > 0) {
      setTotalAmount(String(price));
    }

    if (lead?.id && newProductId) {
      getLeadServiceRenewalAction({ leadId: lead.id, productId: newProductId })
        .then((renRes) => {
          if (renRes.success && renRes.recommendedStartDate) {
            const nextStart = renRes.recommendedStartDate;
            setStartDate(nextStart);
            if (!isEndDateUserEdited) {
              setEndDate(computeEndDate(nextStart, planType));
            }
          }
        })
        .catch(() => { });
    }
  };

  const handlePlanChange = (newPlan: string) => {
    setPlanType(newPlan);
    const prod = products.find((p) => p.id === productId);
    const price = getPackPrice(prod, newPlan);
    if (price > 0) {
      setTotalAmount(String(price));
    }
    if (!isEndDateUserEdited) {
      setEndDate(computeEndDate(startDate, newPlan));
    }
  };

  const parsedTotal = Math.max(0, parseFloat(totalAmount) || 0);
  const baseAmount = Math.round(((parsedTotal * 100) / 118) * 100) / 100;
  const gstAmount = Math.round((parsedTotal - baseAmount) * 100) / 100;

  const isMPLead =
    (lead.state || "").toLowerCase().includes("madhya") ||
    (lead.state || "").toLowerCase() === "mp" ||
    Boolean(lead.gstin?.startsWith("23"));
  const cgstAmount = isMPLead ? Math.round((gstAmount / 2) * 100) / 100 : 0;
  const sgstAmount = isMPLead ? Math.round((gstAmount - cgstAmount) * 100) / 100 : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!productId) {
      toast.error("Product Required", "Please select a product.");
      return;
    }

    if (parsedTotal <= 0) {
      toast.error("Amount Required", "Total Paid amount must be greater than zero.");
      return;
    }

    if (!invoiceDate) {
      toast.error("Date Required", "Please select an invoice date.");
      return;
    }

    setIsSubmitting(true);

    try {
      const selectedProd = products.find((p) => p.id === productId);
      const res = await createAdminInvoiceAction({
        leadId: lead.id,
        productId,
        productName: selectedProd?.name || "Advisory Service Package",
        planType,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        invoiceDate,
        totalAmount: parsedTotal,
        status,
        paymentMode: paymentMode || undefined,
        comment: comment.trim() || undefined,
      });

      if (!res.success) {
        toast.error("Creation Failed", res.error || "Failed to create invoice.");
        setIsSubmitting(false);
        return;
      }

      toast.success(
        "Invoice Created",
        `Invoice ${res.serialNo || ""} created successfully.`
      );
      onSuccess?.();
      onClose();
    } catch (err) {
      toast.error(
        "Error",
        err instanceof Error ? err.message : "Failed to create invoice."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150 my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center size-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-500/20">
              <Receipt className="size-5" />
            </div>
            <div>
              <h2
                id={titleId}
                className="text-base sm:text-lg font-bold text-slate-800 dark:text-white"
              >
                Add Invoice
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Client:{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {lead.name}
                </span>{" "}
                ({lead.mobile})
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {optionsError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-600 dark:text-rose-400 flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{optionsError}</span>
            </div>
          )}

          {isLoadingOptions ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
              <Loader2 className="size-6 animate-spin text-cyan-500" />
              <span className="text-xs font-medium">Loading products...</span>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Product */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Product <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={productId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    <option value="">Select Product...</option>
                    {products.map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Plan Type */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Plan Type <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={planType}
                    onChange={(e) => handlePlanChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    {PLAN_OPTIONS.map((plan) => (
                      <option key={plan} value={plan}>
                        {plan}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Total Paid Amount */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Total Paid Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value)}
                    placeholder="e.g. 15000"
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>

                {/* Invoice Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Invoice Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>

                {/* Service Start Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Start From
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setStartDate(nextStart);
                      if (!isEndDateUserEdited) {
                        setEndDate(computeEndDate(nextStart, planType));
                      }
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>

                {/* Service End Date */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    End On
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => {
                      setIsEndDateUserEdited(true);
                      setEndDate(e.target.value);
                    }}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>

                {/* Status */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as "APPROVED" | "PENDING")
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    <option value="APPROVED">Approved</option>
                    <option value="PENDING">Pending</option>
                  </select>
                </div>

                {/* Payment Mode (Optional) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    <option value="">Default (INDUSIND BANK)</option>
                    {paymentModes.map((pm) => (
                      <option key={pm.id} value={pm.name}>
                        {pm.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Internal Admin Comment (Never printed on client invoice) */}
                <div className="space-y-1.5 sm:col-span-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Internal Comment / Remarks{" "}
                    <span className="text-[11px] font-normal text-slate-400">
                      (Admin only — not shown on printed invoice)
                    </span>
                  </label>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Optional internal note for Admin / Compliance..."
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900/90 border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/30 resize-none"
                  />
                </div>
              </div>

              {/* Live 118-rule GST Breakdown */}
              <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Base Amount
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    ₹{baseAmount.toLocaleString("en-IN")}
                  </span>
                </div>
                {isMPLead ? (
                  <>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                        CGST (9%)
                      </span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ₹{cgstAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                        SGST (9%)
                      </span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                        ₹{sgstAmount.toLocaleString("en-IN")}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-2">
                    <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                      IGST (18%)
                    </span>
                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                      ₹{gstAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                )}
                <div>
                  <span className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                    Total Paid
                  </span>
                  <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    ₹{parsedTotal.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            </>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-white/[0.08]">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isLoadingOptions}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 shadow-md shadow-blue-500/20 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
              <span>{isSubmitting ? "Creating..." : "Create Invoice"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
