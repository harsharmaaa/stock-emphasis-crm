"use client";

import { useState, useTransition, useEffect } from "react";
import {
  Calendar,
  MessageSquare,
  Layers,
  Plus,
  Check,
} from "lucide-react";
import { Modal, Button, Select } from "@/src/components/ui";
import {
  updateManagerLeadCallAction,
  getActiveManagerLeadResponsesAction,
  type ManagerLeadItem,
} from "./lead-actions";

interface ManagerCallUpdateModalProps {
  lead: ManagerLeadItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function ManagerCallUpdateModal({
  lead,
  isOpen,
  onClose,
  onSuccess,
}: ManagerCallUpdateModalProps) {
  if (!isOpen || !lead) return null;

  return (
    <ManagerCallUpdateModalContent
      key={lead.id}
      lead={lead}
      onClose={onClose}
      onSuccess={onSuccess}
    />
  );
}

function ManagerCallUpdateModalContent({
  lead,
  onClose,
  onSuccess,
}: {
  lead: ManagerLeadItem;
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

  useEffect(() => {
    getActiveManagerLeadResponsesAction().then((res) => {
      if (res.success && res.leadResponses) {
        // Filter out CLIENT / Client from the dropdown options
        const filtered = res.leadResponses.filter(
          (opt) => !["CLIENT", "CLIENTS"].includes(opt.trim().toUpperCase())
        );
        setActiveResponses(filtered);
      }
      setIsLoadingResponses(false);
    });
  }, []);

  const displayDate = lead.createdAt
    ? new Date(lead.createdAt)
        .toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "2-digit",
        })
        .replace(/ /g, "-")
    : "";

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
      // If user selected any other response (like "FT", "Disposed", "Interested", "Busy", etc.),
      // automatically turn off followup (unless the user explicitly toggles + Followup manually afterwards)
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

  const handleAddFollowupClick = () => {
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
        const res = await updateManagerLeadCallAction({
          leadId: lead.id,
          leadResponse: response || undefined,
          callbackDate: callbackDate || null,
          description: comment || undefined,
          status: statusPayload,
        });

        if (res.success) {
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
      title={`Lead Disposition : # ${lead.id.slice(-7)}`}
      description={`Call Response & Followup • Registered : ${displayDate}`}
      size="lg"
    >
      <div className="space-y-4">
        {errorMessage && (
          <div className="p-3 text-xs rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300">
            {errorMessage}
          </div>
        )}

          <div className="space-y-3.5">
            {/* 1. Select Response & Add Followup Button */}
            <div className="flex items-center gap-2.5">
              <div className="flex-1 flex items-center rounded-xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 overflow-hidden focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 transition-all">
                <div className="flex items-center justify-center w-11 h-10 bg-slate-100/80 dark:bg-white/[0.05] border-r border-slate-200 dark:border-white/[0.08] text-[#4F6DF5] dark:text-[#60A5FA] shrink-0">
                  <Layers className="size-4" />
                </div>
                <Select
                  value={response}
                  onChange={(e) => handleResponseChange(e.target.value)}
                  className="w-full h-10 px-3 !bg-transparent !border-0 !shadow-none text-xs focus:!ring-0"
                >
                  {activeResponses.length === 0 && !response ? (
                    <option value="">
                      {isLoadingResponses ? "Loading responses..." : "No responses configured in Settings"}
                    </option>
                  ) : (
                    <>
                      <option value="">
                        Select Response
                      </option>
                      {response &&
                        !["CLIENT", "CLIENTS"].includes(response.trim().toUpperCase()) &&
                        !activeResponses.includes(response) && (
                        <option value={response}>
                          {response} (Existing)
                        </option>
                      )}
                      {activeResponses.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </>
                  )}
                </Select>
              </div>

              {/* Add Followup Button */}
              <button
                type="button"
                onClick={handleAddFollowupClick}
                className={`h-10 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all border ${
                  isFollowup
                    ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                    : "bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                }`}
              >
                {isFollowup ? (
                  <Check className="size-3.5" />
                ) : (
                  <Plus className="size-3.5" />
                )}
                <span>Followup</span>
              </button>
            </div>

            {/* 2. Lead Status */}
            <div className="flex items-center rounded-xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 overflow-hidden focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 transition-all">
              <div className="flex items-center justify-center w-11 h-10 bg-slate-100/80 dark:bg-white/[0.05] border-r border-slate-200 dark:border-white/[0.08] text-[#4F6DF5] dark:text-[#60A5FA] shrink-0">
                <Layers className="size-4" />
              </div>
              <Select
                aria-label="Lead Status"
                value={status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="w-full h-10 px-3 !bg-transparent !border-0 !shadow-none text-xs focus:!ring-0"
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

            {/* 3. Select Date */}
            <div className="flex items-center rounded-xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 overflow-hidden focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 transition-all">
              <div className="flex items-center justify-center w-11 h-10 bg-slate-100/80 dark:bg-white/[0.05] border-r border-slate-200 dark:border-white/[0.08] text-[#4F6DF5] dark:text-[#60A5FA] shrink-0">
                <Calendar className="size-4" />
              </div>
              <input
                type="datetime-local"
                value={callbackDate}
                onChange={(e) => setCallbackDate(e.target.value)}
                placeholder="Select Callback Date & Time"
                className="w-full h-10 px-3 bg-transparent text-xs text-slate-800 dark:text-slate-100 focus:outline-none"
              />
            </div>

            {/* 3. Description / Remarks Box */}
            <div className="flex items-start rounded-xl border border-slate-300/90 dark:border-slate-400/30 bg-white/95 dark:bg-slate-900/70 overflow-hidden focus-within:border-teal-500 focus-within:ring-2 focus-within:ring-teal-500/20 transition-all">
              <div className="flex items-center justify-center w-11 h-10 bg-slate-100/80 dark:bg-white/[0.05] border-r border-slate-200 dark:border-white/[0.08] text-[#4F6DF5] dark:text-[#60A5FA] shrink-0">
                <MessageSquare className="size-4" />
              </div>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={3}
                placeholder="Call notes / Remarks..."
                className="w-full p-2.5 bg-transparent text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 focus:outline-none resize-none"
              />
            </div>
          </div>

        {/* Action Buttons */}
        <div className="modal-footer">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="grad"
            size="sm"
            onClick={handleSave}
            loading={isPending}
            loadingText="Saving..."
          >
            Save Disposition
          </Button>
        </div>
      </div>
    </Modal>
  );
}
