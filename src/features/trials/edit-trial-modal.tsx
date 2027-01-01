"use client";

import { useState, useId } from "react";
import { X, Calendar, Loader2 } from "lucide-react";
import { Button, Field, Input, Textarea, useToast } from "@/src/components/ui";
import { updateFreeTrialAction } from "./actions";

export interface EditableTrialItem {
  id: string;
  clientName: string;
  productName: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  remarks: string | null;
}

interface EditTrialModalProps {
  trial: EditableTrialItem | null;
  onClose: () => void;
  onUpdated: () => void;
}

export function EditTrialModal({ trial, onClose, onUpdated }: EditTrialModalProps) {
  if (!trial) return null;

  return (
    <EditTrialModalContent
      key={trial.id}
      trial={trial}
      onClose={onClose}
      onUpdated={onUpdated}
    />
  );
}

function EditTrialModalContent({
  trial,
  onClose,
  onUpdated,
}: {
  trial: EditableTrialItem;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const titleId = useId();
  const toast = useToast();
  const [endDate, setEndDate] = useState(trial.endDate);
  const [remarks, setRemarks] = useState(trial.remarks || "");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!endDate) {
      setError("Please select a valid end date.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await updateFreeTrialAction({
        trialId: trial.id,
        endDate,
        remarks,
      });

      if (!res.success) {
        setError(res.error || "Failed to update free trial.");
        setIsSubmitting(false);
        return;
      }

      toast.success("Trial Updated", `Updated trial for ${trial.clientName}.`);
      onUpdated();
      onClose();
    } catch {
      setError("An unexpected error occurred while updating the trial.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0c1220] border border-slate-200/90 dark:border-white/[0.1] shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between pb-3 border-b border-slate-200/80 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Calendar className="size-4.5" />
            </div>
            <div>
              <h3
                id={titleId}
                className="text-sm font-bold text-slate-900 dark:text-white"
              >
                Edit / Extend Trial
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {trial.clientName} • {trial.productName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Date">
              <Input type="date" value={trial.startDate} disabled />
            </Field>
            <Field label="End Date" required>
              <Input
                type="date"
                min={trial.startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </Field>
          </div>

          <Field label="Remarks / Extension Note">
            <Textarea
              rows={3}
              placeholder="Optional note or reason for extending trial..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </Field>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="sec"
              size="sm"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin mr-1.5" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
