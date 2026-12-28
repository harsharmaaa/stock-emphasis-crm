"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Search,
  ChevronDown,
  Check,
  Lock,
  Sparkles,
  UserCheck2,
  Users,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  PageHeader,
  Card,
  Button,
  Badge,
  Tabs,
  Input,
  EmptyState,
  useToast,
} from "@/src/components/ui";
import { cn } from "@/src/lib/utils";
import { getDefaultProfilePermissions } from "./defaults";
import type {
  PermissionMatrix,
  PermissionProfileOption,
  PermissionEmployeeOption,
  EffectivePermissionsResult,
  LeadScopeMode,
  LeadAccessLevel,
  LeadsSectionPermissions,
} from "./types";
import {
  saveMasterPermissionsAction,
  getProfilePermissionsAction,
  saveProfilePermissionsAction,
  getEmployeeEffectivePermissionsAction,
} from "./actions";

type PermissionsTab = "MASTER" | "PROFILE" | "EMPLOYEE";

interface PermissionsClientProps {
  initialMaster: PermissionMatrix;
  initialProfiles: PermissionProfileOption[];
  initialEmployees: PermissionEmployeeOption[];
}

type BooleanModuleKey = Exclude<keyof PermissionMatrix, "leads">;

interface FieldSpec {
  key: string;
  label: string;
}

interface ModuleSpec {
  key: BooleanModuleKey;
  title: string;
  description: string;
  fields: FieldSpec[];
}

const LEADS_SECTION_FIELDS: Array<{ key: keyof LeadsSectionPermissions; label: string }> = [
  { key: "unreadRead", label: "Unread / Read" },
  { key: "followups", label: "Followups" },
  { key: "trials", label: "Trials" },
  { key: "clients", label: "Clients" },
  { key: "disposedLeads", label: "Disposed Leads" },
  { key: "deletedLeads", label: "Deleted Leads" },
  { key: "unallocatedLeads", label: "Unallocated Leads" },
  { key: "addLead", label: "Add Lead" },
  { key: "hideMobile", label: "Hide Mobile" },
  { key: "hideTimeline", label: "Hide Timeline" },
  { key: "changeUser", label: "Change User" },
  { key: "clientPortal", label: "Client Portal" },
];

