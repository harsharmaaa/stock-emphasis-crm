"use client";

import { useId } from "react";
import { X, CreditCard, ShieldCheck } from "lucide-react";
import type { PaymentHistoryItem } from "./types";

interface ViewPaymentDetailsModalProps {
  payment: PaymentHistoryItem | null;
  canViewKyc: boolean;
  onClose: () => void;
}

export function ViewPaymentDetailsModal({
  payment,
  canViewKyc,
  onClose,
}: ViewPaymentDetailsModalProps) {
  const titleId = useId();

  if (!payment) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0c1220] border border-slate-200/90 dark:border-white/[0.1] shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between pb-3 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CreditCard className="size-4.5" />
            </div>
            <div>
              <h3
                id={titleId}
                className="text-sm font-bold text-slate-900 dark:text-white"
              >
                Payment Details
              </h3>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {payment.serialNo} • {payment.paymentDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close payment details"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Client
            </span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {payment.clientName}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Mobile
            </span>
            <span className="font-mono text-slate-800 dark:text-slate-200">
              {payment.clientMobile}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Amount
            </span>
            <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
              ₹{payment.amount.toLocaleString("en-IN")}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
              Status &amp; Mode
            </span>
            <span className="font-medium text-slate-800 dark:text-slate-200">
              {payment.status} ({payment.modeName})
            </span>
          </div>
        </div>

        {canViewKyc && (
          <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/80 dark:border-white/[0.08] p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              <ShieldCheck className="size-3.5 text-[#4F6DF5]" />
              <span>Client KYC Details</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                  Email
                </span>
                <span className="text-slate-800 dark:text-slate-200 break-all">
                  {payment.clientEmail || "—"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                  PAN
                </span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {payment.pan || "—"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                  Date of Birth
                </span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {payment.dob || "—"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                  Aadhaar
                </span>
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  {payment.aadhar || "—"}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/[0.12] transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
