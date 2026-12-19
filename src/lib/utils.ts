export { cn } from "cn";

/**
 * Normalizes phone numbers to prevent duplicate bypasses via formatting differences.
 * Strips non-digits, and removes leading country code (+91/91) or leading 0 for 10-digit formats.
 */
export function normalizePhoneNumber(raw: string): string {
  if (!raw) return "";
  const cleaned = raw.replace(/\D/g, "");

  // If 11 digits starting with 0 (e.g. 09876543210), strip the leading 0
  if (cleaned.length === 11 && cleaned.startsWith("0")) {
    return cleaned.slice(1);
  }

  // If 12 digits starting with 91 (e.g. 919876543210 or +91), strip the 91
  if (cleaned.length === 12 && cleaned.startsWith("91")) {
    return cleaned.slice(2);
  }

  return cleaned;
}

/**
 * Maps incoming status filter query parameters to stored database status values.
 */
export function normalizeStatusFilter(param?: string): string | undefined {
  if (!param || param === "ALL" || param.toLowerCase() === "all") return undefined;
  const upper = param.toUpperCase();
  if (upper === "FOLLOWUPS" || upper === "FOLLOW_UP" || upper === "FOLLOW-UPS") return "FOLLOW_UP";
  if (upper === "TRIALS" || upper === "TRIAL") return "TRIAL";
  if (upper === "CLIENTS" || upper === "CLIENT") return "CLIENT";
  if (upper === "UNFOLLOWED" || upper === "UNREAD") return "UNREAD";
  if (upper === "READ") return "READ";
  if (upper === "DISPOSED") return "DISPOSED";
  return upper;
}

/**
 * Confirmed Lead Response options (12 exact options in order):
 * Callback, NPC, Do Not Trade, Not Reachable, Switch Off, Not Interested,
 * Call Disconnect, Language Issue, Busy, FT, Interested, Paid.
 */
export const LEAD_RESPONSE_OPTIONS = [
  "Callback",
  "NPC",
  "Do Not Trade",
  "Not Reachable",
  "Switch Off",
  "Not Interested",
  "Call Disconnect",
  "Language Issue",
  "Busy",
  "FT",
  "Interested",
  "Paid",
] as const;

export type LeadResponseOption = (typeof LEAD_RESPONSE_OPTIONS)[number];

/**
 * Confirmed Lead Source options (11 exact options in order):
 * Premium Lead, HNI Lead, Weblead, Fresh Lead, SEO, PMS, Emphasis,
 * Live, Callback, Interested, Web MT.
 */
export const LEAD_SOURCE_OPTIONS = [
  "Premium Lead",
  "HNI Lead",
  "Weblead",
  "Fresh Lead",
  "SEO",
  "PMS",
  "Emphasis",
  "Live",
  "Callback",
  "Interested",
  "Web MT",
] as const;

export type LeadSourceOption = (typeof LEAD_SOURCE_OPTIONS)[number];

/**
 * Confirmed Profile options (6 exact options in order):
 * Trader, Businessman, Student, Investor, Dabba Trader, Fresher.
 */
export const LEAD_PROFILE_OPTIONS = [
  "Trader",
  "Businessman",
  "Student",
  "Investor",
  "Dabba Trader",
  "Fresher",
] as const;

export type LeadProfileOption = (typeof LEAD_PROFILE_OPTIONS)[number];

/**
 * Confirmed Experience options (5 exact options in order):
 * Not Started, Fresher, 1 Year, 5 Year, 10 Year.
 */
export const LEAD_EXPERIENCE_OPTIONS = [
  "Not Started",
  "Fresher",
  "1 Year",
  "5 Year",
  "10 Year",
] as const;

export type LeadExperienceOption = (typeof LEAD_EXPERIENCE_OPTIONS)[number];

/**
 * 8 Lifecycle status headers supported by the search mapping and CRM workflow.
 */
