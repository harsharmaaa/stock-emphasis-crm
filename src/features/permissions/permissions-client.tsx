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
  X,
  RotateCcw,
  SlidersHorizontal,
  Copy,
  Eraser,
  Info,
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
type ModuleKey = keyof PermissionMatrix;
type BooleanModuleKey = Exclude<ModuleKey, "leads">;

interface PermissionsClientProps {
  initialMaster: PermissionMatrix;
  initialProfiles: PermissionProfileOption[];
  initialEmployees: PermissionEmployeeOption[];
}

interface FieldSpec {
  key: string;
  label: string;
  description: string;
  advanced?: boolean;
}

interface ModuleSpec {
  key: BooleanModuleKey;
  title: string;
  description: string;
  tier: "CORE" | "ADVANCED";
  fields: FieldSpec[];
}

interface LeadsSectionSpec {
  key: keyof LeadsSectionPermissions;
  label: string;
  description: string;
  advanced?: boolean;
}

const LEADS_META = {
  key: "leads" as const,
  title: "Leads",
  description: "Control which leads an employee can view, create, and manage.",
};

const LEADS_SECTION_FIELDS: LeadsSectionSpec[] = [
  {
    key: "unreadRead",
    label: "View Unread & Read Leads",
    description: "Access the main incoming and active leads queue.",
  },
  {
    key: "followups",
    label: "View Follow-ups",
    description: "Open scheduled follow-up reminders and callback lists.",
  },
  {
    key: "trials",
    label: "View Trial Leads",
    description: "See leads currently enrolled in a free trial.",
  },
  {
    key: "clients",
    label: "View Converted Clients",
    description: "Access the list of paying customers and active clients.",
  },
  {
    key: "disposedLeads",
    label: "View Disposed Leads",
    description: "Browse leads marked as closed, lost, or disposed.",
  },
  {
    key: "addLead",
    label: "Add New Lead",
    description: "Create and submit new leads manually into the CRM.",
  },
  {
    key: "hideMobile",
    label: "Mask Mobile Numbers",
    description: "Hide full phone numbers in lead lists and detail views for privacy.",
  },
  {
    key: "hideTimeline",
    label: "Hide Activity Timeline",
    description: "Conceal historical status changes, notes, and call logs on leads.",
  },
  // Advanced / unwired by default
  {
    key: "deletedLeads",
    label: "View Deleted Leads",
    description: "Access soft-deleted leads in the archive.",
    advanced: true,
  },
  {
    key: "unallocatedLeads",
    label: "View Unallocated Leads",
    description: "See leads not yet assigned to any agent.",
    advanced: true,
  },
  {
    key: "changeUser",
    label: "Reassign Lead Owner",
    description: "Change the assigned user on an existing lead.",
    advanced: true,
  },
  {
    key: "clientPortal",
    label: "Client Portal Access",
    description: "View or manage client-facing portal details.",
    advanced: true,
  },
];

