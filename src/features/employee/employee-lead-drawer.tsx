"use client";

import { useState, useEffect, useTransition, useMemo } from "react";
import {
  getEmployeeLeadDetailsAction,
  updateEmployeeLeadDetailsAction,
  disposeEmployeeLeadAction,
  restoreEmployeeLeadAction,
  getActiveEmployeeLeadResponsesAction,
  type EmployeeLeadItem,
} from "./lead-actions";
import {
  LEAD_PROFILE_OPTIONS,
  LEAD_EXPERIENCE_OPTIONS,
} from "@/src/lib/utils";
import { usePermission } from "@/src/features/permissions/permission-context";
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  RotateCcw,
  CircleOff,
  CornerUpLeft,
  PhoneCall,
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  Eye,
} from "lucide-react";
import {
  AddFreeTrialModal,
  ViewTrialModal,
} from "@/src/features/trials/trial-modals";
import {
  AddPaymentModal,
  ViewPaymentModal,
} from "@/src/features/payments/payment-modals";
import { ViewLeadInvoicesModal } from "@/src/features/invoices/lead-invoices-modal";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { Field, Input, Select, Textarea } from "@/src/components/ui/Field";
import { useToast } from "@/src/components/ui/Toast";
import { cn } from "@/src/lib/utils";

type ActiveTab = "basic" | "address" | "other" | "investment";

interface EmployeeLeadDrawerProps {
  leadId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onLeadUpdated: () => void;
  leadIds?: string[];
  onNavigateLead?: (nextId: string) => void;
  onOpenCallModal?: (lead: EmployeeLeadItem) => void;
  onOpenTimelineModal?: (lead: EmployeeLeadItem) => void;
  onOpenAddTrialModal?: (lead: EmployeeLeadItem) => void;
  onOpenViewTrialModal?: (lead: EmployeeLeadItem) => void;
  onOpenAddPaymentModal?: (lead: EmployeeLeadItem) => void;
  onOpenViewPaymentModal?: (lead: EmployeeLeadItem) => void;
  onOpenViewInvoiceModal?: (lead: EmployeeLeadItem) => void;
}

export function EmployeeLeadDrawer({
  leadId,
  isOpen,
  onClose,
  onLeadUpdated,
  leadIds = [],
  onNavigateLead,
  onOpenCallModal,
  onOpenTimelineModal,
  onOpenAddTrialModal,
  onOpenViewTrialModal,
  onOpenAddPaymentModal,
  onOpenViewPaymentModal,
}: EmployeeLeadDrawerProps) {
  if (!isOpen || !leadId) return null;

  return (
    <EmployeeLeadDrawerContent
      key={leadId}
      leadId={leadId}
      onClose={onClose}
      onLeadUpdated={onLeadUpdated}
      leadIds={leadIds}
      onNavigateLead={onNavigateLead}
      onOpenCallModal={onOpenCallModal}
      onOpenTimelineModal={onOpenTimelineModal}
      onOpenAddTrialModal={onOpenAddTrialModal}
      onOpenViewTrialModal={onOpenViewTrialModal}
      onOpenAddPaymentModal={onOpenAddPaymentModal}
      onOpenViewPaymentModal={onOpenViewPaymentModal}
    />
  );
}