export const LIFECYCLE_TABS = [
  { key: "UNREAD", label: "Unread" },
  { key: "READ", label: "Read" },
  { key: "FOLLOW_UP", label: "Followups" },
  { key: "TRIAL", label: "Trials" },
  { key: "CLIENT", label: "Clients" },
  { key: "DISPOSED", label: "Disposed" },
  { key: "DELETED", label: "Deleted" },
  { key: "AVAILABLE", label: "Available" },
] as const;

export type LifecycleTabKey = (typeof LIFECYCLE_TABS)[number]["key"];

export function mapStatusToLifecycleKey(status?: string | null): LifecycleTabKey {
  const upper = (status || "").toUpperCase().trim();
  if (upper === "UNREAD" || upper === "UNFOLLOWED") return "UNREAD";
  if (upper === "READ") return "READ";
  if (upper === "FOLLOW_UP" || upper === "FOLLOWUPS" || upper === "FOLLOW-UP" || upper === "FOLLOW-UPS") return "FOLLOW_UP";
  if (upper === "TRIAL" || upper === "TRIALS") return "TRIAL";
  if (upper === "CLIENT" || upper === "CLIENTS") return "CLIENT";
  if (upper === "DISPOSED") return "DISPOSED";
  if (upper === "DELETED") return "DELETED";
  return "AVAILABLE"; // UNFOLLOWED, AVAILABLE, etc.
}

/**
 * Returns subtle card surface/accent classes for read/worked leads and
 * response-specific badge/card accents across Admin, Manager, and Employee lists.
 */
export function getLeadCardVisualClasses(
  status?: string | null,
  leadResponse?: string | null
): { cardClass: string; responseBadgeClass: string } {
  const normStatus = (status || "").trim().toUpperCase();
  const normResp = (leadResponse || "").trim().toLowerCase();
  const isWorked = Boolean(normStatus && normStatus !== "UNREAD" && normStatus !== "UNFOLLOWED");

  let responseAccent = "";
  let responseBadgeClass =
    "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25";

  if (normResp) {
    if (normResp === "interested" || normResp === "intrested") {
      responseAccent =
        "border-l-4 !border-l-emerald-500 dark:!border-l-emerald-400 !bg-emerald-50/85 dark:!bg-emerald-950/45 !border-emerald-200/90 dark:!border-emerald-500/30";
      responseBadgeClass =
        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    } else if (
      normResp.includes("callback") ||
      normResp.includes("call back") ||
      normResp.includes("follow")
    ) {
      responseAccent =
        "border-l-4 !border-l-[#4F6DF5] dark:!border-l-[#60A5FA] !bg-blue-50/85 dark:!bg-blue-950/45 !border-blue-200/90 dark:!border-blue-500/30";
      responseBadgeClass =
        "bg-[#DBEAFE]/80 dark:bg-[#4F6DF5]/20 text-[#4F6DF5] dark:text-[#60A5FA] border-[#4F6DF5]/30";
    } else if (
      normResp === "ft" ||
      normResp.includes("free trial") ||
      normResp === "trial"
    ) {
      responseAccent =
        "border-l-4 !border-l-cyan-500 dark:!border-l-cyan-400 !bg-cyan-50/85 dark:!bg-cyan-950/45 !border-cyan-200/90 dark:!border-cyan-500/30";
      responseBadgeClass =
        "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30";
    } else if (normResp === "paid" || normResp === "payment" || normResp === "client") {
      responseAccent =
        "border-l-4 !border-l-teal-500 dark:!border-l-teal-400 !bg-teal-50/85 dark:!bg-teal-950/45 !border-teal-200/90 dark:!border-teal-500/30";
      responseBadgeClass =
        "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30";
    } else if (
      normResp.includes("not interested") ||
      normResp.includes("not intrested") ||
      normResp === "ni" ||
      normResp.includes("do not trade") ||
      normResp === "dnt" ||
      normResp.includes("dispose")
    ) {
      responseAccent =
        "border-l-4 !border-l-rose-500 dark:!border-l-rose-400 !bg-rose-50/85 dark:!bg-rose-950/45 !border-rose-200/90 dark:!border-rose-500/30";
      responseBadgeClass =
        "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30";
    } else if (
      normResp === "busy" ||
      normResp.includes("not reachable") ||
      normResp.includes("switch off") ||
      normResp === "npc" ||
      normResp.includes("disconnect") ||
      normResp.includes("language")
    ) {
      responseAccent =
        "border-l-4 !border-l-amber-500 dark:!border-l-amber-400 !bg-amber-50/85 dark:!bg-amber-950/45 !border-amber-200/90 dark:!border-amber-500/30";
      responseBadgeClass =
        "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    } else {
      responseAccent =
        "border-l-4 !border-l-indigo-500 dark:!border-l-indigo-400 !bg-indigo-50/80 dark:!bg-indigo-950/40 !border-indigo-200/90 dark:!border-indigo-500/30";
      responseBadgeClass =
        "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30";
    }
  }

  const cardClass = responseAccent
    ? responseAccent
    : isWorked
      ? "border-l-4 !border-l-[#4F6DF5]/70 dark:!border-l-[#60A5FA]/75 !bg-slate-100/85 dark:!bg-slate-800/70 !border-slate-300/75 dark:!border-slate-600/50"
      : "";

  return { cardClass, responseBadgeClass };
}

