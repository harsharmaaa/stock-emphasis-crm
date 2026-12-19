"use client";

import { useState, useTransition, useEffect } from "react";
import {
  Calendar,
  Layers,
  MessageSquare,
  Plus,
  Check,
} from "lucide-react";
import {
  updateEmployeeLeadCallAction,
  getActiveEmployeeLeadResponsesAction,
  type EmployeeLeadItem,
} from "./lead-actions";
import { Modal } from "@/src/components/ui/Modal";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { Select } from "@/src/components/ui/Select";
import { useToast } from "@/src/components/ui/Toast";

interface EmployeeCallUpdateModalProps {
  lead: EmployeeLeadItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function EmployeeCallUpdateModal({
  lead,
  isOpen,
  onClose,
  onSuccess,
}: EmployeeCallUpdateModalProps) {
  if (!isOpen || !lead) return null;

  return (
    <EmployeeCallUpdateModalContent
      key={lead.id}
      lead={lead}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function EmployeeCallUpdateModalContent({
  lead,
  onClose,
  onSuccess,
}: {
  lead: EmployeeLeadItem;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [isPending, startTransition] = useTransition();
  const [response, setResponse] = useState<string>(lead.leadResponse || "");
  const [activeResponses, setActiveResponses] = useState<string[]>([]);
  const [isLoadingResponses, setIsLoadingResponses] = useState<boolean>(true);
  const [callbackDate, setCallbackDate] = useState<string>(
    lead.callbackDate ? lead.callbackDate.slice(0, 16) : ""
  );
  const [comment, setComment] = useState<string>(lead.description || "");
  const [status, setStatus] = useState<string>(lead.status || "UNREAD");
  const [isFollowup, setIsFollowup] = useState<boolean>(lead.status === "FOLLOW_UP");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { success: toastSuccess } = useToast();

  useEffect(() => {
    getActiveEmployeeLeadResponsesAction().then((res) => {
      if (res.success && res.responses) {
        setActiveResponses(res.responses);
      }
      setIsLoadingResponses(false);
    });
  }, []);

  const formatLastUpdated = (dateStr?: string | null) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "N/A";
    const day = String(d.getDate()).padStart(2, "0");
    const month = d.toLocaleString("en-US", { month: "short" });
    const year = String(d.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
  };

  const formattedUpdated = formatLastUpdated(lead.updatedAt || lead.createdAt);

  const handleResponseChange = (newResp: string) => {
    setResponse(newResp);
    const upper = newResp.trim().toUpperCase();
    if (["FOLLOW UP", "FOLLOW_UP", "FOLLOWUP"].includes(upper)) {
      setIsFollowup(true);
      setStatus("FOLLOW_UP");
    } else if (["FT", "FREE TRIAL", "TRIAL"].includes(upper)) {
      setIsFollowup(false);
      setStatus("TRIAL");
    } else if (["DISPOSED", "DISPOSE"].includes(upper)) {
      setIsFollowup(false);
      setStatus("DISPOSED");
    } else if (newResp) {
      setIsFollowup(false);
      if (["UNREAD", "UNFOLLOWED", "FOLLOW_UP"].includes(status)) {
        setStatus("READ");
      }
    }
  };

  const handleStatusChange = (newStatus: string) => {
    setStatus(newStatus);
    setIsFollowup(newStatus === "FOLLOW_UP");
  };

  const handleToggleFollowup = () => {
    setIsFollowup((prev) => {
      const next = !prev;
      if (next) {
        setStatus("FOLLOW_UP");
      } else if (status === "FOLLOW_UP") {
        setStatus(lead.status && lead.status !== "FOLLOW_UP" ? lead.status : "READ");
      }
      return next;
    });
  };

  const handleSave = () => {
    setErrorMessage(null);

    const normResp = (response || "").trim().toUpperCase();
    const isSpecialTerminal = ["FT", "FREE TRIAL", "TRIAL", "DISPOSED", "DISPOSE"].includes(normResp);
    const statusChanged = status !== (lead.status || "UNREAD");
    const statusPayload = statusChanged
      ? status
      : isFollowup && !isSpecialTerminal
        ? "FOLLOW_UP"
        : undefined;

    startTransition(async () => {
      try {
        const res = await updateEmployeeLeadCallAction({
          leadId: lead.id,
          leadResponse: response || undefined,
          callbackDate: callbackDate || null,
          description: comment || undefined,
          status: statusPayload,
        });

        if (res.success) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("employee:callback-updated"));
          }
          toastSuccess("Call disposition updated successfully.");
          onSuccess();
          onClose();
        } else {
          setErrorMessage(res.error || "Failed to save call disposition.");
        }
      } catch {
        setErrorMessage("An unexpected error occurred while saving call disposition.");
      }
    });
  };

  return (
    <Modal
      open={true}
      onClose={onClose}
      size="md"
      title={
        <div className="flex items-center gap-2">
          <span>Lead Id : #{lead.id.slice(-7)}</span>
          <Badge tone="info" dot>
            Call Update
          </Badge>
        </div>
      }
      description="Record call disposition, notes, and callback schedule."
      footer={
        <div className="flex items-center justify-end gap-3 w-full">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={isPending}
            size="sm"
          >
            Close
          </Button>
          <Button
            variant="primary"
            onClick={handleSave}
            loading={isPending}
            size="sm"
          >
            Save
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Subheader: CALL RESPONSE & Last Updated */}
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium pb-2 border-b border-slate-100 dark:border-white/[0.06]">
          <span className="uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
            Call Response
          </span>
          <span>Last Updated: {formattedUpdated}</span>
        </div>
        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-medium">
            {errorMessage}
          </div>
        )}