function EmployeeLeadDrawerContent({
  leadId,
  onClose,
  onLeadUpdated,
  leadIds = [],
  onNavigateLead,
  onOpenCallModal,
  onOpenTimelineModal,
  onOpenAddTrialModal,
  onOpenViewTrialModal,
  onOpenAddPaymentModal,
  onOpenViewPaymentModal,
  onOpenViewInvoiceModal,
}: {
  leadId: string;
  onClose: () => void;
  onLeadUpdated: () => void;
  leadIds?: string[];
  onNavigateLead?: (nextId: string) => void;
  onOpenCallModal?: (lead: EmployeeLeadItem) => void;
  onOpenTimelineModal?: (lead: EmployeeLeadItem) => void;
  onOpenAddTrialModal?: (lead: EmployeeLeadItem) => void;
  onOpenViewTrialModal?: (lead: EmployeeLeadItem) => void;
  onOpenAddPaymentModal?: (lead: EmployeeLeadItem) => void;
  onOpenViewPaymentModal?: (lead: EmployeeLeadItem) => void;
  onOpenViewInvoiceModal?: (lead: EmployeeLeadItem) => void;
}) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("basic");
  const [lead, setLead] = useState<EmployeeLeadItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isTrialMenuOpen, setIsTrialMenuOpen] = useState(false);
  const [isPaymentMenuOpen, setIsPaymentMenuOpen] = useState(false);
  const [isInvoiceMenuOpen, setIsInvoiceMenuOpen] = useState(false);
  const [isAddTrialModalOpen, setIsAddTrialModalOpen] = useState(false);
  const [isViewTrialModalOpen, setIsViewTrialModalOpen] = useState(false);
  const [isAddPaymentModalOpen, setIsAddPaymentModalOpen] = useState(false);
  const [isViewPaymentModalOpen, setIsViewPaymentModalOpen] = useState(false);
  const [isViewInvoiceModalOpen, setIsViewInvoiceModalOpen] = useState(false);
  const { success: toastSuccess, error: toastError } = useToast();
  const { can, permissionContext } = usePermission();
  const canTrial = can((p) => p.trial.enabled);
  const canPayment = can((p) => p.payment.enabled);
  const canAddPayment = can((p) => p.payment.enabled && p.payment.add);
  const canInvoice = can((p) => p.invoice.enabled);
  const canSms = can((p) => p.sms.enabled);
  const canShowTimeline = can((p) => !p.leads.sections.hideTimeline);
  const canUpdateLead = can((p) => p.leadUpdate.enabled);
  const shouldHideMobile = Boolean(
    permissionContext &&
      !permissionContext.bypassAll &&
      permissionContext.effective.leads.sections.hideMobile
  );
  const canEditMobile =
    !permissionContext ||
    permissionContext.bypassAll ||
    Boolean(
      permissionContext.effective.leadUpdate.enabled &&
        permissionContext.effective.leadUpdate.editMobile &&
        !shouldHideMobile
    );

  // Form states across tabs
  const [name, setName] = useState<string>("");
  const [mobile, setMobile] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [altMobile, setAltMobile] = useState<string>("");
  const [dob, setDob] = useState<string>("");
  const [fatherName, setFatherName] = useState<string>("");

  const [city, setCity] = useState<string>("");
  const [state, setState] = useState<string>("");
  const [district, setDistrict] = useState<string>("");

  const [pan, setPan] = useState<string>("");
  const [aadhar, setAadhar] = useState<string>("");
  const [gstin, setGstin] = useState<string>("");
  const [occupation, setOccupation] = useState<string>("");
  const [description, setDescription] = useState<string>("");

  const [segment, setSegment] = useState<string>("");
  const [investment, setInvestment] = useState<string>("");
  const [profile, setProfile] = useState<string>("");
  const [experience, setExperience] = useState<string>("");

  const [leadResponse, setLeadResponse] = useState<string>("");
  const [leadSource, setLeadSource] = useState<string>("");
  const [callbackDate, setCallbackDate] = useState<string>("");
  const [leadStatus, setLeadStatus] = useState<string>("UNREAD");

  const [activeResponses, setActiveResponses] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [isConfirmingDispose, setIsConfirmingDispose] = useState(false);
  const [disposeReason, setDisposeReason] = useState("");
  const [isDisposing, setIsDisposing] = useState(false);

  // Calculate prev / next lead ids
  const currentIndex = useMemo(() => {
    return leadIds.indexOf(leadId);
  }, [leadIds, leadId]);

  const prevLeadId = currentIndex > 0 ? leadIds[currentIndex - 1] : null;
  const nextLeadId =
    currentIndex >= 0 && currentIndex < leadIds.length - 1
      ? leadIds[currentIndex + 1]
      : null;

  useEffect(() => {
    let isMounted = true;

    Promise.all([
      getEmployeeLeadDetailsAction(leadId),
      getActiveEmployeeLeadResponsesAction(),
    ])
      .then(([leadRes, respRes]) => {
        if (!isMounted) return;
        setLoading(false);

        if (leadRes.success && leadRes.lead) {
          const l = leadRes.lead;
          setLead(l);
          setName(l.name || "");
          setMobile(l.mobile || "");
          setEmail(l.email || "");
          setAltMobile(l.alternateMobile || "");
          setDob(l.dob ? l.dob.slice(0, 10) : "");
          setFatherName(l.fatherName || "");

          setCity(l.city || "");
          setState(l.state || "");
          setDistrict(l.district || "");

          setPan(l.pan || "");
          setAadhar(l.aadhar || "");
          setGstin(l.gstin || "");
          setOccupation(l.occupation || "");
          setDescription(l.description || "");

          setSegment(l.segment || "");
          setInvestment(l.investment || "");
          setProfile(l.profile || "");
          setExperience(l.experience || "");

          setLeadResponse(l.leadResponse || "");
          setLeadSource(l.leadSource || "DIRECT");
          setCallbackDate(l.callbackDate ? l.callbackDate.slice(0, 16) : "");
          setLeadStatus(l.status || "UNREAD");
        } else {
          setFetchError(leadRes.error || "Failed to load lead details.");
        }

        if (respRes.success && respRes.responses) {
          setActiveResponses(respRes.responses);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setLoading(false);
        setFetchError("An error occurred while loading lead details.");
      });

    return () => {
      isMounted = false;
    };
  }, [leadId]);

  const formatLastUpdated = (dateStr?: string | null) => {
    if (!dateStr) return "N/A";
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return "N/A";
    const day = String(d.getDate()).padStart(2, "0");
    const month = d.toLocaleString("en-US", { month: "short" });
    const year = String(d.getFullYear()).slice(-2);
    return `${day}-${month}-${year}`;
  };

  const handleSave = (advanceToNext: boolean = false) => {
    setSaveError(null);
    setSaveSuccess(null);

    startTransition(async () => {
      try {
        const res = await updateEmployeeLeadDetailsAction({
          leadId,
          name: name || null,
          ...(canEditMobile ? { mobile: mobile || null } : {}),
          email: email || null,
          alternateMobile: altMobile || null,
          dob: dob || null,
          fatherName: fatherName || null,
          city: city || null,
          state: state || null,
          district: district || null,
          pan: pan || null,
          aadhar: aadhar || null,
          gstin: gstin || null,
          occupation: occupation || null,
          segment: segment || null,
          investment: investment || null,
          profile: profile || null,
          experience: experience || null,
          leadResponse: leadResponse || null,
          leadSource: leadSource || null,
          callbackDate: callbackDate || null,
          description: description || null,
          status: leadStatus || undefined,
        });

        if (res.success) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("employee:callback-updated"));
          }
          setSaveSuccess("Lead details updated successfully.");
          toastSuccess("Lead details updated successfully.");
          onLeadUpdated();

          if (advanceToNext && nextLeadId && onNavigateLead) {
            onNavigateLead(nextLeadId);
          } else {
            setTimeout(() => setSaveSuccess(null), 3000);
          }
        } else {
          const errMsg = res.error || "Failed to save lead updates.";
          setSaveError(errMsg);
          toastError(errMsg);
        }
      } catch {
        const errMsg = "An unexpected error occurred while saving.";
        setSaveError(errMsg);
        toastError(errMsg);
      }
    });
  };

  const handleDispose = async () => {
    setIsDisposing(true);
    try {
      const res = await disposeEmployeeLeadAction({
        leadId,
        reason: disposeReason.trim() || undefined,
      });
      if (res.success) {
        setIsConfirmingDispose(false);
        setLeadStatus("DISPOSED");
        toastSuccess("Lead marked as disposed.");
        onLeadUpdated();
      } else {
        const errMsg = res.error || "Failed to mark lead as disposed.";
        setSaveError(errMsg);
        toastError(errMsg);
      }
    } catch {
      const errMsg = "Error disposing lead.";
      setSaveError(errMsg);
      toastError(errMsg);
    } finally {
      setIsDisposing(false);
    }
  };

  const handleRestore = async () => {
    setIsDisposing(true);
    try {
      const res = await restoreEmployeeLeadAction({
        leadId,
        targetStatus: "READ",
      });
      if (res.success) {
        setLeadStatus("READ");
        toastSuccess("Lead restored to pipeline.");
        onLeadUpdated();
      } else {
        const errMsg = res.error || "Failed to restore lead.";
        setSaveError(errMsg);
        toastError(errMsg);
      }
    } catch {
      const errMsg = "Error restoring lead.";
      setSaveError(errMsg);
      toastError(errMsg);
    } finally {
      setIsDisposing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
        onClick={onClose}
      />

      {/* Main Drawer Container */}
      <div className="relative w-full max-w-5xl rounded-2xl bg-white dark:bg-[#0c1220] border border-slate-200/90 dark:border-white/[0.1] shadow-2xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[92vh] my-auto">
        {/* TOP QUICK ACTION BUTTONS ROW */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-slate-900/40 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Previous Lead Button */}
            <Button
              variant="sec"
              size="sm"
              iconOnly
              disabled={!prevLeadId || !onNavigateLead}
              onClick={() => prevLeadId && onNavigateLead && onNavigateLead(prevLeadId)}
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white"
              title="Previous Lead"
              aria-label="Previous Lead"
            >
              <ChevronLeft className="size-4 stroke-[2.5]" />
            </Button>

            {/* Trial Dropdown Button (Compound Popover Preserved) */}
            {canTrial && (
            <div className="relative">
              <Button
                variant="sec"
                size="sm"
                onClick={() => {
                  setIsTrialMenuOpen((prev) => !prev);
                  setIsPaymentMenuOpen(false);
                  setIsInvoiceMenuOpen(false);
                }}
                className="gap-1 rounded-lg text-xs font-semibold"
              >
                <span>Trial</span>
                <ChevronDown
                  className={cn("size-3.5 transition-transform", isTrialMenuOpen && "rotate-180")}
                />
              </Button>

              {isTrialMenuOpen && (
                <div
                  className="absolute left-0 top-full mt-1.5 w-44 rounded-xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1"
                  onClick={() => setIsTrialMenuOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (lead) {
                        if (onOpenAddTrialModal) onOpenAddTrialModal(lead);
                        else setIsAddTrialModalOpen(true);
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-blue-500/10 hover:text-[#4F6DF5] dark:hover:text-[#60A5FA] transition-colors text-left cursor-pointer"
                  >
                    <Plus className="size-3.5 text-[#4F6DF5] dark:text-[#60A5FA] stroke-[2.5]" />
                    <span>Add Free Trial</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (lead) {
                        if (onOpenViewTrialModal) onOpenViewTrialModal(lead);
                        else setIsViewTrialModalOpen(true);
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-blue-500/10 hover:text-[#4F6DF5] dark:hover:text-[#60A5FA] transition-colors text-left cursor-pointer"
                  >
                    <Eye className="size-3.5 text-blue-600 dark:text-blue-400" />
                    <span>View Trial</span>
                  </button>
                </div>
              )}
            </div>
            )}

            {/* Payment Dropdown Button (Compound Popover Preserved) */}
            {canPayment && (
            <div className="relative">
              <Button
                variant="sec"
                size="sm"
                onClick={() => {
                  setIsPaymentMenuOpen((prev) => !prev);
                  setIsTrialMenuOpen(false);
                  setIsInvoiceMenuOpen(false);
                }}
                className="gap-1 rounded-lg text-xs font-semibold"
              >
                <span>Payment</span>
                <ChevronDown
                  className={cn("size-3.5 transition-transform", isPaymentMenuOpen && "rotate-180")}
                />
              </Button>

              {isPaymentMenuOpen && (
                <div
                  className="absolute left-0 top-full mt-1.5 w-48 rounded-xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1"
                  onClick={() => setIsPaymentMenuOpen(false)}
                >
                  {canAddPayment && (
                    <button
                      type="button"
                      onClick={() => {
                        if (lead) {
                          if (onOpenAddPaymentModal) onOpenAddPaymentModal(lead);
                          else setIsAddPaymentModalOpen(true);
                        }
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors text-left cursor-pointer"
                    >
                      <Plus className="size-3.5" />
                      <span>Add Payment</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      if (lead) {
                        if (onOpenViewPaymentModal) onOpenViewPaymentModal(lead);
                        else setIsViewPaymentModalOpen(true);
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left cursor-pointer"
                  >
                    <Eye className="size-3.5" />
                    <span>View Payment</span>
                  </button>
                </div>
              )}
            </div>
            )}

            {/* Invoice Dropdown Button */}
            {canInvoice && (
            <div className="relative">
              <Button
                variant="sec"
                size="sm"
                onClick={() => {
                  setIsInvoiceMenuOpen((prev) => !prev);
                  setIsTrialMenuOpen(false);
                  setIsPaymentMenuOpen(false);
                }}
                className="gap-1 rounded-lg text-xs font-semibold"
              >
                <span>Invoice</span>
                <ChevronDown
                  className={cn("size-3.5 transition-transform", isInvoiceMenuOpen && "rotate-180")}
                />
              </Button>

              {isInvoiceMenuOpen && (
                <div
                  className="absolute left-0 top-full mt-1.5 w-44 rounded-xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1"
                  onClick={() => setIsInvoiceMenuOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (lead) {
                        if (onOpenViewInvoiceModal) onOpenViewInvoiceModal(lead);
                        else setIsViewInvoiceModalOpen(true);
                      }
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-600 dark:hover:text-blue-400 transition-colors text-left cursor-pointer"
                  >
                    <Eye className="size-3.5" />
                    <span>View Invoice</span>
                  </button>
                </div>
              )}
            </div>
            )}

            {/* SMS Dropdown Button */}
            {canSms && (
            <div className="relative">
              <Button
                variant="sec"
                size="sm"
                className="gap-1 rounded-lg text-xs font-semibold"
              >
                <span>SMS</span>
                <ChevronDown className="size-3.5" />
              </Button>
            </div>
            )}

            {/* Calls Button */}
            <Button
              variant="sec"
              size="sm"
              onClick={() => lead && onOpenCallModal && onOpenCallModal(lead)}
              className="gap-1 rounded-lg text-xs font-semibold"
            >
              <PhoneCall className="size-3.5 text-[#4F6DF5]" />
              <span>Calls</span>
            </Button>

            {/* Timeline Button */}
            {canShowTimeline && (
              <Button
                variant="sec"
                size="sm"
                onClick={() => lead && onOpenTimelineModal && onOpenTimelineModal(lead)}
                className="gap-1 rounded-lg text-xs font-semibold"
              >
                <History className="size-3.5 text-[#4F6DF5]" />
                <span>Timeline</span>
              </Button>
            )}
          </div>

          {/* Right Action Icons: Dispose, Go Back, Next */}
          <div className="flex items-center gap-1.5">
            {canUpdateLead && (leadStatus === "DISPOSED" ? (
              <Button
                variant="sec"
                size="sm"
                iconOnly
                disabled={isDisposing}
                onClick={handleRestore}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-300"
                title="Restore Lead"
                aria-label="Restore Lead"
              >
                <RotateCcw className="size-4" />
              </Button>
            ) : (
              <Button
                variant="sec"
                size="sm"
                iconOnly
                onClick={() => setIsConfirmingDispose((prev) => !prev)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:text-rose-700 dark:hover:text-rose-300"
                title="Dispose Lead"
                aria-label="Dispose Lead"
              >
                <CircleOff className="size-4" />
              </Button>
            ))}

            {/* Go Back Button */}
            <Button
              variant="sec"
              size="sm"
              onClick={onClose}
              className="gap-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white"
            >
              <CornerUpLeft className="size-3.5" />
              <span>Go Back</span>
            </Button>

            {/* Next Lead Button */}
            <Button
              variant="sec"
              size="sm"
              iconOnly
              disabled={!nextLeadId || !onNavigateLead}
              onClick={() => nextLeadId && onNavigateLead && onNavigateLead(nextLeadId)}
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white"
              title="Next Lead"
              aria-label="Next Lead"
            >
              <ChevronRight className="size-4 stroke-[2.5]" />
            </Button>
          </div>
        </div>

        {/* METADATA STRIP */}
        <div className="px-6 py-3 bg-slate-50/70 dark:bg-slate-900/60 border-b border-slate-200/80 dark:border-white/[0.08] flex items-center justify-between flex-wrap gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <span className="text-slate-600 dark:text-slate-400 font-normal">@</span>
              <span className="font-medium text-slate-600 dark:text-slate-300">Lead Owner:</span>
              <span className="font-bold text-slate-900 dark:text-white">
                {lead?.assignedTo?.name || "Unassigned"}
              </span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium">Lead Source:</span>{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {leadSource || "DIRECT"}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <div className="text-xs font-mono text-[#4F6DF5] dark:text-[#60A5FA] font-bold">
              Lead Id: #{lead ? (lead.id.length > 8 ? lead.id.slice(-8).toUpperCase() : lead.id) : "..."}
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
              Last Updated: {formatLastUpdated(lead?.updatedAt || lead?.createdAt)}
            </div>
            <div className="flex items-center gap-2 pt-0.5">
              <Button
                variant="sec"
                size="sm"
                onClick={() => lead && onOpenCallModal && onOpenCallModal(lead)}
                className="gap-1 px-2.5 py-1 h-7 text-xs font-medium text-[#4F6DF5] dark:text-[#60A5FA]"
              >
                <Plus className="size-3 stroke-[2.5]" />
                <span>Add to Followup</span>
              </Button>

              <Badge tone="info" dot>
                @{leadStatus}
              </Badge>
            </div>
          </div>
        </div>

        {/* Dispose confirmation bar if triggered */}
        {isConfirmingDispose && (
          <div className="px-6 py-2.5 bg-rose-500/10 border-b border-rose-500/20 flex items-center justify-between gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2 flex-1">
              <span className="text-xs font-bold text-rose-600 dark:text-rose-400 shrink-0">
                Disposal reason:
              </span>
              <Input
                type="text"
                placeholder="Optional disposal reason..."
                value={disposeReason}
                onChange={(e) => setDisposeReason(e.target.value)}
                className="text-xs flex-1 max-w-md h-8"
              />
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="danger"
                size="sm"
                disabled={isDisposing}
                onClick={handleDispose}
                className="text-xs font-bold h-8 px-3"
              >
                {isDisposing ? "Disposing..." : "Confirm Dispose"}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsConfirmingDispose(false)}
                className="text-xs font-medium h-8 px-2.5"
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {/* MAIN BODY: LEFT TABS & RIGHT PANELS */}
        <div className="flex-1 overflow-y-auto p-6 flex flex-col md:flex-row gap-6">
          {loading ? (
            <div className="py-24 w-full flex flex-col items-center justify-center gap-2 text-slate-600 dark:text-slate-400 text-xs">
              <Loader2 className="size-8 animate-spin text-[#4F6DF5]" />
              <span>Loading lead details...</span>
            </div>
          ) : fetchError ? (
            <div className="w-full p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2">
              <AlertCircle className="size-4 shrink-0" />
              <span>{fetchError}</span>
            </div>
          ) : (
            <>
              {/* Left Vertical Tabs */}
              <div className="w-full md:w-56 shrink-0 flex flex-row md:flex-col gap-1.5">
                {[
                  { id: "basic", label: "Basic Details" },
                  { id: "address", label: "Address" },
                  { id: "other", label: "Other" },
                  { id: "investment", label: "Investment" },
                ].map((t) => {
                  const isActive = activeTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id as ActiveTab)}
                      className={cn(
                        "w-full px-4 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer",
                        isActive
                          ? "bg-[#4F6DF5] text-white shadow-sm font-bold"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                      )}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* Right Panel Forms */}
              <div className="flex-1 space-y-4">
                {saveSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs flex items-center gap-2 animate-in fade-in duration-150">
                    <CheckCircle2 className="size-4 shrink-0" />
                    <span>{saveSuccess}</span>
                  </div>
                )}

                {saveError && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-center gap-2 animate-in fade-in duration-150">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{saveError}</span>
                  </div>
                )}

                {/* 1. INVESTMENT TAB PANEL */}
                {activeTab === "investment" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-2">
                    {/* Segment */}
                    <Field label="Segment">
                      <Input
                        type="text"
                        value={segment}
                        onChange={(e) => setSegment(e.target.value)}
                        placeholder="e.g. Cash, Futures, Options"
                        className="text-xs"
                      />
                    </Field>

                    {/* Investment */}
                    <Field label="Investment">
                      <div className="relative">
                        <span className="absolute left-3 top-2.5 text-xs font-semibold text-slate-600 dark:text-slate-400">₹</span>
                        <Input
                          type="text"
                          value={investment}
                          onChange={(e) => setInvestment(e.target.value)}
                          placeholder="Investment amount"
                          className="pl-7 text-xs font-mono"
                        />
                      </div>
                    </Field>

                    {/* Profile */}
                    <Field label="Profile">
                      <Select
                        value={profile}
                        onChange={(e) => setProfile(e.target.value)}
                        className="text-xs"
                      >
                        <option value="">Select Profile</option>
                        {LEAD_PROFILE_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    {/* Experience */}
                    <Field label="Experience">
                      <Select
                        value={experience}
                        onChange={(e) => setExperience(e.target.value)}
                        className="text-xs"
                      >
                        <option value="">Not Started</option>
                        {LEAD_EXPERIENCE_OPTIONS.map((exp) => (
                          <option key={exp} value={exp}>
                            {exp}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  </div>
                )}

                {/* 2. BASIC DETAILS TAB PANEL */}
                {activeTab === "basic" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-2">
                    <Field label="Full Name">
                      <Input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Client full name"
                        className="text-xs"
                      />
                    </Field>

                    <Field label="Mobile Number">
                      <Input
                        type="text"
                        readOnly={!canEditMobile || shouldHideMobile}
                        value={canEditMobile && !shouldHideMobile ? mobile : lead?.mobile || ""}
                        onChange={(e) => {
                          if (canEditMobile && !shouldHideMobile) {
                            setMobile(e.target.value);
                          }
                        }}
                        placeholder="10-digit mobile number"
                        className={cn(
                          "text-xs font-mono",
                          (!canEditMobile || shouldHideMobile) &&
                            "opacity-70 cursor-not-allowed select-none bg-slate-100 dark:bg-slate-900/80"
                        )}
                      />
                    </Field>

                    <Field label="Email Address">
                      <Input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="client@example.com"
                        className="text-xs"
                      />
                    </Field>

                    <Field label="Alternate Mobile">
                      <Input
                        type="text"
                        value={altMobile}
                        onChange={(e) => setAltMobile(e.target.value)}
                        placeholder="Secondary contact number"
                        className="text-xs font-mono"
                      />
                    </Field>

                    <Field label="Date of Birth">
                      <Input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="text-xs"
                      />
                    </Field>

                    <Field label="Father's Name">
                      <Input
                        type="text"
                        value={fatherName}
                        onChange={(e) => setFatherName(e.target.value)}
                        placeholder="Father's full name"
                        className="text-xs"
                      />
                    </Field>
                  </div>
                )}

                {/* 3. ADDRESS TAB PANEL */}
                {activeTab === "address" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-2">
                    <Field label="City">
                      <Input
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="City"
                        className="text-xs"
                      />
                    </Field>

                    <Field label="State">
                      <Input
                        type="text"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        placeholder="State"
                        className="text-xs"
                      />
                    </Field>

                    <Field label="District">
                      <Input
                        type="text"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        placeholder="District"
                        className="text-xs"
                      />
                    </Field>
                  </div>
                )}

                {/* 4. OTHER TAB PANEL */}
                {activeTab === "other" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-2">
                    <Field label="PAN">
                      <Input
                        type="text"
                        value={pan}
                        onChange={(e) => setPan(e.target.value.toUpperCase())}
                        placeholder="ABCDE1234F"
                        className="text-xs font-mono uppercase"
                      />
                    </Field>

                    <Field label="Aadhaar">
                      <Input
                        type="text"
                        value={aadhar}
                        onChange={(e) => setAadhar(e.target.value)}
                        placeholder="12-digit Aadhaar"
                        className="text-xs font-mono"
                      />
                    </Field>

                    <Field label="GSTIN">
                      <Input
                        type="text"
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        placeholder="22AAAAA0000A1Z5"
                        className="text-xs font-mono uppercase"
                      />
                    </Field>

                    <Field label="Occupation">
                      <Input
                        type="text"
                        value={occupation}
                        onChange={(e) => setOccupation(e.target.value)}
                        placeholder="Business / Salaried / Professional"
                        className="text-xs"
                      />
                    </Field>

                    <Field label="Call Response">
                      <Select
                        value={leadResponse}
                        onChange={(e) => setLeadResponse(e.target.value)}
                        className="text-xs"
                      >
                        <option value="">Select Response</option>
                        {activeResponses.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <Field label="Notes / Description" className="sm:col-span-2">
                      <Textarea
                        rows={3}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Additional notes about lead preferences, discussion details..."
                        className="text-xs resize-none"
                      />
                    </Field>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* BOTTOM ACTION BUTTONS & FOOTER */}
        <div className="px-6 py-4 border-t border-slate-200/80 dark:border-white/[0.08] bg-slate-50/40 dark:bg-slate-900/30 flex flex-col items-center justify-center gap-2">
          <div className="flex items-center gap-3">
            <Button
              variant="primary"
              size="md"
              disabled={isPending || loading}
              loading={isPending}
              onClick={() => handleSave(false)}
              className="px-6 rounded-xl font-bold bg-[#4F6DF5] hover:bg-[#3b5bd9]"
            >
              Save
            </Button>
          </div>

          <div className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">
            &copy; Stock Emphasis v4.2.0. All rights reserved.
          </div>
        </div>
      </div>

      {lead && (
        <>
          <AddFreeTrialModal
            isOpen={isAddTrialModalOpen}
            onClose={() => setIsAddTrialModalOpen(false)}
            lead={lead}
            onSuccess={() => {
              onLeadUpdated();
              getEmployeeLeadDetailsAction(leadId).then((leadRes) => {
                if (leadRes.success && leadRes.lead) {
                  setLead(leadRes.lead);
                  setLeadStatus(leadRes.lead.status || "UNREAD");
                }
              });
            }}
          />
          <ViewTrialModal
            isOpen={isViewTrialModalOpen}
            onClose={() => setIsViewTrialModalOpen(false)}
            lead={lead}
          />
          <AddPaymentModal
            isOpen={isAddPaymentModalOpen}
            onClose={() => setIsAddPaymentModalOpen(false)}
            lead={lead}
            onSuccess={() => {
              onLeadUpdated();
              getEmployeeLeadDetailsAction(leadId).then((leadRes) => {
                if (leadRes.success && leadRes.lead) {
                  setLead(leadRes.lead);
                  setLeadStatus(leadRes.lead.status || "UNREAD");
                }
              });
            }}
          />
          <ViewPaymentModal
            isOpen={isViewPaymentModalOpen}
            onClose={() => setIsViewPaymentModalOpen(false)}
            lead={lead}
          />
          <ViewLeadInvoicesModal
            isOpen={isViewInvoiceModalOpen}
            onClose={() => setIsViewInvoiceModalOpen(false)}
            lead={lead}
          />
        </>
      )}
    </div>
  );
}
