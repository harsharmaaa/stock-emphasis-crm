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
 * Returns a single uniform card highlight for read/worked leads and
 * response-specific badge accents across Admin, Manager, and Employee lists.
 */
export function getLeadCardVisualClasses(
  status?: string | null,
  leadResponse?: string | null
): { cardClass: string; responseBadgeClass: string } {
  const normStatus = (status || "").trim().toUpperCase();
  const normResp = (leadResponse || "").trim().toLowerCase();
  const isWorked = Boolean(normStatus && normStatus !== "UNREAD" && normStatus !== "UNFOLLOWED");
  const isReadOrWorked = isWorked || Boolean(normResp);

  let responseBadgeClass =
    "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/25";

  if (normResp) {
    if (normResp === "interested" || normResp === "intrested") {
      responseBadgeClass =
        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30";
    } else if (
      normResp.includes("callback") ||
      normResp.includes("call back") ||
      normResp.includes("follow")
    ) {
      responseBadgeClass =
        "bg-[#DBEAFE]/80 dark:bg-[#4F6DF5]/20 text-[#4F6DF5] dark:text-[#60A5FA] border-[#4F6DF5]/30";
    } else if (
      normResp === "ft" ||
      normResp.includes("free trial") ||
      normResp === "trial"
    ) {
      responseBadgeClass =
        "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30";
    } else if (normResp === "paid" || normResp === "payment" || normResp === "client") {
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
      responseBadgeClass =
        "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30";
    } else {
      responseBadgeClass =
        "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30";
    }
  }

  const cardClass = isReadOrWorked
    ? "border-l-4 !bg-[#E8EEFF] !border-[#93A9FA] !border-l-[#4F6DF5] dark:!bg-[#132347] dark:!border-[#3B5BDB]/65 dark:!border-l-[#60A5FA]"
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
 * Returns true only when the query looks like a phone number (at least 2 digits
 * and no ASCII letters mixed in, so alphanumeric Lead IDs like `nwu02a3y` do not
 * accidentally trigger partial mobile-number matches).
 */
export function isPhoneLikeQuery(rawSearch: string): boolean {
  const trimmed = rawSearch.trim();
  if (!trimmed || /[a-z]/i.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, "");
  return digits.length >= 2;
}

/**
 * Deterministically ranks lead search results so exact/suffix Lead ID matches
 * always appear at the top above substring ID or name/email/mobile matches.
 */
export function rankLeadSearchResults<T extends { id: string }>(
  leads: readonly T[],
  rawSearch: string
): T[] {
  const { idNeedle } = normalizeLeadIdSearch(rawSearch);
  if (!idNeedle || leads.length <= 1) return [...leads];

  const needleLower = idNeedle.toLowerCase();
  const getRank = (id: string): number => {
    const idLower = id.toLowerCase();
    if (idLower === needleLower) return 0;
    if (idLower.endsWith(needleLower)) return 1;
    if (idLower.includes(needleLower)) return 2;
    return 3;
  };

  return [...leads].sort((a, b) => getRank(a.id) - getRank(b.id));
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

export interface LeadMandatoryPaymentRules {
  emailMandatory?: boolean;
  panMandatory?: boolean;
  aadhaarMandatory?: boolean;
  dobMandatory?: boolean;
}

export function validateLeadMandatoryPaymentFields(
  lead: {
    email?: string | null;
    pan?: string | null;
    aadhar?: string | null;
    dob?: Date | string | null;
  } | null,
  rules?: LeadMandatoryPaymentRules | null
): string | null {
  if (!lead || !rules) return null;

  const missing: string[] = [];
  if (rules.emailMandatory && !lead.email?.trim()) {
    missing.push("Email");
  }
  if (rules.panMandatory && !lead.pan?.trim()) {
    missing.push("PAN");
  }
  if (rules.aadhaarMandatory && !lead.aadhar?.trim()) {
    missing.push("Aadhaar");
  }
  if (rules.dobMandatory) {
    const hasDob =
      lead.dob instanceof Date
        ? !isNaN(lead.dob.getTime())
        : Boolean(typeof lead.dob === "string" && lead.dob.trim());
    if (!hasDob) {
      missing.push("Date of Birth");
    }
  }

  if (missing.length > 0) {
    return `Please update the Lead details first. Missing required field(s): ${missing.join(", ")}.`;
  }

  return null;
}