/**
 * Normalizes a lead search string and strips optional `#` or `ID:` prefixes
 * for matching against `Lead.id` (e.g. `#ABC123`, `ID: 8x8u48hf`, or full cuid).
 */
export function normalizeLeadIdSearch(rawSearch: string): {
  trimmed: string;
  idNeedle: string;
} {
  const trimmed = rawSearch.trim();
  const idNeedle = trimmed.replace(/^(?:#|id\s*:\s*)+/i, "").trim();
  return { trimmed, idNeedle };
}

/**
 * Client-side lead search matcher supporting Lead ID (with or without `#`),
 * name, mobile, email, city, state, source, response, and assigned staff.
 */
export function matchesLeadSearch(
  lead: {
    id?: string | null;
    name?: string | null;
    mobile?: string | null;
    email?: string | null;
    city?: string | null;
    state?: string | null;
    leadSource?: string | null;
    leadResponse?: string | null;
    assignedTo?: { name?: string | null } | null;
  },
  rawSearch: string
): boolean {
  const { trimmed, idNeedle } = normalizeLeadIdSearch(rawSearch);
  if (!trimmed) return true;

  const q = trimmed.toLowerCase();
  const idQ = idNeedle.toLowerCase();

  return (
    (idQ.length > 0 && (lead.id || "").toLowerCase().includes(idQ)) ||
    (lead.name || "").toLowerCase().includes(q) ||
    (lead.mobile || "").includes(trimmed) ||
    (lead.email || "").toLowerCase().includes(q) ||
    (lead.city || "").toLowerCase().includes(q) ||
    (lead.state || "").toLowerCase().includes(q) ||
    (lead.leadSource || "").toLowerCase().includes(q) ||
    (lead.leadResponse || "").toLowerCase().includes(q) ||
    (lead.assignedTo?.name || "").toLowerCase().includes(q)
  );
}

/**
 * Validates that a lead has essential client details (name + valid 10-digit mobile or email)
 * before allowing a payment to be raised. Returns null when valid, or an error message.
 */
export function validateLeadForPayment(
  lead: {
    name?: string | null;
    mobile?: string | null;
    email?: string | null;
  } | null
): string | null {
  if (!lead) {
    return "Target lead details are missing.";
  }

  const name = (lead.name || "").trim();
  const mobileDigits = (lead.mobile || "").replace(/\D/g, "");
  const email = (lead.email || "").trim();
  const hasValidMobile = mobileDigits.length >= 10;
  const hasValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  if (!name || (!hasValidMobile && !hasValidEmail)) {
    return "Cannot raise payment: lead is missing required details (valid name and 10-digit mobile or email). Please update the lead details first.";
  }

  return null;
}
