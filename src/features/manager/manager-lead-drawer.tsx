"use client";

import { useState, useEffect, useCallback, useTransition } from "react";
import {
  getManagerLeadDetailsAction,
  updateManagerLeadDetailsAction,
  disposeManagerLeadAction,
  restoreManagerLeadAction,
  getActiveManagerLeadResponsesAction,
  type ManagerLeadItem,
} from "./lead-actions";
import {
  LEAD_PROFILE_OPTIONS,
  LEAD_EXPERIENCE_OPTIONS,
  cn,
} from "@/src/lib/utils";
import { usePermission } from "@/src/features/permissions/permission-context";
import { Button } from "@/src/components/ui/Button";
import { Badge } from "@/src/components/ui/Badge";
import { Field, Input, Select, Textarea } from "@/src/components/ui/Field";
import {
  User,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronDown,
  CircleOff,
  AlertTriangle,
  RotateCcw,
  CornerUpLeft,
  Plus,
  Eye,
} from "lucide-react";
import { AddFreeTrialModal, ViewTrialModal } from "@/src/features/trials/trial-modals";
import { AddPaymentModal, ViewPaymentModal } from "@/src/features/payments/payment-modals";
import { ViewLeadInvoicesModal } from "@/src/features/invoices/lead-invoices-modal";

interface ManagerLeadDrawerProps {
  leadId: string | null;
  isOpen: boolean;
  onClose: () => void;
  onLeadUpdated: () => void;
  onOpenViewInvoiceModal?: (lead: ManagerLeadItem) => void;
}

export function ManagerLeadDrawer({
  leadId,
  isOpen,
  onClose,
  onLeadUpdated,
  onOpenViewInvoiceModal,
}: ManagerLeadDrawerProps) {
  if (!isOpen || !leadId) return null;

  return (
    <ManagerLeadDrawerContent
      key={leadId}
      leadId={leadId}
      onClose={onClose}
      onLeadUpdated={onLeadUpdated}
      onOpenViewInvoiceModal={onOpenViewInvoiceModal}
    />
  );
}

type ActiveTab = "basic" | "address" | "other" | "investment";