const MODULE_SPECS: ModuleSpec[] = [
  {
    key: "trial",
    title: "Trial",
    description: "Free trial lifecycle, auto-approval, and approval authority.",
    fields: [
      { key: "stopRun", label: "Stop / Run" },
      { key: "autoApproval", label: "Auto Approval" },
      { key: "approveTrials", label: "Approve Trials" },
    ],
  },
  {
    key: "payment",
    title: "Payment",
    description: "Payment entry, approval, and mandatory KYC/client validation rules.",
    fields: [
      { key: "add", label: "Add" },
      { key: "edit", label: "Edit" },
      { key: "approve", label: "Approve" },
      { key: "emailMandatory", label: "Email Mandatory" },
      { key: "panMandatory", label: "PAN Mandatory" },
      { key: "aadhaarMandatory", label: "Aadhaar Mandatory" },
      { key: "dobMandatory", label: "DOB Mandatory" },
      { key: "agreementMandatory", label: "Agreement Mandatory" },
      { key: "addAnotherClientsPayment", label: "Add Another Client's Payment" },
      { key: "viewComments", label: "View Comments" },
    ],
  },
  {
    key: "invoice",
    title: "Invoice",
    description: "Invoice generation, updates, downloads, and approval controls.",
    fields: [
      { key: "update", label: "Edit / Update" },
      { key: "stopRun", label: "Stop / Run" },
      { key: "download", label: "Download" },
      { key: "invoiceSettings", label: "Invoice Settings" },
      { key: "approve", label: "Approve" },
      { key: "viewComments", label: "View Comments" },
    ],
  },
  {
    key: "leadUpdate",
    title: "Lead Update",
    description: "Lead fetching, deletion, and click-to-call actions.",
    fields: [
      { key: "leadFetch", label: "Lead Fetch" },
      { key: "leadDelete", label: "Lead Delete" },
      { key: "clickToCall", label: "Click to Call" },
    ],
  },
  {
    key: "leadUpload",
    title: "Lead Upload & Allotment",
    description: "Lead sources, fetch limits, manual allotment, and auto-recycle.",
    fields: [
      { key: "leadSourceEnabled", label: "Lead Source Enabled" },
      { key: "leadSourceAddUpdate", label: "Lead Source Add / Update" },
      { key: "leadSourceAllSource", label: "Lead Source All Source" },
      { key: "leadSourceDelete", label: "Lead Source Delete" },
      { key: "fetchLimitEnabled", label: "Fetch Limit Enabled" },
      { key: "fetchLimitAddUpdate", label: "Fetch Limit Add / Update" },
      { key: "fetchLimitDelete", label: "Fetch Limit Delete" },
      { key: "leadAllotment", label: "Lead Allotment" },
      { key: "autoAllotmentSetting", label: "Auto Allotment Setting" },
      { key: "autoRecycleSetting", label: "Auto Recycle Setting" },
    ],
  },
  {
    key: "leadOperation",
    title: "Lead Operation",
    description: "Bulk lead transfer, recycling, export, dispose, and deletion.",
    fields: [
      { key: "leadTransfer", label: "Lead Transfer" },
      { key: "sourceTransfer", label: "Source Transfer" },
      { key: "leadRecycle", label: "Lead Recycle" },
      { key: "export", label: "Export" },
      { key: "bulkDispose", label: "Bulk Dispose" },
      { key: "bulkDelete", label: "Bulk Delete" },
      { key: "deleteForever", label: "Delete Forever" },
    ],
  },
  {
    key: "compliance",
    title: "Compliance",
    description: "Client agreements, risk profile management (RPM), and KYC.",
    fields: [
      { key: "agreementEnabled", label: "Agreement Enabled" },
      { key: "agreementUpload", label: "Agreement Upload" },
      { key: "agreementApprove", label: "Agreement Approve" },
      { key: "rpmEnabled", label: "RPM Enabled" },
      { key: "rpmAdd", label: "RPM Add" },
      { key: "rpmUpdate", label: "RPM Update" },
      { key: "rpmDownload", label: "RPM Download" },
      { key: "kycEnabled", label: "KYC Enabled" },
      { key: "kycUpload", label: "KYC Upload" },
    ],
  },
  {
    key: "sms",
    title: "SMS",
    description: "SMS templates, custom messaging, and delivery logs.",
    fields: [
      { key: "sendTemplate", label: "Send Template" },
      { key: "customSms", label: "Custom SMS" },
      { key: "smsLogs", label: "SMS Logs" },
    ],
  },
  {
    key: "email",
    title: "Email",
    description: "Outbound email template dispatch.",
    fields: [{ key: "sendTemplate", label: "Send Template" }],
  },
  {
    key: "callingReport",
    title: "Calling Report",
    description: "Live call monitoring, CDR logs, and telephony server settings.",
    fields: [
      { key: "callMonitor", label: "Call Monitor" },
      { key: "callingLogs", label: "Calling Logs" },
      { key: "serverSettings", label: "Server Settings" },
    ],
  },
  {
    key: "tips",
    title: "Tips",
    description: "Advisory tips messenger, deletion, scripts, and SMS alerts.",
    fields: [
      { key: "messengerEnabled", label: "Messenger Enabled" },
      { key: "deleteTips", label: "Delete Tips" },
      { key: "scriptSettings", label: "Script Settings" },
      { key: "smsOn", label: "SMS On" },
    ],
  },
  {
    key: "report",
    title: "Reports",
    description: "Work, sales, lead source, tips, invoice, and GST analytics.",
    fields: [
      { key: "work", label: "Work" },
      { key: "sales", label: "Sales" },
      { key: "leadSource", label: "Lead Source" },
      { key: "tips", label: "Tips" },
      { key: "invoice", label: "Invoice" },
      { key: "gst", label: "GST" },
      { key: "exportCsv", label: "Download / Export CSV" },
    ],
  },
  {
    key: "communication",
    title: "Communication",
    description: "Internal mail, team chat, noticeboard, broadcasts, and WhatsApp.",
    fields: [
      { key: "internalMailing", label: "Internal Mailing" },
      { key: "chating", label: "Chatting" },
      { key: "updateNoticeboard", label: "Update Noticeboard" },
      { key: "chatBroadcast", label: "Chat Broadcast" },
      { key: "whatsappTemplate", label: "WhatsApp Template" },
      { key: "whatsappChat", label: "WhatsApp Chat" },
    ],
  },
  {
    key: "settings",
    title: "Settings & Governance",
    description: "System configuration, masters, employees, profiles, teams, and targets.",
    fields: [
      { key: "companyDetails", label: "Company Details" },
      { key: "changePermissions", label: "Change Permissions" },
      { key: "graph", label: "Graph" },
      { key: "databaseBackup", label: "Database Backup" },
      { key: "productServicesEnabled", label: "Product/Services Enabled" },
      { key: "productServicesAddUpdate", label: "Product/Services Add/Update" },
      { key: "productServicesDelete", label: "Product/Services Delete" },
      { key: "messageTemplateEnabled", label: "Message Template Enabled" },
      { key: "messageTemplateAddUpdate", label: "Message Template Add/Update" },
      { key: "messageTemplateDelete", label: "Message Template Delete" },
      { key: "paymentModeEnabled", label: "Payment Mode Enabled" },
      { key: "paymentModeAddUpdate", label: "Payment Mode Add/Update" },
      { key: "paymentModeDelete", label: "Payment Mode Delete" },
      { key: "responseEnabled", label: "Response Enabled" },
      { key: "responseAddUpdate", label: "Response Add/Update" },
      { key: "responseDelete", label: "Response Delete" },
      { key: "employeeEnabled", label: "Employee Enabled" },
      { key: "employeeAddUpdate", label: "Employee Add/Update" },
      { key: "employeeDelete", label: "Employee Delete" },
      { key: "employeeShowPassword", label: "Employee Show Password" },
      { key: "profileEnabled", label: "Profile Enabled" },
      { key: "profileAddUpdate", label: "Profile Add/Update" },
      { key: "profileDelete", label: "Profile Delete" },
      { key: "teamEnabled", label: "Team Enabled" },
      { key: "teamAddUpdate", label: "Team Add/Update" },
      { key: "teamDelete", label: "Team Delete" },
      { key: "targetEnabled", label: "Target Enabled" },
      { key: "targetAddUpdate", label: "Target Add/Update" },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Reusable Toggle Switch & Checkbox                                          */
/* -------------------------------------------------------------------------- */

function ToggleSwitch({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        "relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]",
        checked
          ? "bg-[#4F6DF5] border-[#4F6DF5]"
          : "bg-slate-200 dark:bg-slate-700/80 border-slate-300 dark:border-slate-600",
        disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
      )}
    >
      <span
        className={cn(
          "inline-block size-4 rounded-full bg-white shadow-xs transition-transform",
          checked ? "translate-x-5" : "translate-x-0.5"
        )}
      />
    </button>
  );
}

function PermissionCheckbox({
  checked,
  onChange,
  disabled,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <label
      className={cn(
        "flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors select-none",
        checked
          ? "bg-[#4F6DF5]/8 dark:bg-[#4F6DF5]/15 border-[#4F6DF5]/30 text-slate-900 dark:text-white"
          : "bg-slate-50/70 dark:bg-white/[0.02] border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-slate-300",
        disabled
          ? "opacity-75 cursor-not-allowed"
          : "cursor-pointer hover:border-[#4F6DF5]/40"
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-3.5 rounded border-slate-300 dark:border-slate-600 text-[#4F6DF5] focus:ring-[#4F6DF5] accent-[#4F6DF5] disabled:cursor-not-allowed"
      />
      <span className="truncate">{label}</span>
    </label>
  );
}

/* -------------------------------------------------------------------------- */
/* Searchable Dropdown Selector                                               */
/* -------------------------------------------------------------------------- */

interface SelectOptionItem {
  id: string;
  label: string;
  sublabel?: string;
  badgeText?: string;
  badgeTone?: "ok" | "warn" | "info";
}

function SearchableSelector({
  label,
  placeholder,
  searchPlaceholder,
  options,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  options: SelectOptionItem[];
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selected = useMemo(
    () => options.find((o) => o.id === value) ?? null,
    [options, value]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mb-1.5">
        {label}
      </div>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-slate-200/90 dark:border-white/[0.1] text-left text-xs font-medium text-slate-900 dark:text-white hover:border-[#4F6DF5]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5] transition-colors cursor-pointer"
        aria-expanded={open}
      >
        <div className="min-w-0 flex items-center gap-2">
          {selected ? (
            <>
              <span className="font-semibold truncate">{selected.label}</span>
              {selected.sublabel && (
                <span className="text-[11px] text-[var(--muted-foreground)] truncate">
                  ({selected.sublabel})
                </span>
              )}
            </>
          ) : (
            <span className="text-[var(--muted-foreground)]">{placeholder}</span>
          )}
        </div>
        <ChevronDown
          className={cn(
            "size-4 text-[var(--muted-foreground)] shrink-0 transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-2xl bg-white/95 dark:bg-[#0c1220]/95 backdrop-blur-2xl border border-slate-200/90 dark:border-white/[0.12] shadow-2xl p-2 space-y-2">
          <div className="relative">
            <Search className="size-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="pl-8 h-8 text-xs"
              autoFocus
            />
          </div>
          <div className="max-h-64 overflow-y-auto space-y-0.5 pr-0.5">
            {filtered.length === 0 ? (
              <div className="py-4 text-center text-xs text-[var(--muted-foreground)]">
                No matching records found.
              </div>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer",
                      isSelected
                        ? "bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] font-semibold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.06]"
                    )}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="text-[11px] text-[var(--muted-foreground)] truncate">
                          {opt.sublabel}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badgeText && (
                        <Badge tone={opt.badgeTone ?? "info"}>
                          {opt.badgeText}
                        </Badge>
                      )}
                      {isSelected && <Check className="size-3.5" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Shared 15-Module Matrix Editor (Interactive or Strict Read-Only)           */
/* -------------------------------------------------------------------------- */

function PermissionMatrixEditor({
  matrix,
  readOnly,
  onChange,
}: {
  matrix: PermissionMatrix;
  readOnly: boolean;
  onChange?: (next: PermissionMatrix) => void;
}) {
  const updateLeads = (patch: Partial<PermissionMatrix["leads"]>) => {
    if (readOnly || !onChange) return;
    onChange({
      ...matrix,
      leads: { ...matrix.leads, ...patch },
    });
  };

  const updateLeadsSection = (
    key: keyof LeadsSectionPermissions,
    val: boolean
  ) => {
    if (readOnly || !onChange) return;
    onChange({
      ...matrix,
      leads: {
        ...matrix.leads,
        sections: {
          ...matrix.leads.sections,
          [key]: val,
        },
      },
    });
  };

  const updateBooleanModule = (
    moduleKey: BooleanModuleKey,
    fieldKey: string,
    val: boolean
  ) => {
    if (readOnly || !onChange) return;
    const currentMod = matrix[moduleKey] as unknown as Record<string, boolean>;
    onChange({
      ...matrix,
      [moduleKey]: {
        ...currentMod,
        [fieldKey]: val,
      },
    } as PermissionMatrix);
  };

  const toggleAllInModule = (moduleKey: BooleanModuleKey, val: boolean) => {
    if (readOnly || !onChange) return;
    const spec = MODULE_SPECS.find((m) => m.key === moduleKey);
    if (!spec) return;
    const nextMod: Record<string, boolean> = { enabled: val };
    for (const f of spec.fields) {
      nextMod[f.key] = val;
    }
    onChange({
      ...matrix,
      [moduleKey]: nextMod,
    } as PermissionMatrix);
  };

  return (
    <div className="space-y-4">
      {/* 1. LEADS MODULE (Special Scope + Access Level + Sections) */}
      <Card className="p-0 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Leads
              </h3>
              <Badge tone={matrix.leads.enabled ? "ok" : "warn"}>
                {matrix.leads.enabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Lead visibility scope, access hierarchy, and workspace sections.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-medium text-[var(--muted-foreground)]">
              Module Access
            </span>
            <ToggleSwitch
              checked={matrix.leads.enabled}
              disabled={readOnly}
              label="Enable Leads module"
              onChange={(next) => updateLeads({ enabled: next })}
            />
          </div>
        </div>

        <div
          className={cn(
            "p-4 sm:p-5 space-y-5 transition-opacity",
            !matrix.leads.enabled && "opacity-60"
          )}
        >
          {/* Scope Mode & Access Level */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                Lead Scope Mode
              </div>
              <div className="inline-flex rounded-xl bg-slate-100/80 dark:bg-white/[0.04] p-1 border border-slate-200/80 dark:border-white/[0.08]">
                {(["ASSIGNED", "CREATED"] as LeadScopeMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateLeads({ scopeMode: mode })}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                      matrix.leads.scopeMode === mode
                        ? "bg-[#4F6DF5] text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white",
                      readOnly ? "cursor-not-allowed" : "cursor-pointer"
                    )}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
                Access Level Hierarchy
              </div>
              <div className="inline-flex rounded-xl bg-slate-100/80 dark:bg-white/[0.04] p-1 border border-slate-200/80 dark:border-white/[0.08]">
                {(["SELF", "TEAM", "ALL"] as LeadAccessLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateLeads({ accessLevel: lvl })}
                    className={cn(
                      "px-3 py-1.5 rounded-lg text-xs font-semibold transition-all",
                      matrix.leads.accessLevel === lvl
                        ? "bg-[#4F6DF5] text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white",
                      readOnly ? "cursor-not-allowed" : "cursor-pointer"
                    )}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Sections */}
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Lead Sections & Controls
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {LEADS_SECTION_FIELDS.map((sec) => (
                <PermissionCheckbox
                  key={sec.key}
                  label={sec.label}
                  checked={matrix.leads.sections[sec.key]}
                  disabled={readOnly}
                  onChange={(next) => updateLeadsSection(sec.key, next)}
                />
              ))}
            </div>
          </div>
        </div>
      </Card>

      {/* 2..15 STANDARD BOOLEAN MODULES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {MODULE_SPECS.map((spec) => {
          const modObj = matrix[spec.key] as unknown as Record<string, boolean>;
          const isEnabled = Boolean(modObj.enabled);

          return (
            <Card
              key={spec.key}
              className={cn(
                "p-0 overflow-hidden flex flex-col",
                spec.key === "settings" && "lg:col-span-2"
              )}
            >
              <div className="p-4 border-b border-slate-200/80 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.02] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {spec.title}
                    </h3>
                    <Badge tone={isEnabled ? "ok" : "warn"}>
                      {isEnabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)] mt-0.5 truncate">
                    {spec.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => toggleAllInModule(spec.key, !isEnabled)}
                      className="text-[11px] font-semibold text-[#4F6DF5] dark:text-[#60A5FA] hover:underline cursor-pointer"
                    >
                      {isEnabled ? "Clear All" : "Enable All"}
                    </button>
                  )}
                  <ToggleSwitch
                    checked={isEnabled}
                    disabled={readOnly}
                    label={`Enable ${spec.title}`}
                    onChange={(next) =>
                      updateBooleanModule(spec.key, "enabled", next)
                    }
                  />
                </div>
              </div>

              <div
                className={cn(
                  "p-4 grid gap-2.5 transition-opacity",
                  spec.key === "settings"
                    ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"
                    : "grid-cols-1 sm:grid-cols-2",
                  !isEnabled && "opacity-60"
                )}
              >
                {spec.fields.map((f) => (
                  <PermissionCheckbox
                    key={f.key}
                    label={f.label}
                    checked={Boolean(modObj[f.key])}
                    disabled={readOnly}
                    onChange={(next) =>
                      updateBooleanModule(spec.key, f.key, next)
                    }
                  />
                ))}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Main Permissions Client Component                                          */
/* -------------------------------------------------------------------------- */

export function PermissionsClient({
  initialMaster,
  initialProfiles,
  initialEmployees,
}: PermissionsClientProps) {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<PermissionsTab>("MASTER");

  // Master Tab State
  const [masterMatrix, setMasterMatrix] = useState<PermissionMatrix>(initialMaster);
  const [isSavingMaster, setIsSavingMaster] = useState(false);

  // Profile Tab State
  const [profiles, setProfiles] = useState<PermissionProfileOption[]>(initialProfiles);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [profileMatrix, setProfileMatrix] = useState<PermissionMatrix | null>(null);
  const [profileHasCustom, setProfileHasCustom] = useState<boolean>(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Employee Tab State (Read-Only)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");
  const [employeeResult, setEmployeeResult] =
    useState<EffectivePermissionsResult | null>(null);
  const [isLoadingEmployee, setIsLoadingEmployee] = useState(false);

  const profileOptions: SelectOptionItem[] = useMemo(
    () =>
      profiles.map((p) => ({
        id: p.id,
        label: p.name,
        sublabel: p.departmentName,
        badgeText: p.hasCustomPermissions ? "Custom" : "Default",
        badgeTone: p.hasCustomPermissions ? "ok" : "info",
      })),
    [profiles]
  );

  const employeeOptions: SelectOptionItem[] = useMemo(
    () =>
      initialEmployees.map((e) => ({
        id: e.id,
        label: e.name,
        sublabel: `${e.email}${e.profileName ? ` • ${e.profileName}` : ""}`,
        badgeText: e.role,
        badgeTone: e.role === "ADMIN" ? "ok" : "info",
      })),
    [initialEmployees]
  );

  const handleSaveMaster = async () => {
    setIsSavingMaster(true);
    try {
      const res = await saveMasterPermissionsAction(masterMatrix);
      if (!res.success || !res.permissions) {
        toast.error("Save Failed", res.error || "Could not save master permissions.");
        return;
      }
      setMasterMatrix(res.permissions);
      toast.success("Master Permissions Allotted", "Global master permission matrix saved.");
    } catch {
      toast.error("Error", "Unexpected error while saving master permissions.");
    } finally {
      setIsSavingMaster(false);
    }
  };

  const handleSelectProfile = async (profileId: string) => {
    setSelectedProfileId(profileId);
    setIsLoadingProfile(true);
    try {
      const res = await getProfilePermissionsAction(profileId);
      if (!res.success || !res.permissions) {
        toast.error("Load Failed", res.error || "Could not load profile permissions.");
        setProfileMatrix(null);
        return;
      }
      setProfileMatrix(res.permissions);
      setProfileHasCustom(Boolean(res.hasCustomPermissions));
    } catch {
      toast.error("Error", "Unexpected error while loading profile permissions.");
      setProfileMatrix(null);
    } finally {
      setIsLoadingProfile(false);
    }
  };

  const handleCopyFromMaster = () => {
    setProfileMatrix({
      ...masterMatrix,
      leads: {
        ...masterMatrix.leads,
        scopeMode: "ASSIGNED",
        accessLevel: "SELF",
        sections: {
          ...masterMatrix.leads.sections,
          hideMobile: false,
          hideTimeline: false,
        },
      },
    });
    toast.info(
      "Copied from Master",
      "Review toggles and click Allot to save this profile."
    );
  };

  const handleClearProfile = () => {
    setProfileMatrix(getDefaultProfilePermissions());
    toast.info(
      "Cleared Profile Toggles",
      "All toggles set to OFF. Click Allot to save."
    );
  };

  const handleSaveProfile = async () => {
    if (!selectedProfileId || !profileMatrix) return;
    setIsSavingProfile(true);
    try {
      const res = await saveProfilePermissionsAction(selectedProfileId, profileMatrix);
      if (!res.success || !res.permissions) {
        toast.error("Save Failed", res.error || "Could not save profile permissions.");
        return;
      }
      setProfileMatrix(res.permissions);
      setProfileHasCustom(true);
      setProfiles((prev) =>
        prev.map((p) =>
          p.id === selectedProfileId ? { ...p, hasCustomPermissions: true } : p
        )
      );
      toast.success("Profile Permissions Allotted", "Profile permission rules have been saved.");
    } catch {
      toast.error("Error", "Unexpected error while saving profile permissions.");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSelectEmployee = async (userId: string) => {
    setSelectedEmployeeId(userId);
    setIsLoadingEmployee(true);
    try {
      const res = await getEmployeeEffectivePermissionsAction(userId);
      if (!res.success || !res.result) {
        toast.error("Load Failed", res.error || "Could not inspect employee permissions.");
        setEmployeeResult(null);
        return;
      }
      setEmployeeResult(res.result);
    } catch {
      toast.error("Error", "Unexpected error while loading employee permissions.");
      setEmployeeResult(null);
    } finally {
      setIsLoadingEmployee(false);
    }
  };

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === selectedProfileId) ?? null,
    [profiles, selectedProfileId]
  );

  const selectedEmployee = useMemo(
    () => initialEmployees.find((e) => e.id === selectedEmployeeId) ?? null,
    [initialEmployees, selectedEmployeeId]
  );

  const masterPanel = (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[#4F6DF5]/20">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-xl bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Global Master Permission Matrix
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Master acts as the organization-wide ceiling. Effective permissions are computed as{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Master &amp;&amp; Profile
              </span>
              .
            </p>
          </div>
        </div>
        <Button
          variant="primary"
          size="md"
          loading={isSavingMaster}
          onClick={handleSaveMaster}
          className="shrink-0"
        >
          Allot
        </Button>
      </Card>

      <PermissionMatrixEditor
        matrix={masterMatrix}
        readOnly={false}
        onChange={setMasterMatrix}
      />

      <div className="flex justify-end pt-2">
        <Button
          variant="primary"
          size="md"
          loading={isSavingMaster}
          onClick={handleSaveMaster}
        >
          Allot
        </Button>
      </div>
    </div>
  );

  const profilePanel = (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <SearchableSelector
          label="Select Profile"
          placeholder="Choose an employee profile (e.g. AFM, SBA, Compliance)..."
          searchPlaceholder="Search profiles or departments..."
          options={profileOptions}
          value={selectedProfileId}
          onChange={handleSelectProfile}
        />

        {selectedProfile && profileMatrix && !isLoadingProfile && (
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge tone={profileHasCustom ? "ok" : "warn"}>
              {profileHasCustom ? (
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="size-3" />
                  Custom Permissions Allotted
                </span>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <AlertCircle className="size-3" />
                  Not Allotted (Deny-by-Default)
                </span>
              )}
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              disabled={isSavingProfile}
              onClick={handleCopyFromMaster}
            >
              Copy from Master
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={isSavingProfile}
              onClick={handleClearProfile}
            >
              Clear All
            </Button>
            <Button
              variant="primary"
              size="md"
              loading={isSavingProfile}
              onClick={handleSaveProfile}
            >
              Allot
            </Button>
          </div>
        )}
      </Card>

      {!selectedProfileId ? (
        <Card className="p-10">
          <EmptyState
            icon="User"
            title="No Profile Selected"
            description="Select an employee profile above to view or allot its module permissions."
          />
        </Card>
      ) : isLoadingProfile ? (
        <Card className="p-10 text-center text-xs text-[var(--muted-foreground)]">
          Loading profile permissions...
        </Card>
      ) : profileMatrix ? (
        <>
          <PermissionMatrixEditor
            matrix={profileMatrix}
            readOnly={false}
            onChange={setProfileMatrix}
          />
          <div className="flex justify-end pt-2">
            <Button
              variant="primary"
              size="md"
              loading={isSavingProfile}
              onClick={handleSaveProfile}
            >
              Allot
            </Button>
          </div>
        </>
      ) : null}
    </div>
  );

  const employeePanel = (
    <div className="space-y-5">
      <Card className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <SearchableSelector
          label="Select Employee"
          placeholder="Choose an active employee to inspect effective permissions..."
          searchPlaceholder="Search by name, email, or profile..."
          options={employeeOptions}
          value={selectedEmployeeId}
          onChange={handleSelectEmployee}
        />

        {selectedEmployee && employeeResult && !isLoadingEmployee && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="info">
              <span className="inline-flex items-center gap-1">
                <UserCheck2 className="size-3" />
                Profile: {employeeResult.profileName || "Unassigned"}
              </span>
            </Badge>
            <Badge tone={employeeResult.useRoleFallback ? "warn" : "ok"}>
              {employeeResult.useRoleFallback
                ? `Role Fallback (${selectedEmployee.role})`
                : "Effective: Master && Profile"}
            </Badge>
            <Badge tone="info">
              <span className="inline-flex items-center gap-1">
                <Lock className="size-3" />
                Read-Only View
              </span>
            </Badge>
          </div>
        )}
      </Card>

      {!selectedEmployeeId ? (
        <Card className="p-10">
          <EmptyState
            icon="Users"
            title="No Employee Selected"
            description="Select an active employee above to inspect their read-only effective permission breakdown."
          />
        </Card>
      ) : isLoadingEmployee ? (
        <Card className="p-10 text-center text-xs text-[var(--muted-foreground)]">
          Resolving effective permissions...
        </Card>
      ) : employeeResult ? (
        <>
          {employeeResult.useRoleFallback && (
            <Card className="p-3.5 border-amber-500/30 bg-amber-500/5 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2.5">
              <Sparkles className="size-4 shrink-0" />
              <span>
                This employee&apos;s profile has no custom permissions allotted yet. Existing CRM{" "}
                <strong>{selectedEmployee?.role}</strong> role behavior remains active until permissions are allotted in the{" "}
                <strong>Profile</strong> tab.
              </span>
            </Card>
          )}
          <PermissionMatrixEditor matrix={employeeResult.effective} readOnly={true} />
        </>
      ) : null}
    </div>
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      <PageHeader
        title="PERMISSIONS"
        description="Configure global master gates, profile-level permission matrices, and inspect read-only effective employee access."
        breadcrumbs={[
          { label: "Settings", href: "/admin/settings" },
          { label: "Permissions" },
        ]}
        actions={
          <Link href="/admin/settings">
            <Button variant="sec" size="sm" leftIcon="ChevronLeft">
              Go Back
            </Button>
          </Link>
        }
      />

      <Tabs<PermissionsTab>
        mode="tabs"
        value={activeTab}
        onChange={setActiveTab}
        label="Permission configuration views"
        items={[
          {
            id: "MASTER",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-3.5" />
                Master
              </span>
            ),
            panel: masterPanel,
          },
          {
            id: "PROFILE",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <UserCheck2 className="size-3.5" />
                Profile
              </span>
            ),
            panel: profilePanel,
          },
          {
            id: "EMPLOYEE",
            label: (
              <span className="inline-flex items-center gap-1.5">
                <Users className="size-3.5" />
                Employee
              </span>
            ),
            panel: employeePanel,
          },
        ]}
      />
    </div>
  );
}
