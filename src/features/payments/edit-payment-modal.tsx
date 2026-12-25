"use client";

import { useState, useTransition } from "react";
import type { PaymentHistoryItem } from "./types";
import { updatePaymentAction } from "./actions";
import {
  Modal,
  Button,
  Field,
  Input,
  Select,
  Textarea,
  useToast,
} from "@/src/components/ui";
import { AlertCircle, CheckCircle2 } from "lucide-react";

interface EditPaymentModalProps {
  payment: PaymentHistoryItem | null;
  paymentModes: { id: string; name: string }[];
  paymentTypes: string[];
  onClose: () => void;
  onUpdated: () => void;
}

function toDateInputValue(isoOrNull?: string | null): string {
  if (!isoOrNull) return "";
  const d = new Date(isoOrNull);
  if (isNaN(d.getTime())) return "";
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function EditPaymentModal({
  payment,
  paymentModes,
  paymentTypes,
  onClose,
  onUpdated,
}: EditPaymentModalProps) {
  if (!payment) return null;

  return (
    <EditPaymentModalContent
      key={payment.id}
      payment={payment}
      paymentModes={paymentModes}
      paymentTypes={paymentTypes}
      onClose={onClose}
      onUpdated={onUpdated}
    />
  );
}

function EditPaymentModalContent({
  payment,
  paymentModes,
  paymentTypes,
  onClose,
  onUpdated,
}: {
  payment: PaymentHistoryItem;
  paymentModes: { id: string; name: string }[];
  paymentTypes: string[];
  onClose: () => void;
  onUpdated: () => void;
}) {
  const toast = useToast();
  const [isPending, startTransition] = useTransition();

  const cleanTxn =
    payment.transactionId === "na" || payment.transactionId === "NA"
      ? ""
      : payment.transactionId;
  const cleanDesc =
    payment.description === "—" || payment.description === "NA"
      ? ""
      : payment.description;

  const hasLinkedInvoice = Boolean(
    payment.invoiceNumber &&
      payment.invoiceNumber !== "—" &&
      payment.invoiceNumber !== "N/A"
  );

  const [amount, setAmount] = useState<string>(String(payment.amount));
  const [paymentDate, setPaymentDate] = useState<string>(
    toDateInputValue(payment.rawPaymentDate)
  );
  const [paymentModeId, setPaymentModeId] = useState<string>(
    payment.paymentModeId || ""
  );
  const [paymentType, setPaymentType] = useState<string>(
    payment.paymentType || "Full"
  );
  const [transactionId, setTransactionId] = useState<string>(cleanTxn);
  const [description, setDescription] = useState<string>(cleanDesc);
  const [serviceStartDate, setServiceStartDate] = useState<string>(
    toDateInputValue(payment.serviceStartDate)
  );
  const [serviceEndDate, setServiceEndDate] = useState<string>(
    toDateInputValue(payment.serviceEndDate)
  );
  const [error, setError] = useState<string | null>(null);

  const typeOptions = Array.from(
    new Set([
      "Full",
      "Part",
      "Renewal",
      "Monthly",
      "Quarterly",
      "Half-Yearly",
      "Yearly",
      ...paymentTypes,
      ...(payment.paymentType ? [payment.paymentType] : []),
    ])
  ).filter(Boolean);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Please enter a valid amount greater than 0.");
      return;
    }

    if (!paymentDate) {
      setError("Please select a valid payment date.");
      return;
    }

    if (
      hasLinkedInvoice &&
      serviceStartDate &&
      serviceEndDate &&
      serviceEndDate < serviceStartDate
    ) {
      setError("Service end date cannot be earlier than start date.");
      return;
    }

    startTransition(async () => {
      const res = await updatePaymentAction({
        paymentId: payment.id,
        amount: numAmount,
        paymentDate,
        paymentModeId: paymentModeId || null,
        modeName: paymentModeId ? undefined : payment.modeName,
        paymentType: paymentType || null,
        transactionId: transactionId.trim() || null,
        description: description.trim() || null,
        ...(hasLinkedInvoice
          ? {
              serviceStartDate: serviceStartDate || null,
              serviceEndDate: serviceEndDate || null,
            }
          : {}),
      });

      if (res.success) {
        toast?.success("Payment updated", `Updated ${payment.serialNo} for ${payment.clientName}.`);
        onUpdated();
        onClose();
      } else {
        const msg = res.error || "Failed to update payment.";
        setError(msg);
        toast?.error("Update failed", msg);
      }
    });
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      size="md"
      title="Edit Payment Record"
      description={`${payment.clientName} • Ref: ${payment.serialNo}`}
      footer={
        <div className="flex items-center justify-end gap-2 w-full">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="edit-payment-form"
            variant="primary"
            size="sm"
            loading={isPending}
            className="gap-1.5"
          >
            <CheckCircle2 className="size-3.5" />
            <span>Save Changes</span>
          </Button>
        </div>
      }
    >
      <form id="edit-payment-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <Field label="Amount (₹)" id="edit-payment-amount" required>
            <Input
              id="edit-payment-amount"
              type="number"
              step="0.01"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              disabled={isPending}
            />
          </Field>

          <Field label="Payment Date" id="edit-payment-date" required>
            <Input
              id="edit-payment-date"
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              disabled={isPending}
            />
          </Field>

          <Field label="Payment Mode" id="edit-payment-mode">
            <Select
              id="edit-payment-mode"
              value={paymentModeId}
              onChange={(e) => setPaymentModeId(e.target.value)}
              disabled={isPending}
            >
              <option value="">{payment.modeName || "Select Mode"}</option>
              {paymentModes.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Payment Type" id="edit-payment-type">
            <Select
              id="edit-payment-type"
              value={paymentType}
              onChange={(e) => setPaymentType(e.target.value)}
              disabled={isPending}
            >
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Transaction ID / Reference" id="edit-payment-txn">
          <Input
            id="edit-payment-txn"
            type="text"
            value={transactionId}
            onChange={(e) => setTransactionId(e.target.value)}
            placeholder="e.g., UPI / UTR / Reference number"
            disabled={isPending}
          />
        </Field>

        {hasLinkedInvoice && (
          <div className="p-3 rounded-xl bg-[var(--panel-solid)] border border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[var(--text)]">
                Linked Invoice ({payment.invoiceNumber})
              </span>
              <span className="text-[11px] text-[var(--muted-foreground)]">
                GST &amp; service dates sync automatically
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Service Start Date" id="edit-service-start">
                <Input
                  id="edit-service-start"
                  type="date"
                  value={serviceStartDate}
                  onChange={(e) => setServiceStartDate(e.target.value)}
                  disabled={isPending}
                />
              </Field>
              <Field label="Service End Date" id="edit-service-end">
                <Input
                  id="edit-service-end"
                  type="date"
                  value={serviceEndDate}
                  onChange={(e) => setServiceEndDate(e.target.value)}
                  disabled={isPending}
                />
              </Field>
            </div>
          </div>
        )}

        <Field label="Description / Remarks" id="edit-payment-desc">
          <Textarea
            id="edit-payment-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Payment remarks or plan details..."
            disabled={isPending}
          />
        </Field>
      </form>
    </Modal>
  );
}