        <div className="space-y-3.5">
          {/* Row 1: Icon + Select + Add Followup button */}
          <div className="flex items-center gap-2.5">
            <div className="flex-1 flex items-center px-3.5 py-2.5 rounded-2xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 focus-within:border-[#4F6DF5] dark:focus-within:border-[#60A5FA] transition-colors">
              <Layers className="size-4 text-[#4F6DF5] dark:text-[#60A5FA] mr-2.5 shrink-0" />
              <Select
                value={response}
                onChange={(e) => handleResponseChange(e.target.value)}
                disabled={isLoadingResponses}
                className="w-full !bg-transparent !border-0 !shadow-none !px-0 !py-0 text-xs sm:text-sm font-medium focus:!ring-0"
              >
                <option value="">-- Select Call Response --</option>
                {activeResponses.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                {response &&
                  !activeResponses.includes(response) &&
                  !["CLIENT", "CLIENTS"].includes(response.trim().toUpperCase()) && (
                    <option value={response}>{response}</option>
                  )}
              </Select>
            </div>

            <button
              type="button"
              onClick={handleToggleFollowup}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all shrink-0 cursor-pointer border ${
                isFollowup
                  ? "bg-blue-50 dark:bg-blue-950/50 border-[#4F6DF5] text-[#4F6DF5] dark:text-[#60A5FA]"
                  : "bg-white dark:bg-slate-900 border-blue-400/80 dark:border-blue-500/70 text-[#4F6DF5] dark:text-[#60A5FA] hover:bg-blue-50/60 dark:hover:bg-blue-950/30"
              }`}
            >
              {isFollowup ? (
                <>
                  <Check className="size-3.5 stroke-[2.5]" />
                  <span>Followup Active</span>
                </>
              ) : (
                <>
                  <Plus className="size-3.5 stroke-[2.5]" />
                  <span>Add Followup</span>
                </>
              )}
            </button>
          </div>

          {/* Row 2: Lead Status */}
          <div className="flex items-center px-3.5 py-2.5 rounded-2xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 focus-within:border-[#4F6DF5] dark:focus-within:border-[#60A5FA] transition-colors">
            <Layers className="size-4 text-[#4F6DF5] dark:text-[#60A5FA] mr-2.5 shrink-0" />
            <Select
              aria-label="Lead Status"
              value={status}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="w-full !bg-transparent !border-0 !shadow-none !px-0 !py-0 text-xs sm:text-sm font-medium focus:!ring-0"
            >
              <option value="UNREAD">Status: Unread</option>
              <option value="READ">Status: Read</option>
              <option value="FOLLOW_UP">Status: Followup</option>
              <option value="TRIAL">Status: Trial</option>
              <option value="DISPOSED">Status: Disposed</option>
              {lead.status &&
                !["UNREAD", "READ", "FOLLOW_UP", "TRIAL", "DISPOSED"].includes(lead.status) && (
                  <option value={lead.status}>
                    Status: {lead.status === "CLIENT" ? "Client (Confirmed)" : lead.status}
                  </option>
                )}
            </Select>
          </div>

          {/* Row 3: Scheduled Callback datetime (Retaining native datetime-local for accurate time) */}
          <div className="flex items-center px-3.5 py-2.5 rounded-2xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 focus-within:border-[#4F6DF5] dark:focus-within:border-[#60A5FA] transition-colors">
            <Calendar className="size-4 text-[#4F6DF5] dark:text-[#60A5FA] mr-2.5 shrink-0" />
            <input
              type="datetime-local"
              value={callbackDate}
              onChange={(e) => setCallbackDate(e.target.value)}
              placeholder="mm/dd/yyyy --:-- --"
              className="w-full bg-transparent text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
            />
          </div>

          {/* Row 3: Comment Notes */}
          <div className="flex items-start px-3.5 py-2.5 rounded-2xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 focus-within:border-[#4F6DF5] dark:focus-within:border-[#60A5FA] transition-colors">
            <MessageSquare className="size-4 text-[#4F6DF5] dark:text-[#60A5FA] mr-2.5 mt-0.5 shrink-0" />
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Call notes / summary..."
              className="w-full bg-transparent text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none resize-none"
            />
          </div>
        </div>
      </div>
    </Modal>
  );
}