const MODULE_SPECS: ModuleSpec[] = [
  // Core 6 boolean modules (Leads is #1 -> 7 Core Active Modules total)
  {
    key: "leadUpdate",
    title: "Lead Update & Fetch",
    description: "Allow fetching new leads from the pool and placing calls.",
    tier: "CORE",
    fields: [
      {
        key: "leadFetch",
        label: "Fetch New Leads",
        description: "Pull fresh unallocated leads into their personal queue.",
      },
      {
        key: "clickToCall",
        label: "Click-to-Call Dialing",
        description: "Initiate outbound calls directly from lead records.",
      },
      {
        key: "editMobile",
        label: "Edit Mobile Number",
        description: "Allow editing the primary mobile number on existing leads.",
      },
      {
        key: "leadDelete",
        label: "Delete Leads",
        description: "Move leads to deleted status from the lead detail view.",
        advanced: true,
      },
    ],
  },
  {
    key: "payment",
    title: "Payments",
    description: "Manage client payment entries, edits, approvals, and comments.",
    tier: "CORE",
    fields: [
      {
        key: "add",
        label: "Add New Payment",
        description: "Record a new payment transaction for a client.",
      },
      {
        key: "edit",
        label: "Edit Payment",
        description: "Modify details of an existing payment entry.",
      },
      {
        key: "approve",
        label: "Approve / Reject Payment",
        description: "Verify and approve or reject submitted payments.",
      },
      {
        key: "addAnotherClientsPayment",
        label: "Add Payment for Another Client",
        description: "Record payments for clients owned by other agents.",
      },
      {
        key: "viewComments",
        label: "View Payment Comments",
        description: "Read internal review notes and approval comments on payments.",
      },
      {
        key: "emailMandatory",
        label: "Require Client Email",
        description: "Enforce a valid email address before saving a payment.",
        advanced: true,
      },
      {
        key: "panMandatory",
        label: "Require PAN Number",
        description: "Enforce PAN verification before saving a payment.",
        advanced: true,
      },
      {
        key: "aadhaarMandatory",
        label: "Require Aadhaar Number",
        description: "Enforce Aadhaar details before saving a payment.",
        advanced: true,
      },
      {
        key: "dobMandatory",
        label: "Require Date of Birth",
        description: "Enforce client date of birth before saving a payment.",
        advanced: true,
      },
      {
        key: "agreementMandatory",
        label: "Require Signed Agreement",
        description: "Block payment submission unless a client agreement is on file.",
        advanced: true,
      },
    ],
  },
  {
    key: "invoice",
    title: "Invoices",
    description: "Control invoice updates, PDF downloads, approvals, and comments.",
    tier: "CORE",
    fields: [
      {
        key: "update",
        label: "Edit / Update Invoice",
        description: "Modify invoice line items, status, or billing details.",
      },
      {
        key: "download",
        label: "Download Invoice",
        description: "Export and download invoice PDFs.",
      },
      {
        key: "approve",
        label: "Approve Invoice",
        description: "Finalize and approve generated invoices.",
      },
      {
        key: "viewComments",
        label: "View Invoice Comments",
        description: "Read internal audit notes and approval comments on invoices.",
      },
      {
        key: "stopRun",
        label: "Pause / Resume Invoice",
        description: "Temporarily stop or resume recurring invoice runs.",
        advanced: true,
      },
      {
        key: "invoiceSettings",
        label: "Invoice Settings",
        description: "Configure invoice numbering, tax, and template settings.",
        advanced: true,
      },
    ],
  },
  {
    key: "trial",
    title: "Trials",
    description: "Grant access to view and work with client free trials.",
    tier: "CORE",
    fields: [
      {
        key: "edit",
        label: "Edit / Extend Trial",
        description: "Modify trial end date or remarks to extend active trials.",
      },
      {
        key: "stopRun",
        label: "Stop / Resume Trial",
        description: "Manually pause or restart an active free trial.",
        advanced: true,
      },
      {
        key: "autoApproval",
        label: "Auto-Approve Trials",
        description: "Automatically approve trial requests without manual review.",
        advanced: true,
      },
      {
        key: "approveTrials",
        label: "Approve Trial Requests",
        description: "Manually approve or reject pending trial requests.",
        advanced: true,
      },
    ],
  },
  {
    key: "report",
    title: "Reports",
    description: "Access invoice analytics and export report data to CSV.",
    tier: "CORE",
    fields: [
      {
        key: "invoice",
        label: "View Invoice Reports",
        description: "Open billing, revenue, and invoice summary reports.",
      },
      {
        key: "exportCsv",
        label: "Export Reports to CSV",
        description: "Download report tables as CSV spreadsheets.",
      },
      {
        key: "work",
        label: "Work & Activity Reports",
        description: "View daily agent activity and follow-up metrics.",
        advanced: true,
      },
      {
        key: "sales",
        label: "Sales Performance Reports",
        description: "View closed deals and sales conversion analytics.",
        advanced: true,
      },
      {
        key: "leadSource",
        label: "Lead Source Reports",
        description: "Analyze lead volume and conversion by source.",
        advanced: true,
      },
      {
        key: "tips",
        label: "Tips Reports",
        description: "View advisory tips delivery and engagement reports.",
        advanced: true,
      },
      {
        key: "gst",
        label: "GST & Tax Reports",
        description: "Access GST summary and tax compliance statements.",
        advanced: true,
      },
    ],
  },
  {
    key: "communication",
    title: "Communication",
    description: "Enable internal mail, team chat, and broadcast messaging.",
    tier: "CORE",
    fields: [
      {
        key: "internalMailing",
        label: "Internal Mailing",
        description: "Send and receive internal messages with teammates.",
      },
      {
        key: "chating",
        label: "Team Chat",
        description: "Use real-time 1-on-1 and group chat inside the CRM.",
      },
      {
        key: "chatBroadcast",
        label: "Send Chat Broadcasts",
        description: "Post announcements to multiple team members at once.",
      },
      {
        key: "updateNoticeboard",
        label: "Update Noticeboard",
        description: "Post or edit company-wide noticeboard announcements.",
        advanced: true,
      },
      {
        key: "whatsappTemplate",
        label: "WhatsApp Templates",
        description: "Use pre-approved WhatsApp message templates.",
        advanced: true,
      },
      {
        key: "whatsappChat",
        label: "WhatsApp Chat",
        description: "Send and receive live WhatsApp messages with clients.",
        advanced: true,
      },
    ],
  },
  // Advanced / Upcoming / Admin-Only Modules (hidden behind opt-in toggle)
  {
    key: "compliance",
    title: "Compliance",
    description: "Client agreements, risk profile management (RPM), and KYC.",
    tier: "ADVANCED",
    fields: [
      { key: "agreementEnabled", label: "Agreements Access", description: "View client agreement records and status." },
      { key: "agreementUpload", label: "Upload Agreements", description: "Upload signed client agreement documents." },
      { key: "agreementApprove", label: "Approve Agreements", description: "Review and approve uploaded client agreements." },
      { key: "rpmEnabled", label: "Risk Profile (RPM) Access", description: "View client risk profile assessments." },
      { key: "rpmAdd", label: "Create Risk Profile", description: "Add a new RPM assessment for a client." },
      { key: "rpmUpdate", label: "Update Risk Profile", description: "Modify existing RPM assessment details." },
      { key: "rpmDownload", label: "Download Risk Profile", description: "Export RPM documents as PDF." },
      { key: "kycEnabled", label: "KYC Access", description: "View client KYC verification status." },
      { key: "kycUpload", label: "Upload KYC Documents", description: "Upload identity and address verification files." },
    ],
  },
  {
    key: "sms",
    title: "SMS",
    description: "SMS templates, custom messaging, and delivery logs.",
    tier: "ADVANCED",
    fields: [
      { key: "sendTemplate", label: "Send Template SMS", description: "Dispatch pre-approved SMS templates to leads." },
      { key: "customSms", label: "Send Custom SMS", description: "Compose and send free-form SMS messages." },
      { key: "smsLogs", label: "View SMS Logs", description: "Inspect outbound SMS delivery history." },
    ],
  },
  {
    key: "email",
    title: "Email",
    description: "Outbound email template dispatch.",
    tier: "ADVANCED",
    fields: [
      { key: "sendTemplate", label: "Send Template Email", description: "Send pre-configured email templates to leads and clients." },
    ],
  },
  {
    key: "callingReport",
    title: "Calling Report",
    description: "Live call monitoring, CDR logs, and telephony server settings.",
    tier: "ADVANCED",
    fields: [
      { key: "callMonitor", label: "Live Call Monitor", description: "Monitor ongoing agent calls in real time." },
      { key: "callingLogs", label: "View Calling Logs", description: "Browse historical call detail records (CDR)." },
      { key: "serverSettings", label: "Telephony Server Settings", description: "Configure VoIP and dialer server connections." },
    ],
  },
  {
    key: "tips",
    title: "Tips",
    description: "Advisory tips messenger, deletion, scripts, and SMS alerts.",
    tier: "ADVANCED",
    fields: [
      { key: "messengerEnabled", label: "Tips Messenger", description: "Send advisory tips through the messenger." },
      { key: "deleteTips", label: "Delete Tips", description: "Remove previously sent advisory tips." },
      { key: "scriptSettings", label: "Script Settings", description: "Manage advisory script configurations." },
      { key: "smsOn", label: "SMS Alerts for Tips", description: "Trigger SMS notifications when tips are published." },
    ],
  },
  {
    key: "leadUpload",
    title: "Lead Upload & Allotment",
    description: "Lead sources, fetch limits, manual allotment, and auto-recycle.",
    tier: "ADVANCED",
    fields: [
      { key: "leadSourceEnabled", label: "View Lead Sources", description: "Access configured lead acquisition sources." },
      { key: "leadSourceAddUpdate", label: "Manage Lead Sources", description: "Add or edit lead source definitions." },
      { key: "leadSourceAllSource", label: "View All Sources", description: "See lead sources across all teams." },
      { key: "leadSourceDelete", label: "Delete Lead Sources", description: "Remove unused lead sources." },
      { key: "fetchLimitEnabled", label: "View Fetch Limits", description: "Inspect daily lead fetch quotas." },
      { key: "fetchLimitAddUpdate", label: "Edit Fetch Limits", description: "Set or update lead fetch limits." },
      { key: "fetchLimitDelete", label: "Delete Fetch Limits", description: "Remove fetch limit rules." },
      { key: "leadAllotment", label: "Manual Lead Allotment", description: "Manually distribute leads to agents." },
      { key: "autoAllotmentSetting", label: "Auto-Allotment Rules", description: "Configure automated lead routing rules." },
      { key: "autoRecycleSetting", label: "Auto-Recycle Rules", description: "Configure automatic recycling of untouched leads." },
    ],
  },
  {
    key: "leadOperation",
    title: "Lead Operation",
    description: "Bulk lead transfer, recycling, export, dispose, and deletion.",
    tier: "ADVANCED",
    fields: [
      { key: "leadTransfer", label: "Bulk Lead Transfer", description: "Reassign multiple leads between agents at once." },
      { key: "sourceTransfer", label: "Source Transfer", description: "Move leads between lead sources." },
      { key: "leadRecycle", label: "Recycle Leads", description: "Return stale leads back to the allocation pool." },
      { key: "export", label: "Export Leads", description: "Download lead lists as CSV/Excel." },
      { key: "bulkDispose", label: "Bulk Dispose", description: "Mark multiple leads as disposed in one action." },
      { key: "bulkDelete", label: "Bulk Delete", description: "Soft-delete multiple leads at once." },
      { key: "deleteForever", label: "Permanent Delete", description: "Permanently erase deleted leads from the database." },
    ],
  },
  {
    key: "settings",
    title: "Settings & Governance",
    description: "System configuration, masters, employees, profiles, teams, and targets.",
    tier: "ADVANCED",
    fields: [
      { key: "companyDetails", label: "Company Details", description: "Edit organization profile and branding." },
      { key: "changePermissions", label: "Manage Permissions", description: "Access and modify Master & Profile permissions." },
      { key: "graph", label: "Analytics Graphs", description: "Configure dashboard graph settings." },
      { key: "databaseBackup", label: "Database Backup", description: "Trigger or download system backups." },
      { key: "productServicesEnabled", label: "View Products & Services", description: "Browse configured plans and services." },
      { key: "productServicesAddUpdate", label: "Manage Products & Services", description: "Create or edit service offerings." },
      { key: "productServicesDelete", label: "Delete Products & Services", description: "Remove service offerings." },
      { key: "messageTemplateEnabled", label: "View Message Templates", description: "Browse saved message templates." },
      { key: "messageTemplateAddUpdate", label: "Manage Message Templates", description: "Create or edit message templates." },
      { key: "messageTemplateDelete", label: "Delete Message Templates", description: "Remove message templates." },
      { key: "paymentModeEnabled", label: "View Payment Modes", description: "Browse accepted payment methods." },
      { key: "paymentModeAddUpdate", label: "Manage Payment Modes", description: "Add or edit payment methods." },
      { key: "paymentModeDelete", label: "Delete Payment Modes", description: "Remove payment methods." },
      { key: "responseEnabled", label: "View Lead Responses", description: "Browse lead disposition responses." },
      { key: "responseAddUpdate", label: "Manage Lead Responses", description: "Create or edit disposition responses." },
      { key: "responseDelete", label: "Delete Lead Responses", description: "Remove disposition responses." },
      { key: "employeeEnabled", label: "View Employees", description: "Browse the employee directory." },
      { key: "employeeAddUpdate", label: "Manage Employees", description: "Create or update employee accounts." },
      { key: "employeeDelete", label: "Delete Employees", description: "Deactivate or remove employee accounts." },
      { key: "employeeShowPassword", label: "View Employee Passwords", description: "Reveal temporary or stored employee credentials." },
      { key: "profileEnabled", label: "View Profiles", description: "Browse employee permission profiles." },
      { key: "profileAddUpdate", label: "Manage Profiles", description: "Create or edit employee profiles." },
      { key: "profileDelete", label: "Delete Profiles", description: "Remove employee profiles." },
      { key: "teamEnabled", label: "View Teams", description: "Browse sales and support teams." },
      { key: "teamAddUpdate", label: "Manage Teams", description: "Create or edit team structures." },
      { key: "teamDelete", label: "Delete Teams", description: "Remove teams." },
      { key: "targetEnabled", label: "View Targets", description: "Browse revenue and sales targets." },
      { key: "targetAddUpdate", label: "Manage Targets", description: "Set or update team and individual targets." },
    ],
  },
];