function ManagerLeadDrawerContent({
  leadId,
  onClose,
  onLeadUpdated,
  onOpenViewInvoiceModal,
}: {
  leadId: string;
  onClose: () => void;
  onLeadUpdated: () => void;
  onOpenViewInvoiceModal?: (lead: ManagerLeadItem) => void;
}) {
  const [activeTab, setActiveTab] = useState<ActiveTab>("basic");
  const [lead, setLead] = useState<ManagerLeadItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const { can } = usePermission();
  const canTrial = can((p) => p.trial.enabled);
  const canPayment = can((p) => p.payment.enabled);
  const canAddPayment = can((p) => p.payment.enabled && p.payment.add);
  const canInvoice = can((p) => p.invoice.enabled);

  // Editable update state
  const [editResponse, setEditResponse] = useState<string>("");
  const [editSource, setEditSource] = useState<string>("");
  const [activeResponses, setActiveResponses] = useState<string[]>([]);
  const [editProfile, setEditProfile] = useState<string>("");
  const [editExperience, setEditExperience] = useState<string>("");
  const [editSegment, setEditSegment] = useState<string>("");
  const [editInvestment, setEditInvestment] = useState<string>("");
  const [editCallbackDate, setEditCallbackDate] = useState<string>("");
  const [editDescription, setEditDescription] = useState<string>("");
  const [editStatus, setEditStatus] = useState<string>("");

  // Editable personal info
  const [editName, setEditName] = useState<string>("");
  const [editMobile, setEditMobile] = useState<string>("");
  const [editEmail, setEditEmail] = useState<string>("");
  const [editAlternateMobile, setEditAlternateMobile] = useState<string>("");
  const [editCity, setEditCity] = useState<string>("");
  const [editState, setEditState] = useState<string>("");
  const [editDistrict, setEditDistrict] = useState<string>("");
  const [editPan, setEditPan] = useState<string>("");
  const [editAadhar, setEditAadhar] = useState<string>("");
  const [editGstin, setEditGstin] = useState<string>("");
  const [editOccupation, setEditOccupation] = useState<string>("");

  const [isPending, startTransition] = useTransition();
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Mark as Disposed state
  const [isConfirmingDispose, setIsConfirmingDispose] = useState(false);
  const [isDisposing, setIsDisposing] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const { permissionContext } = usePermission();
  const isMobileMasked = Boolean(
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
        !isMobileMasked
    );

  // Free Trial Modals state
  const [isTrialMenuOpen, setIsTrialMenuOpen] = useState(false);
  const [isAddTrialModalOpen, setIsAddTrialModalOpen] = useState(false);
  const [isViewTrialModalOpen, setIsViewTrialModalOpen] = useState(false);

  // Payment Modals state
  const [isPaymentMenuOpen, setIsPaymentMenuOpen] = useState(false);
  const [isAddPaymentModalOpen, setIsAddPaymentModalOpen] = useState(false);
  const [isViewPaymentModalOpen, setIsViewPaymentModalOpen] = useState(false);

  // Invoice Modal state
  const [isInvoiceMenuOpen, setIsInvoiceMenuOpen] = useState(false);
  const [isViewInvoiceModalOpen, setIsViewInvoiceModalOpen] = useState(false);

  useEffect(() => {
    getActiveManagerLeadResponsesAction().then((res) => {
      if (res.success && res.leadResponses) {
        setActiveResponses(res.leadResponses);
      }
    });
  }, []);

  const handleCloseDrawer = useCallback(() => {
    setLead(null);
    setSaveSuccess(null);
    setSaveError(null);
    setFetchError(null);
    setIsConfirmingDispose(false);
    onClose();
  }, [onClose]);

  // Close drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleCloseDrawer();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseDrawer]);

  // Load lead details on mount
  useEffect(() => {
    let isMounted = true;

    getManagerLeadDetailsAction(leadId)
      .then((res) => {
        if (!isMounted) return;
        setLoading(false);
        if (res.success && res.lead) {
          const l = res.lead;
          setLead(l);
          setEditName(l.name || "");
          setEditMobile(l.mobile || "");
          setEditEmail(l.email || "");
          setEditAlternateMobile(l.alternateMobile || "");
          setEditCity(l.city || "");
          setEditState(l.state || "");
          setEditDistrict(l.district || "");
          setEditPan(l.pan || "");
          setEditAadhar(l.aadhar || "");
          setEditGstin(l.gstin || "");
          setEditOccupation(l.occupation || "");
          setEditResponse(l.leadResponse || "");
          setEditSource(l.leadSource || "");
          setEditProfile(l.profile || "");
          setEditExperience(l.experience || "");
          setEditSegment(l.segment || "");
          setEditInvestment(l.investment || "");
          setEditCallbackDate(l.callbackDate ? l.callbackDate.slice(0, 16) : "");
          setEditDescription(l.description || "");
          setEditStatus(l.status || "UNFOLLOWED");
        } else {
          setFetchError(res.error || "Lead not found");
        }
      })
      .catch(() => {
        if (!isMounted) return;
        setLoading(false);
        setFetchError("Failed to fetch lead details");
      });

    return () => {
      isMounted = false;
    };
  }, [leadId]);

  const handleSave = () => {
    if (!leadId) return;
    setSaveError(null);
    setSaveSuccess(null);

    startTransition(async () => {
      try {
        const res = await updateManagerLeadDetailsAction({
          leadId,
          name: editName,
          ...(canEditMobile ? { mobile: editMobile || null } : {}),
          email: editEmail || null,
          alternateMobile: editAlternateMobile || null,
          city: editCity || null,
          state: editState || null,
          district: editDistrict || null,
          pan: editPan || null,
          aadhar: editAadhar || null,
          gstin: editGstin || null,
          occupation: editOccupation || null,
          segment: editSegment || null,
          investment: editInvestment || null,
          profile: editProfile || null,
          experience: editExperience || null,
          leadResponse: editResponse || null,
          leadSource: editSource || null,
          callbackDate: editCallbackDate || null,
          description: editDescription || null,
          status: editStatus,
        });

        if (res.success) {
          setSaveSuccess("Lead details updated successfully.");
          onLeadUpdated();
        } else {
          setSaveError(res.error || "Failed to update lead details.");
        }
      } catch {
        setSaveError("An unexpected error occurred while saving.");
      }
    });
  };

  const handleDisposeConfirm = async () => {
    if (!leadId) return;
    setIsDisposing(true);
    setSaveError(null);
    try {
      const res = await disposeManagerLeadAction({ leadId });
      if (res.success) {
        setEditStatus("DISPOSED");
        setIsConfirmingDispose(false);
        setSaveSuccess("Lead has been marked as Disposed.");
        onLeadUpdated();
      } else {
        setSaveError(res.error || "Failed to dispose lead.");
      }
    } catch {
      setSaveError("An unexpected error occurred while disposing lead.");
    } finally {
      setIsDisposing(false);
    }
  };

  const handleRestoreLead = async (targetStatus: "READ" | "UNREAD" = "READ") => {
    if (!leadId) return;
    setIsRestoring(true);
    setSaveError(null);
    setSaveSuccess(null);
    try {
      const res = await restoreManagerLeadAction({
        leadId,
        targetStatus,
      });
      if (res.success) {
        setEditStatus(targetStatus);
        if (lead) {
          setLead({ ...lead, status: targetStatus });
        }
        setSaveSuccess(`Lead successfully restored to ${targetStatus === "UNREAD" ? "Unread" : "Read"}!`);
        onLeadUpdated();
      } else {
        setSaveError(res.error || "Failed to restore lead.");
      }
    } catch {
      setSaveError("An unexpected error occurred while restoring lead.");
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 lg:p-6"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
        onClick={handleCloseDrawer}
      />

      {/* Centered Wide Modal Container */}
      <div className="relative w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#0c1220] rounded-2xl shadow-2xl border border-slate-200 dark:border-white/[0.1] flex flex-col overflow-hidden z-10 animate-in zoom-in-95 fade-in duration-150">
        {/* Top Action Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-slate-50/80 dark:bg-white/[0.02]">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCloseDrawer}
              className="gap-1.5 rounded-xl border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
            >
              <CornerUpLeft className="size-3.5" />
              <span>Back</span>
            </Button>

            <div className="flex items-center gap-2 min-w-0">
              <div className="size-8 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold text-xs border border-blue-500/20 shrink-0">
                {lead?.name ? lead.name.slice(0, 2).toUpperCase() : <User className="size-4" />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                    {loading ? "Loading lead details..." : lead?.name || "Lead Details"}
                  </h2>
                  {lead && (
                    <Badge
                      tone={editStatus === "DISPOSED" ? "err" : "info"}
                      className="text-[10px] font-bold uppercase tracking-wide shrink-0"
                    >
                      {editStatus || lead.status}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Trial Dropdown Button */}
            {lead && canTrial && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsTrialMenuOpen((prev) => !prev);
                    setIsPaymentMenuOpen(false);
                    setIsInvoiceMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 active:scale-95 transition-all cursor-pointer shadow-xs"
                >
                  <span>Trial</span>
                  <ChevronDown className={`size-3.5 transition-transform ${isTrialMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {isTrialMenuOpen && (
                  <div
                    className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1"
                    onClick={() => setIsTrialMenuOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => setIsAddTrialModalOpen(true)}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-blue-500/10 hover:text-blue-700 dark:hover:text-blue-300 transition-colors text-left cursor-pointer"
                    >
                      <Plus className="size-3.5 text-blue-600 dark:text-blue-400 stroke-[2.5]" />
                      <span>Add Free Trial</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsViewTrialModalOpen(true)}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-blue-500/10 hover:text-blue-700 dark:hover:text-blue-300 transition-colors text-left cursor-pointer"
                    >
                      <Eye className="size-3.5 text-blue-600 dark:text-blue-400" />
                      <span>View Trial</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Payment Dropdown Button */}
            {lead && canPayment && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsPaymentMenuOpen((prev) => !prev);
                    setIsTrialMenuOpen(false);
                    setIsInvoiceMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 active:scale-95 transition-all cursor-pointer shadow-xs"
                >
                  <span>Payment</span>
                  <ChevronDown className={`size-3.5 transition-transform ${isPaymentMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {isPaymentMenuOpen && (
                  <div
                    className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1"
                    onClick={() => setIsPaymentMenuOpen(false)}
                  >
                    {canAddPayment && (
                      <button
                        type="button"
                        onClick={() => setIsAddPaymentModalOpen(true)}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-emerald-500/10 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors text-left cursor-pointer"
                      >
                        <Plus className="size-3.5 text-emerald-600 dark:text-emerald-400 stroke-[2.5]" />
                        <span>Add Payment</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setIsViewPaymentModalOpen(true)}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-blue-500/10 hover:text-blue-700 dark:hover:text-blue-300 transition-colors text-left cursor-pointer"
                    >
                      <Eye className="size-3.5 text-blue-600 dark:text-blue-400" />
                      <span>View Payment</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Invoice Dropdown Button */}
            {lead && canInvoice && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsInvoiceMenuOpen((prev) => !prev);
                    setIsTrialMenuOpen(false);
                    setIsPaymentMenuOpen(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 active:scale-95 transition-all cursor-pointer shadow-xs"
                >
                  <span>Invoice</span>
                  <ChevronDown className={`size-3.5 transition-transform ${isInvoiceMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {isInvoiceMenuOpen && (
                  <div
                    className="absolute right-0 top-full mt-1.5 w-44 rounded-xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-white/[0.1] shadow-2xl p-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 space-y-1"
                    onClick={() => setIsInvoiceMenuOpen(false)}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (onOpenViewInvoiceModal) onOpenViewInvoiceModal(lead);
                        else setIsViewInvoiceModalOpen(true);
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-blue-500/10 hover:text-blue-700 dark:hover:text-blue-300 transition-colors text-left cursor-pointer"
                    >
                      <Eye className="size-3.5 text-blue-600 dark:text-blue-400" />
                      <span>View Invoice</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Metadata Strip */}
        {lead && !loading && (
          <div className="px-5 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.01] flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Lead Owner:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {lead.assignedTo?.name || "Unassigned"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Team:</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {lead.team?.name || "No Team"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Mobile:</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                {lead.mobile || "—"}
              </span>
            </div>
            {editSource && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 dark:text-slate-400 font-medium">Source:</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{editSource}</span>
              </div>
            )}
          </div>
        )}

        {/* Status / Alert Banners */}
        {(fetchError || saveSuccess || saveError || (!loading && lead && (editStatus === "DISPOSED" || isConfirmingDispose))) && (
          <div className="px-5 pt-3 space-y-2.5 shrink-0">
            {fetchError && !loading && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2.5">
                <AlertCircle className="size-4 shrink-0" />
                <span>{fetchError}</span>
              </div>
            )}

            {saveSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>{saveSuccess}</span>
              </div>
            )}

            {saveError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            {!loading && lead && editStatus === "DISPOSED" && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                    <CircleOff className="size-4" />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">This Lead is Disposed</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Restore this lead to reactivate it back into your team&apos;s active working views.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => handleRestoreLead("READ")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isRestoring ? <Loader2 className="size-3.5 animate-spin" /> : <RotateCcw className="size-3.5" />}
                    <span>Restore to Read</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => handleRestoreLead("UNREAD")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-white/[0.08] hover:bg-slate-300 dark:hover:bg-white/[0.12] text-slate-800 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <span>Restore as Unread</span>
                  </button>
                </div>
              </div>
            )}

            {!loading && lead && editStatus !== "DISPOSED" && isConfirmingDispose && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="size-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300">Confirm Lead Disposition</p>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      Marking this lead as Disposed will update its status to DISPOSED across team telemetry.
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isDisposing}
                    onClick={handleDisposeConfirm}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {isDisposing && <Loader2 className="size-3 animate-spin" />}
                    <span>Confirm</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsConfirmingDispose(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 dark:bg-white/[0.08] text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-white/[0.12] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Content: Left Vertical Tabs + Right Form Area */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {loading ? (
            <div className="flex-1 py-20 flex flex-col items-center justify-center text-slate-600 dark:text-slate-400 gap-3">
              <Loader2 className="size-8 animate-spin text-blue-500" />
              <span className="text-xs font-medium">Fetching team lead details...</span>
            </div>
          ) : !lead ? (
            <div className="flex-1 p-6 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              {fetchError || "Unable to load lead details."}
            </div>
          ) : (
            <>
              {/* Left Vertical Navigation Tabs */}
              <aside className="w-full md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.015] p-3 flex md:flex-col gap-1 overflow-x-auto">
                {(
                  [
                    { id: "basic", label: "Basic Details" },
                    { id: "address", label: "Address" },
                    { id: "other", label: "Other" },
                    { id: "investment", label: "Investment" },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left whitespace-nowrap transition-all cursor-pointer",
                        isActive
                          ? "bg-blue-600 text-white shadow-sm shadow-blue-600/20 dark:bg-blue-600 dark:text-white"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/[0.06] hover:text-slate-900 dark:hover:text-white"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </aside>

              {/* Right Form Content */}
              <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 bg-white dark:bg-[#0c1220]">
                {activeTab === "basic" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Full Name">
                      <Input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Enter full name"
                      />
                    </Field>

                    <Field label="Mobile Number">
                      {canEditMobile && !isMobileMasked ? (
                        <Input
                          type="tel"
                          value={editMobile}
                          onChange={(e) => setEditMobile(e.target.value)}
                          placeholder="10-digit mobile number"
                          className="font-mono"
                        />
                      ) : (
                        <Input
                          type="text"
                          value={lead.mobile || ""}
                          readOnly
                          disabled
                          className="font-mono opacity-75 cursor-not-allowed bg-slate-100 dark:bg-white/[0.03]"
                        />
                      )}
                    </Field>

                    <Field label="Alternate Mobile">
                      <Input
                        type="tel"
                        value={editAlternateMobile}
                        onChange={(e) => setEditAlternateMobile(e.target.value)}
                        placeholder="Alternate phone number"
                        className="font-mono"
                      />
                    </Field>

                    <Field label="Email Address">
                      <Input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        placeholder="client@example.com"
                      />
                    </Field>

                    <Field label="Lifecycle Status">
                      <Select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value)}
                      >
                        <option value="UNFOLLOWED">Unfollowed</option>
                        <option value="UNREAD">Unread</option>
                        <option value="READ">Read</option>
                        <option value="FOLLOW_UP">Followup</option>
                        <option value="TRIAL">Trial</option>
                        <option value="CLIENT">Client</option>
                        <option value="DISPOSED">Disposed</option>
                      </Select>
                    </Field>

                    <Field label="Lead Response">
                      <Select
                        value={editResponse}
                        onChange={(e) => setEditResponse(e.target.value)}
                      >
                        <option value="">Select response...</option>
                        {activeResponses.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <Field label="Callback Date & Time">
                      <Input
                        type="datetime-local"
                        value={editCallbackDate}
                        onChange={(e) => setEditCallbackDate(e.target.value)}
                      />
                    </Field>

                    <Field label="Lead Source">
                      <Input
                        type="text"
                        value={editSource}
                        onChange={(e) => setEditSource(e.target.value)}
                        placeholder="e.g. Website / Referral"
                      />
                    </Field>

                    <div className="sm:col-span-2">
                      <Field label="Notes / Description">
                        <Textarea
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          rows={4}
                          placeholder="Add supervisor notes, disposition remarks, or customer feedback..."
                        />
                      </Field>
                    </div>
                  </div>
                )}

                {activeTab === "address" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="City">
                      <Input
                        type="text"
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                        placeholder="Enter city"
                      />
                    </Field>

                    <Field label="State">
                      <Input
                        type="text"
                        value={editState}
                        onChange={(e) => setEditState(e.target.value)}
                        placeholder="Enter state"
                      />
                    </Field>

                    <Field label="District">
                      <Input
                        type="text"
                        value={editDistrict}
                        onChange={(e) => setEditDistrict(e.target.value)}
                        placeholder="Enter district"
                      />
                    </Field>
                  </div>
                )}

                {activeTab === "other" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="PAN Card">
                      <Input
                        type="text"
                        value={editPan}
                        onChange={(e) => setEditPan(e.target.value.toUpperCase())}
                        placeholder="ABCDE1234F"
                        className="font-mono uppercase"
                      />
                    </Field>

                    <Field label="Aadhaar">
                      <Input
                        type="text"
                        value={editAadhar}
                        onChange={(e) => setEditAadhar(e.target.value)}
                        placeholder="12-digit Aadhaar"
                        className="font-mono"
                      />
                    </Field>

                    <Field label="GSTIN">
                      <Input
                        type="text"
                        value={editGstin}
                        onChange={(e) => setEditGstin(e.target.value.toUpperCase())}
                        placeholder="Enter GSTIN"
                        className="font-mono uppercase"
                      />
                    </Field>

                    <Field label="Occupation">
                      <Input
                        type="text"
                        value={editOccupation}
                        onChange={(e) => setEditOccupation(e.target.value)}
                        placeholder="e.g. Business / Salaried"
                      />
                    </Field>
                  </div>
                )}

                {activeTab === "investment" && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Client Profile">
                      <Select
                        value={editProfile}
                        onChange={(e) => setEditProfile(e.target.value)}
                      >
                        <option value="">Select profile...</option>
                        {LEAD_PROFILE_OPTIONS.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <Field label="Trading Experience">
                      <Select
                        value={editExperience}
                        onChange={(e) => setEditExperience(e.target.value)}
                      >
                        <option value="">Select experience...</option>
                        {LEAD_EXPERIENCE_OPTIONS.map((exp) => (
                          <option key={exp} value={exp}>
                            {exp}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <Field label="Segment">
                      <Input
                        type="text"
                        value={editSegment}
                        onChange={(e) => setEditSegment(e.target.value)}
                        placeholder="e.g. Equity / F&O"
                      />
                    </Field>

                    <Field label="Investment Capacity">
                      <Input
                        type="text"
                        value={editInvestment}
                        onChange={(e) => setEditInvestment(e.target.value)}
                        placeholder="e.g. 5-10 Lakhs"
                      />
                    </Field>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-white/[0.08] flex items-center justify-between gap-3 shrink-0 bg-slate-50/70 dark:bg-white/[0.02]">
          <div>
            {!loading && lead && editStatus !== "DISPOSED" && !isConfirmingDispose && (
              <button
                type="button"
                onClick={() => setIsConfirmingDispose(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 transition-colors cursor-pointer"
              >
                <CircleOff className="size-3.5" />
                <span>Mark as Disposed</span>
              </button>
            )}
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={isPending || loading || !lead}
            onClick={handleSave}
            className="gap-1.5 px-5 rounded-xl"
          >
            {isPending && <Loader2 className="size-3.5 animate-spin" />}
            <span>{isPending ? "Saving..." : "Save"}</span>
          </Button>
        </div>
      </div>

      {/* Free Trial Modals */}
      {lead && (
        <>
          <AddFreeTrialModal
            isOpen={isAddTrialModalOpen}
            onClose={() => setIsAddTrialModalOpen(false)}
            lead={lead}
            onSuccess={() => {
              onLeadUpdated();
              if (leadId) {
                getManagerLeadDetailsAction(leadId).then((leadRes) => {
                  if (leadRes.success && leadRes.lead) {
                    setLead(leadRes.lead);
                    setEditStatus(leadRes.lead.status || "UNREAD");
                  }
                });
              }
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
              if (leadId) {
                getManagerLeadDetailsAction(leadId).then((leadRes) => {
                  if (leadRes.success && leadRes.lead) {
                    setLead(leadRes.lead);
                    setEditStatus(leadRes.lead.status || "UNREAD");
                  }
                });
              }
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
