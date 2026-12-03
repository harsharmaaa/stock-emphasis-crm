import type { PermissionMatrix } from "./types";

/**
 * Masks a mobile number (e.g., "9876543210" -> "XXXXXX3210") when hideMobile is active.
 */
export function maskMobileNumber(mobile: string | null | undefined): string {
  if (!mobile) return "";
  const trimmed = mobile.trim();
  if (trimmed.length <= 4) {
    return "X".repeat(trimmed.length);
  }
  const last4 = trimmed.slice(-4);
  return `${"X".repeat(Math.max(6, trimmed.length - 4))}${last4}`;
}

/**
 * Checks whether a lead status tab is visible under the given PermissionMatrix.
 */
export function isLeadStatusTabAllowed(
  statusValue: string,
  matrix: PermissionMatrix
): boolean {
  const s = statusValue.toUpperCase();
  if (s === "ALL") return matrix.leads.enabled;
  if (s === "UNREAD" || s === "READ" || s === "UNFOLLOWED") {
    return matrix.leads.sections.unreadRead;
  }
  if (s === "FOLLOW_UP" || s === "FOLLOWUPS") {
    return matrix.leads.sections.followups;
  }
  if (s === "TRIAL" || s === "TRIALS") {
    return matrix.leads.sections.trials;
  }
  if (s === "CLIENT" || s === "CLIENTS") {
    return matrix.leads.sections.clients;
  }
  if (s === "DISPOSED" || s === "DISPOSE") {
    return matrix.leads.sections.disposedLeads;
  }
  if (s === "DELETED") {
    return matrix.leads.sections.deletedLeads;
  }
  if (s === "UNALLOCATED" || s === "UNALLOTED") {
    return matrix.leads.sections.unallocatedLeads;
  }
  return true;
}