/* -------------------------------------------------------------------------- */
/* Role Presets (Applied to Draft State Only)                                 */
/* -------------------------------------------------------------------------- */

type PresetKey = "TELECALLER" | "TEAM_MANAGER" | "FINANCE" | "READ_ONLY";

const ROLE_PRESETS: Array<{ key: PresetKey; label: string }> = [
  { key: "TELECALLER", label: "Telecaller / Executive" },
  { key: "TEAM_MANAGER", label: "Team Manager" },
  { key: "FINANCE", label: "Finance / Reviewer" },
  { key: "READ_ONLY", label: "Read-Only Viewer" },
];

function buildPresetMatrix(
  preset: PresetKey,
  current: PermissionMatrix
): PermissionMatrix {
  const base = current;

  if (preset === "TELECALLER") {
    return {
      ...base,
      leads: {
        ...base.leads,
        enabled: true,
        scopeMode: "ASSIGNED",
        accessLevel: "SELF",
        sections: {
          ...base.leads.sections,
          unreadRead: true,
          followups: true,
          trials: true,
          clients: true,
          disposedLeads: true,
          addLead: true,
          hideMobile: false,
          hideTimeline: false,
        },
      },
      leadUpdate: { ...base.leadUpdate, enabled: true, leadFetch: true, clickToCall: true },
      payment: {
        ...base.payment,
        enabled: true,
        add: true,
        edit: false,
        approve: false,
        addAnotherClientsPayment: false,
        viewComments: true,
      },
      invoice: {
        ...base.invoice,
        enabled: true,
        update: false,
        download: true,
        approve: false,
        viewComments: true,
      },
      trial: { ...base.trial, enabled: true },
      report: { ...base.report, enabled: false, invoice: false, exportCsv: false },
      communication: {
        ...base.communication,
        enabled: true,
        internalMailing: true,
        chating: true,
        chatBroadcast: false,
      },
    };
  }

  if (preset === "TEAM_MANAGER") {
    return {
      ...base,
      leads: {
        ...base.leads,
        enabled: true,
        scopeMode: "ASSIGNED",
        accessLevel: "TEAM",
        sections: {
          ...base.leads.sections,
          unreadRead: true,
          followups: true,
          trials: true,
          clients: true,
          disposedLeads: true,
          addLead: true,
          hideMobile: false,
          hideTimeline: false,
        },
      },
      leadUpdate: { ...base.leadUpdate, enabled: true, leadFetch: true, clickToCall: true },
      payment: {
        ...base.payment,
        enabled: true,
        add: true,
        edit: true,
        approve: false,
        addAnotherClientsPayment: true,
        viewComments: true,
      },
      invoice: {
        ...base.invoice,
        enabled: true,
        update: true,
        download: true,
        approve: false,
        viewComments: true,
      },
      trial: { ...base.trial, enabled: true },
      report: { ...base.report, enabled: true, invoice: true, exportCsv: true },
      communication: {
        ...base.communication,
        enabled: true,
        internalMailing: true,
        chating: true,
        chatBroadcast: true,
      },
    };
  }

  if (preset === "FINANCE") {
    return {
      ...base,
      leads: {
        ...base.leads,
        enabled: true,
        scopeMode: "ASSIGNED",
        accessLevel: "ALL",
        sections: {
          ...base.leads.sections,
          unreadRead: false,
          followups: false,
          trials: true,
          clients: true,
          disposedLeads: false,
          addLead: false,
          hideMobile: false,
          hideTimeline: false,
        },
      },
      leadUpdate: { ...base.leadUpdate, enabled: false, leadFetch: false, clickToCall: false },
      payment: {
        ...base.payment,
        enabled: true,
        add: false,
        edit: true,
        approve: true,
        addAnotherClientsPayment: false,
        viewComments: true,
      },
      invoice: {
        ...base.invoice,
        enabled: true,
        update: true,
        download: true,
        approve: true,
        viewComments: true,
      },
      trial: { ...base.trial, enabled: true },
      report: { ...base.report, enabled: true, invoice: true, exportCsv: true },
      communication: {
        ...base.communication,
        enabled: true,
        internalMailing: true,
        chating: true,
        chatBroadcast: false,
      },
    };
  }

  // READ_ONLY
  return {
    ...base,
    leads: {
      ...base.leads,
      enabled: true,
      scopeMode: "ASSIGNED",
      accessLevel: "ALL",
      sections: {
        ...base.leads.sections,
        unreadRead: true,
        followups: true,
        trials: true,
        clients: true,
        disposedLeads: true,
        addLead: false,
        hideMobile: false,
        hideTimeline: false,
      },
    },
    leadUpdate: { ...base.leadUpdate, enabled: false, leadFetch: false, clickToCall: false },
    payment: {
      ...base.payment,
      enabled: true,
      add: false,
      edit: false,
      approve: false,
      addAnotherClientsPayment: false,
      viewComments: true,
    },
    invoice: {
      ...base.invoice,
      enabled: true,
      update: false,
      download: true,
      approve: false,
      viewComments: true,
    },
    trial: { ...base.trial, enabled: false },
    report: { ...base.report, enabled: true, invoice: true, exportCsv: false },
    communication: {
      ...base.communication,
      enabled: true,
      internalMailing: true,
      chating: true,
      chatBroadcast: false,
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Reusable Toggle Switch                                                     */
/* -------------------------------------------------------------------------- */

function ToggleSwitch({
  checked,
  onChange,
  disabled,
  label,
  size = "md",
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  label: string;
  size?: "md" | "lg";
}) {
  const isLg = size === "lg";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => !disabled && onChange(!checked)}
      className={cn(
        "relative inline-flex shrink-0 items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4F6DF5]",
        isLg ? "h-7 w-12" : "h-5.5 w-10",
        checked
          ? "bg-[#4F6DF5] border-[#4F6DF5]"
          : "bg-slate-200 dark:bg-slate-700/80 border-slate-300 dark:border-slate-600",
        disabled ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
      )}
    >
      <span
        className={cn(
          "inline-block rounded-full bg-white shadow-xs transition-transform",
          isLg ? "size-5" : "size-4",
          isLg
            ? checked
              ? "translate-x-6"
              : "translate-x-1"
            : checked
              ? "translate-x-5"
              : "translate-x-0.5"
        )}
      />
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Plain-English Permission Row                                               */
/* -------------------------------------------------------------------------- */

function PermissionRow({
  title,
  description,
  checked,
  disabled,
  advanced,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  advanced?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 px-4 py-3 transition-colors",
        !disabled && "hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-slate-900 dark:text-white">
            {title}
          </span>
          {advanced && (
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.06] text-[var(--muted-foreground)]">
              Advanced
            </span>
          )}
        </div>
        <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
          {description}
        </p>
      </div>
      <ToggleSwitch
        checked={checked}
        disabled={disabled}
        label={title}
        onChange={onChange}
      />
    </div>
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
/* Diff Helper                                                                */
/* -------------------------------------------------------------------------- */

function countMatrixDifferences(
  current: PermissionMatrix,
  saved: PermissionMatrix
): number {
  let diff = 0;
  if (current.leads.enabled !== saved.leads.enabled) diff++;
  if (current.leads.scopeMode !== saved.leads.scopeMode) diff++;
  if (current.leads.accessLevel !== saved.leads.accessLevel) diff++;
  for (const sec of LEADS_SECTION_FIELDS) {
    if (current.leads.sections[sec.key] !== saved.leads.sections[sec.key]) {
      diff++;
    }
  }
  for (const spec of MODULE_SPECS) {
    const curMod = current[spec.key] as unknown as Record<string, boolean>;
    const savMod = saved[spec.key] as unknown as Record<string, boolean>;
    if (Boolean(curMod.enabled) !== Boolean(savMod.enabled)) diff++;
    for (const f of spec.fields) {
      if (Boolean(curMod[f.key]) !== Boolean(savMod[f.key])) diff++;
    }
  }
  return diff;
}

/* -------------------------------------------------------------------------- */
/* Sticky Bottom Save Bar                                                     */
/* -------------------------------------------------------------------------- */

function StickySaveBar({
  dirtyCount,
  scopeLabel,
  isSaving,
  onReset,
  onSave,
}: {
  dirtyCount: number;
  scopeLabel: string;
  isSaving: boolean;
  onReset: () => void;
  onSave: () => void;
}) {
  if (dirtyCount <= 0) return null;

  return (
    <div className="sticky bottom-4 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#4F6DF5]/35 bg-white/95 dark:bg-[#0c1220]/95 backdrop-blur-xl px-4 py-3 shadow-2xl">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
        <span className="size-2 rounded-full bg-amber-500 animate-pulse" />
        <span>
          {dirtyCount} unsaved {dirtyCount === 1 ? "change" : "changes"} in {scopeLabel}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={isSaving}
          onClick={onReset}
        >
          <RotateCcw className="size-3.5 mr-1" />
          Reset
        </Button>
        <Button
          type="button"
          variant="primary"
          size="sm"
          loading={isSaving}
          onClick={onSave}
        >
          Save Changes
        </Button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Left-Sidebar Split Layout (Master-Detail) Matrix Editor                    */
/* -------------------------------------------------------------------------- */

interface SidebarModuleItem {
  key: ModuleKey;
  title: string;
  tier: "CORE" | "ADVANCED";
  enabled: boolean;
  enabledCount: number;
  totalCount: number;
}

function PermissionMatrixEditor({
  matrix,
  readOnly,
  onChange,
  searchQuery,
  onSearchChange,
}: {
  matrix: PermissionMatrix;
  readOnly: boolean;
  onChange?: (next: PermissionMatrix) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}) {
  const [selectedModuleKey, setSelectedModuleKey] = useState<ModuleKey>("leads");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const rightPanelRef = useRef<HTMLDivElement>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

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

  const toggleAllVisibleInModule = (moduleKey: BooleanModuleKey, val: boolean) => {
    if (readOnly || !onChange) return;
    const spec = MODULE_SPECS.find((m) => m.key === moduleKey);
    if (!spec) return;
    const currentMod = matrix[moduleKey] as unknown as Record<string, boolean>;
    const nextMod: Record<string, boolean> = {
      ...currentMod,
      enabled: val,
    };
    for (const f of spec.fields) {
      if (showAdvanced || !f.advanced) {
        nextMod[f.key] = val;
      }
    }
    onChange({
      ...matrix,
      [moduleKey]: nextMod,
    } as PermissionMatrix);
  };

  const { sidebarCore, sidebarAdvanced, hiddenAdvancedMatchCount } = useMemo(() => {
    const leadsVisibleFields = LEADS_SECTION_FIELDS.filter(
      (f) => showAdvanced || !f.advanced
    );
    const leadsEnabledCount = leadsVisibleFields.filter(
      (f) => matrix.leads.sections[f.key]
    ).length;

    const leadsMatches =
      !isSearching ||
      LEADS_META.title.toLowerCase().includes(normalizedQuery) ||
      LEADS_META.description.toLowerCase().includes(normalizedQuery) ||
      "scope".includes(normalizedQuery) ||
      "access level".includes(normalizedQuery) ||
      leadsVisibleFields.some(
        (f) =>
          f.label.toLowerCase().includes(normalizedQuery) ||
          f.description.toLowerCase().includes(normalizedQuery)
      );

    const coreList: SidebarModuleItem[] = [];
    if (leadsMatches) {
      coreList.push({
        key: "leads",
        title: LEADS_META.title,
        tier: "CORE",
        enabled: matrix.leads.enabled,
        enabledCount: leadsEnabledCount,
        totalCount: leadsVisibleFields.length,
      });
    }

    const advList: SidebarModuleItem[] = [];
    let hiddenAdvMatches = 0;

    for (const spec of MODULE_SPECS) {
      const modObj = matrix[spec.key] as unknown as Record<string, boolean>;
      const tierFields = spec.fields.filter((f) => showAdvanced || !f.advanced);
      const enabledCount = tierFields.filter((f) => Boolean(modObj[f.key])).length;

      const matches =
        !isSearching ||
        spec.title.toLowerCase().includes(normalizedQuery) ||
        spec.description.toLowerCase().includes(normalizedQuery) ||
        tierFields.some(
          (f) =>
            f.label.toLowerCase().includes(normalizedQuery) ||
            f.description.toLowerCase().includes(normalizedQuery)
        );

      if (spec.tier === "CORE") {
        if (matches) {
          coreList.push({
            key: spec.key,
            title: spec.title,
            tier: "CORE",
            enabled: Boolean(modObj.enabled),
            enabledCount,
            totalCount: tierFields.length,
          });
        }
      } else {
        if (showAdvanced) {
          if (matches) {
            advList.push({
              key: spec.key,
              title: spec.title,
              tier: "ADVANCED",
              enabled: Boolean(modObj.enabled),
              enabledCount,
              totalCount: tierFields.length,
            });
          }
        } else if (isSearching) {
          const advMatch =
            spec.title.toLowerCase().includes(normalizedQuery) ||
            spec.description.toLowerCase().includes(normalizedQuery) ||
            spec.fields.some(
              (f) =>
                f.label.toLowerCase().includes(normalizedQuery) ||
                f.description.toLowerCase().includes(normalizedQuery)
            );
          if (advMatch) hiddenAdvMatches++;
        }
      }
    }

    return {
      sidebarCore: coreList,
      sidebarAdvanced: advList,
      hiddenAdvancedMatchCount: hiddenAdvMatches,
    };
  }, [matrix, showAdvanced, isSearching, normalizedQuery]);

  const allVisibleKeys = useMemo(
    () => [...sidebarCore, ...sidebarAdvanced].map((m) => m.key),
    [sidebarCore, sidebarAdvanced]
  );

  const activeModuleKey: ModuleKey | null = useMemo(() => {
    if (allVisibleKeys.length === 0) return null;
    if (allVisibleKeys.includes(selectedModuleKey)) return selectedModuleKey;
    return allVisibleKeys[0];
  }, [allVisibleKeys, selectedModuleKey]);

  useEffect(() => {
    rightPanelRef.current?.scrollTo({ top: 0, behavior: "auto" });
  }, [activeModuleKey]);

  const advancedModulesTotal = MODULE_SPECS.filter(
    (m) => m.tier === "ADVANCED"
  ).length;
  const advancedModulesEnabled = MODULE_SPECS.filter((m) => {
    if (m.tier !== "ADVANCED") return false;
    const mod = matrix[m.key] as unknown as Record<string, boolean>;
    return Boolean(mod.enabled);
  }).length;

  const renderSidebarButton = (item: SidebarModuleItem) => {
    const isActive = activeModuleKey === item.key;
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => setSelectedModuleKey(item.key)}
        className={cn(
          "w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
          isActive
            ? "bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] font-semibold border border-[#4F6DF5]/30"
            : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-white/[0.04] border border-transparent"
        )}
      >
        <span className="text-xs truncate">{item.title}</span>
        <span
          className={cn(
            "shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded-full",
            item.enabled
              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              : "bg-slate-200/80 dark:bg-white/[0.06] text-slate-500 dark:text-slate-400"
          )}
        >
          {item.enabled
            ? item.totalCount > 0
              ? `${item.enabledCount} / ${item.totalCount} on`
              : "ON"
            : "OFF"}
        </span>
      </button>
    );
  };

  const renderRightPanel = () => {
    if (!activeModuleKey) {
      return (
        <Card className="p-10 text-center space-y-3">
          <div className="text-sm font-medium text-slate-900 dark:text-white">
            No matching modules or permissions
          </div>
          <p className="text-xs text-[var(--muted-foreground)]">
            No visible items match &ldquo;{searchQuery.trim()}&rdquo;.
          </p>
          {hiddenAdvancedMatchCount > 0 && (
            <div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowAdvanced(true)}
              >
                Show {hiddenAdvancedMatchCount} match
                {hiddenAdvancedMatchCount === 1 ? "" : "es"} in Advanced Modules
              </Button>
            </div>
          )}
        </Card>
      );
    }

    if (activeModuleKey === "leads") {
      const leadsEnabled = matrix.leads.enabled;
      const tierSections = LEADS_SECTION_FIELDS.filter(
        (s) => showAdvanced || !s.advanced
      );
      const leadsHeaderMatch =
        !isSearching ||
        LEADS_META.title.toLowerCase().includes(normalizedQuery) ||
        LEADS_META.description.toLowerCase().includes(normalizedQuery);
      const matchingSections = leadsHeaderMatch
        ? tierSections
        : tierSections.filter(
            (s) =>
              s.label.toLowerCase().includes(normalizedQuery) ||
              s.description.toLowerCase().includes(normalizedQuery)
          );

      return (
        <Card className="p-0 overflow-hidden">
          <div className="px-5 py-4 bg-slate-50/70 dark:bg-white/[0.02] border-b border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {LEADS_META.title}
                </h3>
                <Badge tone={leadsEnabled ? "ok" : "warn"}>
                  {leadsEnabled ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
                {LEADS_META.description}
              </p>
            </div>

            <ToggleSwitch
              size="lg"
              checked={leadsEnabled}
              disabled={readOnly}
              label="Enable Leads module"
              onChange={(next) => updateLeads({ enabled: next })}
            />
          </div>

          {!leadsEnabled && (
            <div className="px-5 py-2.5 bg-amber-500/8 border-b border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
              <Info className="size-3.5 shrink-0" />
              <span>Turn on this module to customize these permissions.</span>
            </div>
          )}

          <div
            className={cn(
              "divide-y divide-slate-200/70 dark:divide-white/[0.06] transition-opacity",
              !leadsEnabled && "opacity-50 pointer-events-none select-none"
            )}
          >
            <div className="p-5 grid grid-cols-1 xl:grid-cols-2 gap-5 bg-white/40 dark:bg-transparent">
              <div className="space-y-2">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white">
                    Lead Ownership Scope
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Choose whether users see leads assigned to them or leads they created.
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-slate-100/90 dark:bg-white/[0.04] p-1 border border-slate-200/80 dark:border-white/[0.08]">
                  {(
                    [
                      { id: "ASSIGNED", label: "Assigned" },
                      { id: "CREATED", label: "Created" },
                    ] as Array<{ id: LeadScopeMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={readOnly || !leadsEnabled}
                      onClick={() => updateLeads({ scopeMode: opt.id })}
                      className={cn(
                        "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all",
                        matrix.leads.scopeMode === opt.id
                          ? "bg-[#4F6DF5] text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white",
                        readOnly || !leadsEnabled ? "cursor-not-allowed" : "cursor-pointer"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-white">
                    Data Visibility Level
                  </div>
                  <p className="text-xs text-[var(--muted-foreground)]">
                    Control whether users see only their own leads, their team&apos;s, or all leads.
                  </p>
                </div>
                <div className="inline-flex rounded-xl bg-slate-100/90 dark:bg-white/[0.04] p-1 border border-slate-200/80 dark:border-white/[0.08]">
                  {(
                    [
                      { id: "SELF", label: "Self" },
                      { id: "TEAM", label: "Team" },
                      { id: "ALL", label: "All" },
                    ] as Array<{ id: LeadAccessLevel; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={readOnly || !leadsEnabled}
                      onClick={() => updateLeads({ accessLevel: opt.id })}
                      className={cn(
                        "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all",
                        matrix.leads.accessLevel === opt.id
                          ? "bg-[#4F6DF5] text-white shadow-xs"
                          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white",
                        readOnly || !leadsEnabled ? "cursor-not-allowed" : "cursor-pointer"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {matchingSections.map((sec) => (
              <PermissionRow
                key={sec.key}
                title={sec.label}
                description={sec.description}
                advanced={sec.advanced}
                checked={matrix.leads.sections[sec.key]}
                disabled={readOnly || !leadsEnabled}
                onChange={(next) => updateLeadsSection(sec.key, next)}
              />
            ))}
          </div>
        </Card>
      );
    }

    const spec = MODULE_SPECS.find((m) => m.key === activeModuleKey);
    if (!spec) return null;

    const modObj = matrix[spec.key] as unknown as Record<string, boolean>;
    const isEnabled = Boolean(modObj.enabled);
    const tierFields = spec.fields.filter((f) => showAdvanced || !f.advanced);
    const headerMatch =
      !isSearching ||
      spec.title.toLowerCase().includes(normalizedQuery) ||
      spec.description.toLowerCase().includes(normalizedQuery);
    const fieldsToRender = headerMatch
      ? tierFields
      : tierFields.filter(
          (f) =>
            f.label.toLowerCase().includes(normalizedQuery) ||
            f.description.toLowerCase().includes(normalizedQuery)
        );

    return (
      <Card className="p-0 overflow-hidden">
        <div className="px-5 py-4 bg-slate-50/70 dark:bg-white/[0.02] border-b border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {spec.title}
              </h3>
              <Badge tone={isEnabled ? "ok" : "warn"}>
                {isEnabled ? "Enabled" : "Disabled"}
              </Badge>
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              {spec.description}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {!readOnly && tierFields.length > 0 && (
              <button
                type="button"
                onClick={() => toggleAllVisibleInModule(spec.key, !isEnabled)}
                className="text-xs font-semibold text-[#4F6DF5] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                {isEnabled ? "Clear All" : "Enable All"}
              </button>
            )}
            <ToggleSwitch
              size="lg"
              checked={isEnabled}
              disabled={readOnly}
              label={`Enable ${spec.title}`}
              onChange={(next) => updateBooleanModule(spec.key, "enabled", next)}
            />
          </div>
        </div>

        {!isEnabled && tierFields.length > 0 && (
          <div className="px-5 py-2.5 bg-amber-500/8 border-b border-amber-500/20 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <Info className="size-3.5 shrink-0" />
            <span>Turn on this module to customize these permissions.</span>
          </div>
        )}

        {fieldsToRender.length > 0 ? (
          <div
            className={cn(
              "divide-y divide-slate-200/70 dark:divide-white/[0.06] transition-opacity",
              !isEnabled && "opacity-50 pointer-events-none select-none"
            )}
          >
            {fieldsToRender.map((f) => (
              <PermissionRow
                key={f.key}
                title={f.label}
                description={f.description}
                advanced={f.advanced}
                checked={Boolean(modObj[f.key])}
                disabled={readOnly || !isEnabled}
                onChange={(next) => updateBooleanModule(spec.key, f.key, next)}
              />
            ))}
          </div>
        ) : (
          <div className="p-6 text-xs text-[var(--muted-foreground)]">
            {spec.key === "trial"
              ? "Access to the Trials workspace is controlled directly by the master switch above."
              : "No additional permissions in this view."}
          </div>
        )}
      </Card>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <Card className="lg:col-span-4 xl:col-span-3 p-3 space-y-3 lg:sticky lg:top-20">
        <div className="relative">
          <Search className="size-3.5 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search module or permission..."
            className="pl-8 pr-8 h-9 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--muted-foreground)] hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>

        <div className="space-y-1">
          <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
            Core Modules
          </div>
          {sidebarCore.length > 0 ? (
            <div className="space-y-0.5">
              {sidebarCore.map(renderSidebarButton)}
            </div>
          ) : (
            <div className="px-2 py-2 text-xs text-[var(--muted-foreground)]">
              No core modules match.
            </div>
          )}
        </div>

        {showAdvanced && sidebarAdvanced.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
            <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">
              Advanced / Upcoming
            </div>
            <div className="space-y-0.5">
              {sidebarAdvanced.map(renderSidebarButton)}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => setShowAdvanced((prev) => !prev)}
            aria-pressed={showAdvanced}
            className={cn(
              "w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer",
              showAdvanced
                ? "bg-[#4F6DF5]/10 border-[#4F6DF5]/35 text-[#4F6DF5] dark:text-[#60A5FA]"
                : "bg-slate-50/70 dark:bg-white/[0.02] border-slate-200/80 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-[#4F6DF5]/40"
            )}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <SlidersHorizontal className="size-3.5 shrink-0" />
              <span className="truncate">Show Advanced / Upcoming Modules</span>
            </span>
            <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-white/[0.08]">
              {advancedModulesEnabled}/{advancedModulesTotal}
            </span>
          </button>
        </div>
      </Card>

      <div
        ref={rightPanelRef}
        className="lg:col-span-8 xl:col-span-9 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6.5rem)] lg:overflow-y-auto"
      >
        {renderRightPanel()}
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
  const [searchQuery, setSearchQuery] = useState("");

  // Master Tab State
  const [masterMatrix, setMasterMatrix] = useState<PermissionMatrix>(initialMaster);
  const [savedMasterMatrix, setSavedMasterMatrix] =
    useState<PermissionMatrix>(initialMaster);
  const [isSavingMaster, setIsSavingMaster] = useState(false);

  // Profile Tab State
  const [profiles, setProfiles] =
    useState<PermissionProfileOption[]>(initialProfiles);
  const [selectedProfileId, setSelectedProfileId] = useState<string>("");
  const [profileMatrix, setProfileMatrix] = useState<PermissionMatrix | null>(null);
  const [savedProfileMatrix, setSavedProfileMatrix] =
    useState<PermissionMatrix | null>(null);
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
        toast.error(
          "Save Failed",
          res.error || "Could not save master permissions."
        );
        return;
      }
      setMasterMatrix(res.permissions);
      setSavedMasterMatrix(res.permissions);
      toast.success(
        "Master Permissions Saved",
        "Global master permission matrix updated."
      );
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
        toast.error(
          "Load Failed",
          res.error || "Could not load profile permissions."
        );
        setProfileMatrix(null);
        return;
      }
      setProfileMatrix(res.permissions);
      setSavedProfileMatrix(res.permissions);
      setProfileHasCustom(Boolean(res.hasCustomPermissions));
    } catch {
      toast.error("Error", "Unexpected error while loading profile permissions.");
      setProfileMatrix(null);
    } finally {
      setIsLoadingProfile(false);
    }
  };

  const handleApplyPreset = (presetKey: PresetKey, label: string) => {
    if (!profileMatrix) return;
    setProfileMatrix(buildPresetMatrix(presetKey, profileMatrix));
    toast.info(
      `Applied "${label}" Preset`,
      "Review changes and click Save Changes to apply."
    );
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
      "Review changes and click Save Changes to apply."
    );
  };

  const handleClearProfile = () => {
    setProfileMatrix(getDefaultProfilePermissions());
    toast.info(
      "Cleared Profile Toggles",
      "All toggles set to OFF. Click Save Changes to apply."
    );
  };

  const handleSaveProfile = async () => {
    if (!selectedProfileId || !profileMatrix) return;
    setIsSavingProfile(true);
    try {
      const res = await saveProfilePermissionsAction(
        selectedProfileId,
        profileMatrix
      );
      if (!res.success || !res.permissions) {
        toast.error(
          "Save Failed",
          res.error || "Could not save profile permissions."
        );
        return;
      }
      setProfileMatrix(res.permissions);
      setSavedProfileMatrix(res.permissions);
      setProfileHasCustom(true);
      setProfiles((prev) =>
        prev.map((p) =>
          p.id === selectedProfileId ? { ...p, hasCustomPermissions: true } : p
        )
      );
      toast.success(
        "Profile Permissions Saved",
        "Profile permission rules have been updated."
      );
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
        toast.error(
          "Load Failed",
          res.error || "Could not inspect employee permissions."
        );
        setEmployeeResult(null);
        return;
      }
      setEmployeeResult(res.result);
    } catch {
      toast.error(
        "Error",
        "Unexpected error while loading employee permissions."
      );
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

  const masterDirtyCount = useMemo(
    () => countMatrixDifferences(masterMatrix, savedMasterMatrix),
    [masterMatrix, savedMasterMatrix]
  );

  const profileDirtyCount = useMemo(() => {
    if (!profileMatrix || !savedProfileMatrix) return 0;
    return countMatrixDifferences(profileMatrix, savedProfileMatrix);
  }, [profileMatrix, savedProfileMatrix]);

  const handleResetMaster = () => {
    setMasterMatrix(savedMasterMatrix);
    toast.info("Changes Reset", "Reverted Master permissions to last saved state.");
  };

  const handleResetProfile = () => {
    if (!savedProfileMatrix) return;
    setProfileMatrix(savedProfileMatrix);
    toast.info("Changes Reset", "Reverted Profile permissions to last saved state.");
  };

  const masterPanel = (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-[#4F6DF5]/20">
        <div className="flex items-start gap-3">
          <div className="size-9 rounded-xl bg-[#4F6DF5]/12 text-[#4F6DF5] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
            <ShieldCheck className="size-4.5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Global Master Permission Matrix
            </div>
            <p className="text-xs text-[var(--muted-foreground)] mt-0.5">
              Organization-wide ceiling. Effective permissions are computed as{" "}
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
          Save Changes
        </Button>
      </Card>

      <PermissionMatrixEditor
        matrix={masterMatrix}
        readOnly={false}
        onChange={setMasterMatrix}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <StickySaveBar
        dirtyCount={masterDirtyCount}
        scopeLabel="Master"
        isSaving={isSavingMaster}
        onReset={handleResetMaster}
        onSave={handleSaveMaster}
      />
    </div>
  );

  const profilePanel = (
    <div className="space-y-4">
      <Card className="p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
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
                variant="primary"
                size="md"
                loading={isSavingProfile}
                onClick={handleSaveProfile}
              >
                Save Changes
              </Button>
            </div>
          )}
        </div>

        {selectedProfile && profileMatrix && !isLoadingProfile && (
          <div className="pt-3 border-t border-slate-200/80 dark:border-white/[0.08] flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--muted-foreground)] mr-1">
              1-Click Presets:
            </span>
            {ROLE_PRESETS.map((preset) => (
              <Button
                key={preset.key}
                type="button"
                variant="secondary"
                size="sm"
                disabled={isSavingProfile}
                onClick={() => handleApplyPreset(preset.key, preset.label)}
              >
                {preset.label}
              </Button>
            ))}
            <div className="h-4 w-px bg-slate-200 dark:bg-white/[0.1] mx-0.5 hidden sm:block" />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSavingProfile}
              onClick={handleCopyFromMaster}
            >
              <Copy className="size-3 mr-1" />
              Copy from Master
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isSavingProfile}
              onClick={handleClearProfile}
            >
              <Eraser className="size-3 mr-1" />
              Clear All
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
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
          <StickySaveBar
            dirtyCount={profileDirtyCount}
            scopeLabel={selectedProfile?.name || "Profile"}
            isSaving={isSavingProfile}
            onReset={handleResetProfile}
            onSave={handleSaveProfile}
          />
        </>
      ) : null}
    </div>
  );

  const employeePanel = (
    <div className="space-y-4">
      <Card className="p-4 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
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
          <PermissionMatrixEditor
            matrix={employeeResult.effective}
            readOnly={true}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
          />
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
