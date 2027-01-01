"use server";

import { requireManagerSession, assertNotImpersonating, handleActionError } from "@/src/lib/auth-guard";
import {
  getUserPermissionContext,
} from "@/src/features/permissions/server";
import { maskMobileNumber } from "@/src/features/permissions/utils";
import { prisma } from "@/src/lib/prisma";
import {
  normalizePhoneNumber,
  normalizeStatusFilter,
  normalizeLeadIdSearch,
  isPhoneLikeQuery,
  rankLeadSearchResults,
  LEAD_PROFILE_OPTIONS,
  LEAD_EXPERIENCE_OPTIONS,
} from "@/src/lib/utils";
import { getActiveLeadSourceNames } from "@/src/lib/lead-sources-helper";
import { getActiveLeadResponseNames } from "@/src/lib/lead-responses-helper";
import { logActivity } from "@/src/lib/activity-logger";
import { revalidatePath } from "next/cache";
import { Prisma, type Role } from "@prisma/client";
import {
  checkLeadHasConfirmedPayment,
  type AllotmentUserOption,
  type CreateLeadInput,
} from "@/src/features/leads/actions";
import type {
  EmployeeLeadCountFiltersInput,
  LeadCountSummaryResult,
  DispositionBreakdownItem,
} from "@/src/features/employee/lead-actions";

export type {
  EmployeeLeadCountFiltersInput,
  LeadCountSummaryResult,
  DispositionBreakdownItem,
};

// Canonical responses mapping
const CANONICAL_RESPONSE_MAP: Record<string, string> = {
  "call back": "Call Back",
  "callback": "Call Back",
  "call_back": "Call Back",
  "cb": "Call Back",
  "npc": "NPC",
  "do not trade": "Do Not Trade",
  "dnt": "Do Not Trade",
  "not reachable": "Not Reachable",
  "not rechable": "Not Reachable",
  "unreachable": "Not Reachable",
  "switch off": "Switch Off",
  "switched off": "Switch Off",
  "not interested": "Not Interested",
  "not intrested": "Not Interested",
  "ni": "Not Interested",
  "call disconnect": "Call Disconnected",
  "call disconnected": "Call Disconnected",
  "call disconnected ": "Call Disconnected",
  "disconnected": "Call Disconnected",
  "language issue": "Language Issue",
  "busy": "Busy",
  "ft": "FT",
  "free trial": "FT",
  "trial": "FT",
  "interested": "Interested",
  "intrested": "Interested",
  "paid": "Paid",
  "payment": "Paid",
};

const RESPONSE_VARIANTS_MAP: Record<string, string[]> = {
  "Call Back": ["Call Back", "callback", "Callback", "CALL BACK", "call_back", "CB", "cb"],
  "NPC": ["NPC", "npc", "Npc"],
  "Do Not Trade": ["Do Not Trade", "do not trade", "DNT", "dnt"],
  "Not Reachable": ["Not Reachable", "not reachable", "Not Rechable", "not rechable", "unreachable", "Unreachable"],
  "Switch Off": ["Switch Off", "switch off", "Switched Off", "switched off"],
  "Not Interested": ["Not Interested", "not interested", "Not Intrested", "not intrested", "NI", "ni"],
  "Call Disconnected": ["Call Disconnected", "call disconnected", "Call Disconnect", "call disconnect", "disconnected"],
  "Language Issue": ["Language Issue", "language issue"],
  "Busy": ["Busy", "busy"],
  "FT": ["FT", "ft", "Free Trial", "free trial", "Trial", "trial"],
  "Interested": ["Interested", "interested", "Intrested", "intrested"],
  "Paid": ["Paid", "paid", "Payment", "payment"],
};

function normalizeCanonicalResponse(resp: string): string {
  const trimmed = resp.trim();
  const lower = trimmed.toLowerCase();
  if (CANONICAL_RESPONSE_MAP[lower]) {
    return CANONICAL_RESPONSE_MAP[lower];
  }
  return trimmed;
}

function getResponseFilterVariants(canonicalOrRaw: string): string[] {
  const canonical = normalizeCanonicalResponse(canonicalOrRaw);
  const variants = RESPONSE_VARIANTS_MAP[canonical];
  if (variants && variants.length > 0) {
    return Array.from(new Set([canonical, canonicalOrRaw, ...variants]));
  }
  return Array.from(
    new Set([
      canonicalOrRaw,
      canonicalOrRaw.toLowerCase(),
      canonicalOrRaw.toUpperCase(),
    ])
  );
}

export interface ManagerLeadAssignedUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface ManagerLeadTeam {
  id: string;
  name: string;
}

export interface ManagerLeadItem {
  id: string;
  name: string;
  mobile: string;
  email: string | null;
  state: string | null;
  city: string | null;
  district: string | null;
  alternateMobile: string | null;
  dob: string | null;
  aadhar: string | null;
  fatherName: string | null;
  pan: string | null;
  gstin: string | null;
  occupation: string | null;
  segment: string | null;
  investment: string | null;
  profile: string | null;
  leadResponse: string | null;
  leadSource: string | null;
  description: string | null;
  experience: string | null;
  status: string;
  callbackDate: string | null;
  allotToId: string | null;
  teamId: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  // Aliased for convenience across consumers
  assignedTo: ManagerLeadAssignedUser | null;
  allotTo: ManagerLeadAssignedUser | null;
  team: ManagerLeadTeam | null;
}

export interface ManagerStatusCounts {
  ALL: number;
  UNREAD: number;
  READ: number;
  FOLLOW_UP: number;
  TRIAL: number;
  CLIENT: number;
  DISPOSED: number;
}

export interface GetManagerLeadsOptions {
  status?: string;
  statusIn?: string[];
  search?: string;
  page?: number;
  pageSize?: number;
  take?: number;
  skip?: number;
  all?: boolean;
  lastUpdateDate?: string | null;
  lastUpdateDateType?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  leadSource?: string | null;
  leadResponse?: string | null;
  leadResponseIn?: string[];
  trialStatus?: string | null;
  serviceStatus?: string | null;
  serviceId?: string | null;
  productId?: string | null;
  createdById?: string | null;
  leadOwnerId?: string | null;
  teamId?: string | null;
  leadAssignment?: string | null;
  paidRange?: string | null;
  paidMin?: number | null;
  paidMax?: number | null;
  recycleCount?: number | string | null;
  mobile?: string | null;
  skipStatusCounts?: boolean;
}

/**
 * Retrieves leads strictly isolated to the authenticated manager's team boundary.
 *
 * Boundary Rules:
 * 1. Leads assigned to any team led by the manager (teamId in ledTeams).
 * 2. Leads assigned to any direct subordinate of the manager (allotToId in subordinates).
 * 3. Leads assigned directly to the manager (allotToId === manager.id).
 *
 * Supports server-side pagination (default pageSize: 25) and fast status aggregation.
 *
 * @param statusOrOptions Optional status string (e.g. "UNREAD", "TRIALS") or options object
 */
export async function getManagerLeadsAction(
  statusOrOptions?: string | GetManagerLeadsOptions
): Promise<{
  success: boolean;
  leads?: ManagerLeadItem[];
  totalCount?: number;
  totalPages?: number;
  currentPage?: number;
  statusCounts?: ManagerStatusCounts;
  error?: string;
}> {
  try {
    // 1. Authentication & Role Check
    const manager = await requireManagerSession({ redirect: false });
    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    if (!permCtx.bypassAll && !permCtx.effective.leads.enabled) {
      return { success: false, error: "Forbidden: Leads module is disabled for your profile." };
    }
    const shouldHideMobile =
      !permCtx.bypassAll &&
      permCtx.effective.leads.sections.hideMobile;

    // Parse status, search and pagination parameters
    const isOptionsObj = typeof statusOrOptions === "object" && statusOrOptions !== null;
    const statusParam =
      typeof statusOrOptions === "string"
        ? statusOrOptions
        : statusOrOptions?.status;
    const searchParam = isOptionsObj
      ? statusOrOptions?.search?.trim()
      : undefined;

    const normalizedStatus = normalizeStatusFilter(statusParam);

    const page = isOptionsObj && statusOrOptions.page ? Math.max(1, statusOrOptions.page) : 1;
    const pageSize = isOptionsObj && statusOrOptions.pageSize
      ? Math.max(1, Math.min(100, statusOrOptions.pageSize))
      : isOptionsObj && statusOrOptions.take
        ? Math.max(1, Math.min(100, statusOrOptions.take))
        : 25;

    const skip = isOptionsObj && statusOrOptions.skip !== undefined
      ? Math.max(0, statusOrOptions.skip)
      : (page - 1) * pageSize;

    const shouldTakeAll = isOptionsObj && statusOrOptions.all === true;
    const take = shouldTakeAll ? 1000 : pageSize;

    // 2. Manager Boundary Filtering: fetch manager relations in a single query
    const managerUser = await prisma.user.findUnique({
      where: { id: manager.id },
      select: {
        teamId: true,
        role: true,
        ledTeams: { select: { id: true, name: true } },
      },
    });

    const ledTeams = managerUser?.ledTeams || [];
    const relevantTeamIds = [
      ...new Set([
        ...ledTeams.map((t) => t.id),
        ...(managerUser?.teamId ? [managerUser.teamId] : []),
      ]),
    ];

    let managerLeadsFilter: Prisma.LeadWhereInput;

    if (manager.role === "ADMIN" || managerUser?.role === "ADMIN") {
      // Administrators have full management oversight across all assigned leads
      managerLeadsFilter = { allotToId: { not: null } };
    } else {
      // Determine subordinate users reporting to the manager or belonging to led teams
      const subordinates = await prisma.user.findMany({
        where: {
          OR: [
            { managerId: manager.id },
            ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const subordinateIds = subordinates.map((u) => u.id);
      const allowedUserIds = Array.from(new Set([manager.id, ...subordinateIds]));

      // Construct the manager boundary filter matching Manager Dashboard
      // Central pool unassigned leads (allotToId: null, teamId: null) still never appear
      managerLeadsFilter =
        relevantTeamIds.length > 0
          ? {
              OR: [
                { allotToId: { in: allowedUserIds } },
                { teamId: { in: relevantTeamIds } },
              ],
            }
          : {
              allotToId: { in: allowedUserIds },
            };
    }

    // Build status filter condition supporting aliases like UNFOLLOWED/UNREAD, FOLLOWUPS, TRIALS
    let statusFilterCondition: Prisma.LeadWhereInput = {};
    if (normalizedStatus && normalizedStatus !== "ALL") {
      if (normalizedStatus === "UNREAD" || normalizedStatus === "UNFOLLOWED") {
        statusFilterCondition = { status: { in: ["UNREAD", "UNFOLLOWED"] } };
      } else if (normalizedStatus === "FOLLOW_UP" || normalizedStatus === "FOLLOWUPS") {
        statusFilterCondition = { status: { in: ["FOLLOW_UP", "FOLLOWUPS"] } };
      } else if (normalizedStatus === "TRIAL" || normalizedStatus === "TRIALS") {
        statusFilterCondition = { status: { in: ["TRIAL", "TRIALS"] } };
      } else if (normalizedStatus === "CLIENT" || normalizedStatus === "CLIENTS") {
        statusFilterCondition = { status: { in: ["CLIENT", "CLIENTS"] } };
      } else if (normalizedStatus === "DISPOSED" || normalizedStatus === "DISPOSE") {
        statusFilterCondition = { status: { in: ["DISPOSED", "DISPOSE"] } };
      } else {
        statusFilterCondition = { status: normalizedStatus };
      }
    }

    const andConditions: Prisma.LeadWhereInput[] = [
      managerLeadsFilter,
    ];

    // Modal / Multi-select stages condition
    let stagesCondition: Prisma.LeadWhereInput | null = null;
    if (isOptionsObj && statusOrOptions.statusIn && statusOrOptions.statusIn.length > 0) {
      const expandedStatuses: string[] = [];
      for (const st of statusOrOptions.statusIn) {
        const norm = normalizeStatusFilter(st) || st.toUpperCase();
        if (norm === "UNREAD" || norm === "UNFOLLOWED") {
          expandedStatuses.push("UNREAD", "UNFOLLOWED");
        } else if (norm === "FOLLOW_UP" || norm === "FOLLOWUPS") {
          expandedStatuses.push("FOLLOW_UP", "FOLLOWUPS");
        } else if (norm === "TRIAL" || norm === "TRIALS") {
          expandedStatuses.push("TRIAL", "TRIALS");
        } else if (norm === "CLIENT" || norm === "CLIENTS") {
          expandedStatuses.push("CLIENT", "CLIENTS");
        } else if (norm === "DISPOSED" || norm === "DISPOSE") {
          expandedStatuses.push("DISPOSED", "DISPOSE");
        } else {
          expandedStatuses.push(norm);
        }
      }
      stagesCondition = { status: { in: Array.from(new Set(expandedStatuses)) } };
    }

    // Modal / Multi-select responses condition (expanded with all spelling/casing variants)
    let responsesCondition: Prisma.LeadWhereInput | null = null;
    if (isOptionsObj && statusOrOptions.leadResponseIn && statusOrOptions.leadResponseIn.length > 0) {
      const allVariants = statusOrOptions.leadResponseIn.flatMap((resp) =>
        getResponseFilterVariants(resp)
      );
      responsesCondition = { leadResponse: { in: Array.from(new Set(allVariants)) } };
    }

    if (stagesCondition && responsesCondition) {
      andConditions.push({
        OR: [stagesCondition, responsesCondition],
      });
    } else if (stagesCondition) {
      andConditions.push(stagesCondition);
    } else if (responsesCondition) {
      andConditions.push(responsesCondition);
    } else if (Object.keys(statusFilterCondition).length > 0) {
      andConditions.push(statusFilterCondition);
    }

    if (searchParam) {
      const { idNeedle } = normalizeLeadIdSearch(searchParam);
      const isExplicitIdSearch = /^(?:#|id\s*:)/i.test(searchParam);
      const orConditions: Prisma.LeadWhereInput[] = [];
      if (idNeedle) {
        orConditions.push(
          { id: { equals: idNeedle } },
          { id: { endsWith: idNeedle, mode: "insensitive" } },
          { id: { contains: idNeedle, mode: "insensitive" } }
        );
      }
      if (!isExplicitIdSearch) {
        orConditions.push(
          { name: { contains: searchParam, mode: "insensitive" } },
          { email: { contains: searchParam, mode: "insensitive" } },
          { city: { contains: searchParam, mode: "insensitive" } },
          { state: { contains: searchParam, mode: "insensitive" } }
        );
        if (isPhoneLikeQuery(searchParam)) {
          orConditions.push({ mobile: { contains: searchParam } });
        }
      }
      andConditions.push({
        OR: orConditions,
      });
    }

    if (isOptionsObj) {
      const dateType = statusOrOptions.lastUpdateDateType?.trim();

      if (dateType === "pending callback") {
        andConditions.push({
          status: { in: ["FOLLOW_UP", "FOLLOWUPS"] },
          callbackDate: { lt: new Date(), not: null },
        });
      } else if (dateType === "upcomming callback") {
        andConditions.push({
          status: { in: ["FOLLOW_UP", "FOLLOWUPS"] },
          callbackDate: { gte: new Date() },
        });
      } else if (dateType === "pending followup") {
        andConditions.push({
          status: { in: ["FOLLOW_UP", "FOLLOWUPS"] },
          callbackDate: null,
        });
      }

      // Date condition handling (supporting startDate/endDate range as well as single lastUpdateDate)
      const dateCondition: Prisma.DateTimeFilter = {};
      if (statusOrOptions.startDate?.trim()) {
        const s = new Date(statusOrOptions.startDate.trim());
        if (!isNaN(s.getTime())) {
          s.setHours(0, 0, 0, 0);
          dateCondition.gte = s;
        }
      }
      if (statusOrOptions.endDate?.trim()) {
        const e = new Date(statusOrOptions.endDate.trim());
        if (!isNaN(e.getTime())) {
          e.setHours(23, 59, 59, 999);
          dateCondition.lte = e;
        }
      }
      if (!dateCondition.gte && !dateCondition.lte && statusOrOptions.lastUpdateDate?.trim()) {
        const d = new Date(statusOrOptions.lastUpdateDate.trim());
        if (!isNaN(d.getTime())) {
          const s = new Date(d);
          s.setHours(0, 0, 0, 0);
          const e = new Date(d);
          e.setHours(23, 59, 59, 999);
          dateCondition.gte = s;
          dateCondition.lte = e;
        }
      }

      if (dateCondition.gte || dateCondition.lte) {
        if (dateType === "Call Back date") {
          andConditions.push({ callbackDate: dateCondition });
        } else if (dateType === "Trial added date") {
          andConditions.push({ trials: { some: { createdAt: dateCondition } } });
        } else if (dateType === "client conversion date") {
          andConditions.push({
            payments: { some: { createdAt: dateCondition, status: "APPROVED" } },
          });
        } else if (dateType === "updated followup" || dateType === "followup added date") {
          andConditions.push({ updatedAt: dateCondition });
        } else if (dateType === "Lead uploaded date" || dateType === "lead alloted date") {
          andConditions.push({ createdAt: dateCondition });
        } else {
          andConditions.push({ createdAt: dateCondition });
        }
      }

      if (statusOrOptions.leadSource?.trim()) {
        andConditions.push({
          leadSource: { equals: statusOrOptions.leadSource.trim(), mode: "insensitive" },
        });
      }

      if (
        statusOrOptions.leadResponse?.trim() &&
        (!statusOrOptions.leadResponseIn || statusOrOptions.leadResponseIn.length === 0)
      ) {
        const variants = getResponseFilterVariants(statusOrOptions.leadResponse.trim());
        if (variants.length === 1) {
          andConditions.push({ leadResponse: variants[0] });
        } else {
          andConditions.push({ leadResponse: { in: variants } });
        }
      }

      if (statusOrOptions.trialStatus?.trim()) {
        andConditions.push({
          trials: { some: { status: statusOrOptions.trialStatus.trim() } },
        });
      }

      if (statusOrOptions.serviceStatus?.trim()) {
        andConditions.push({
          invoices: { some: { status: statusOrOptions.serviceStatus.trim() } },
        });
      }

      const svcId = statusOrOptions.serviceId || statusOrOptions.productId;
      if (svcId?.trim()) {
        andConditions.push({
          invoices: { some: { productId: svcId.trim() } },
        });
      }

      if (statusOrOptions.createdById?.trim()) {
        const cb = statusOrOptions.createdById.trim();
        if (cb === "ADMIN" || cb === "ADMIN_ROLE") {
          andConditions.push({ createdBy: { role: "ADMIN" } });
        } else {
          andConditions.push({ createdById: cb });
        }
      }

      if (statusOrOptions.leadOwnerId?.trim()) {
        const owner = statusOrOptions.leadOwnerId.trim();
        if (owner === "DEACTIVATED") {
          andConditions.push({ allotTo: { isActive: false } });
        } else if (owner === "ME") {
          andConditions.push({ allotToId: manager.id });
        } else {
          andConditions.push({ allotToId: owner });
        }
      }

      if (statusOrOptions.teamId?.trim()) {
        andConditions.push({ teamId: statusOrOptions.teamId.trim() });
      }

      if (statusOrOptions.leadAssignment?.trim()) {
        const assign = statusOrOptions.leadAssignment.trim();
        if (assign === "Fetched Leads") {
          andConditions.push({ createdById: manager.id });
        } else if (assign === "Alloted Leads" || assign === "Transferred Leads") {
          andConditions.push({ createdById: { not: manager.id } });
        }
      }

      const paidMin = typeof statusOrOptions.paidMin === "number" ? statusOrOptions.paidMin : undefined;
      const paidMax = typeof statusOrOptions.paidMax === "number" ? statusOrOptions.paidMax : undefined;
      if (paidMin !== undefined || paidMax !== undefined) {
        andConditions.push({
          payments: {
            some: {
              status: "APPROVED",
              amount: {
                ...(paidMin !== undefined ? { gte: paidMin } : {}),
                ...(paidMax !== undefined ? { lte: paidMax } : {}),
              },
            },
          },
        });
      } else if (statusOrOptions.paidRange?.trim()) {
        const parts = statusOrOptions.paidRange
          .split("-")
          .map((p) => parseFloat(p.trim()))
          .filter((n) => !isNaN(n));
        if (parts.length === 2) {
          andConditions.push({
            payments: {
              some: {
                status: "APPROVED",
                amount: { gte: parts[0], lte: parts[1] },
              },
            },
          });
        } else if (parts.length === 1) {
          andConditions.push({
            payments: {
              some: {
                status: "APPROVED",
                amount: { gte: parts[0] },
              },
            },
          });
        }
      }

      if (statusOrOptions.mobile?.trim()) {
        andConditions.push({
          mobile: { contains: statusOrOptions.mobile.trim() },
        });
      }
    }

    // Combine boundary filter with status, multi-select, and right-side filters
    const where: Prisma.LeadWhereInput = {
      AND: andConditions,
    };

    const skipStatusCounts = Boolean(isOptionsObj && statusOrOptions.skipStatusCounts);

    // 3. Parallel Query Execution: count, paginated leads (explicit select), and status tab metrics
    const [totalCount, rawLeads, statusStats] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        select: {
          id: true,
          name: true,
          mobile: true,
          email: true,
          state: true,
          city: true,
          district: true,
          alternateMobile: true,
          dob: true,
          aadhar: true,
          fatherName: true,
          pan: true,
          occupation: true,
          segment: true,
          investment: true,
          profile: true,
          leadResponse: true,
          leadSource: true,
          description: true,
          experience: true,
          status: true,
          callbackDate: true,
          allotToId: true,
          teamId: true,
          createdById: true,
          createdAt: true,
          updatedAt: true,
          allotTo: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              team: {
                select: {
                  id: true,
                  name: true,
                },
              },
              ledTeams: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
          },
          team: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take,
      }),
      // Fast status counts across the manager boundary for UI tabs in one round-trip
      skipStatusCounts
        ? Promise.resolve(null)
        : prisma.lead.groupBy({
            by: ["status"],
            where: managerLeadsFilter,
            _count: { _all: true },
          }),
    ]);

    // Aggregate tab counts from groupBy results
    let statusCounts: ManagerStatusCounts | undefined;
    if (statusStats) {
      statusCounts = {
        ALL: 0,
        UNREAD: 0,
        READ: 0,
        FOLLOW_UP: 0,
        TRIAL: 0,
        CLIENT: 0,
        DISPOSED: 0,
      };

      for (const item of statusStats) {
        const s = (item.status || "").toUpperCase();
        const count = item._count._all;
        statusCounts.ALL += count;
        if (s === "UNREAD" || s === "UNFOLLOWED") statusCounts.UNREAD += count;
        else if (s === "READ") statusCounts.READ += count;
        else if (s === "FOLLOW_UP" || s === "FOLLOWUPS") statusCounts.FOLLOW_UP += count;
        else if (s === "TRIAL" || s === "TRIALS") statusCounts.TRIAL += count;
        else if (s === "CLIENT" || s === "CLIENTS") statusCounts.CLIENT += count;
        else if (s === "DISPOSED") statusCounts.DISPOSED += count;
      }
    }

    const rankedLeads = searchParam ? rankLeadSearchResults(rawLeads, searchParam) : rawLeads;
    const leads: ManagerLeadItem[] = rankedLeads.map((l) => {
      const resolvedTeam =
        l.team ||
        l.allotTo?.team ||
        (l.allotTo?.ledTeams && l.allotTo.ledTeams.length > 0 ? l.allotTo.ledTeams[0] : null) ||
        (ledTeams.length > 0 ? ledTeams[0] : null);

      return {
        id: l.id,
        name: l.name,
        mobile: shouldHideMobile ? maskMobileNumber(l.mobile) : l.mobile,
        email: l.email,
        state: l.state,
        city: l.city,
        district: l.district,
        alternateMobile: shouldHideMobile
          ? maskMobileNumber(l.alternateMobile)
          : l.alternateMobile,
        dob: l.dob ? l.dob.toISOString() : null,
        aadhar: l.aadhar,
        fatherName: l.fatherName,
        pan: l.pan,
        gstin: null,
        occupation: l.occupation,
        segment: l.segment,
        investment: l.investment,
        profile: l.profile,
        leadResponse: l.leadResponse,
        leadSource: l.leadSource,
        description: l.description,
        experience: l.experience,
        status: l.status,
        callbackDate: l.callbackDate ? l.callbackDate.toISOString() : null,
        allotToId: l.allotToId,
        teamId: resolvedTeam?.id || l.teamId,
        createdById: l.createdById,
        createdAt: l.createdAt.toISOString(),
        updatedAt: l.updatedAt.toISOString(),
        assignedTo: l.allotTo,
        allotTo: l.allotTo,
        team: resolvedTeam ? { id: resolvedTeam.id, name: resolvedTeam.name } : null,
      };
    });

    return {
      success: true,
      leads,
      totalCount,
      totalPages: take ? Math.ceil(totalCount / take) : 1,
      currentPage: page,
      statusCounts,
    };
  } catch (err) {
    return handleActionError(err, "Failed to load manager leads.");
  }
}

/**
 * Retrieves the disposition & stage breakdown counts for leads within the manager's team boundary.
 * Strictly scoped to managerLeadsFilter: leads assigned to the manager or their subordinate team members.
 */
export async function getManagerLeadCountsSummaryAction(
  filters: EmployeeLeadCountFiltersInput = {}
): Promise<LeadCountSummaryResult> {
  try {
    const manager = await requireManagerSession({ redirect: false });

    // 1. Determine Manager boundary
    const managerUser = await prisma.user.findUnique({
      where: { id: manager.id },
      select: {
        id: true,
        name: true,
        teamId: true,
        role: true,
        team: { select: { id: true, name: true } },
        ledTeams: { select: { id: true, name: true } },
      },
    });

    const ledTeams = managerUser?.ledTeams || [];
    const relevantTeamIds = [
      ...new Set([
        ...ledTeams.map((t) => t.id),
        ...(managerUser?.teamId ? [managerUser.teamId] : []),
      ]),
    ];

    let managerLeadsFilter: Prisma.LeadWhereInput;
    let allowedUsers: { id: string; name: string; role: string; isActive: boolean }[] = [];
    let allowedTeams: { id: string; name: string }[] = ledTeams;

    if (manager.role === "ADMIN" || managerUser?.role === "ADMIN") {
      managerLeadsFilter = { allotToId: { not: null } };
      const [allDbUsers, allDbTeams] = await Promise.all([
        prisma.user.findMany({
          select: { id: true, name: true, role: true, isActive: true },
          orderBy: [{ role: "asc" }, { name: "asc" }],
        }),
        prisma.team.findMany({
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        }),
      ]);
      allowedUsers = allDbUsers;
      allowedTeams = allDbTeams;
    } else {
      const subordinates = await prisma.user.findMany({
        where: {
          OR: [
            { managerId: manager.id },
            ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
          ],
        },
        select: { id: true, name: true, role: true, isActive: true },
        orderBy: { name: "asc" },
      });
      const subordinateIds = subordinates.map((u) => u.id);
      const allowedUserIds = Array.from(new Set([manager.id, ...subordinateIds]));

      managerLeadsFilter = {
        allotToId: { in: allowedUserIds },
      };

      allowedUsers = [
        {
          id: manager.id,
          name: `${manager.name || "Manager"} (Me)`,
          role: manager.role,
          isActive: true,
        },
        ...subordinates.filter((s) => s.id !== manager.id),
      ];
    }

    // 2. Build where clause inside manager boundary
    const andConditions: Prisma.LeadWhereInput[] = [managerLeadsFilter];

    if (filters.leadSource && filters.leadSource.trim()) {
      andConditions.push({
        leadSource: {
          equals: filters.leadSource.trim(),
          mode: "insensitive",
        },
      });
    }

    if (filters.leadResponse && filters.leadResponse.trim()) {
      const variants = getResponseFilterVariants(filters.leadResponse.trim());
      if (variants.length === 1) {
        andConditions.push({ leadResponse: variants[0] });
      } else {
        andConditions.push({ leadResponse: { in: variants } });
      }
    }

    if (filters.mobile && filters.mobile.trim()) {
      andConditions.push({ mobile: { contains: filters.mobile.trim() } });
    }

    if (filters.createdById && filters.createdById.trim()) {
      const cb = filters.createdById.trim();
      if (cb === "ADMIN" || cb === "ADMIN_ROLE") {
        andConditions.push({ createdBy: { role: "ADMIN" } });
      } else {
        andConditions.push({ createdById: cb });
      }
    }

    if (filters.teamId && filters.teamId.trim()) {
      andConditions.push({ teamId: filters.teamId.trim() });
    }

    if (filters.leadAssignment && filters.leadAssignment.trim()) {
      const assign = filters.leadAssignment.trim();
      if (assign === "Fetched Leads") {
        andConditions.push({ createdById: manager.id });
      } else if (assign === "Alloted Leads" || assign === "Transferred Leads") {
        andConditions.push({ createdById: { not: manager.id } });
      }
    }

    if (filters.leadOwnerId && filters.leadOwnerId.trim()) {
      const owner = filters.leadOwnerId.trim();
      if (owner === "DEACTIVATED") {
        andConditions.push({ allotTo: { isActive: false } });
      } else if (owner === "ME") {
        andConditions.push({ allotToId: manager.id });
      } else {
        andConditions.push({ allotToId: owner });
      }
    }

    const dateType = filters.lastUpdateDateType?.trim();

    if (dateType === "pending callback") {
      andConditions.push({
        status: { in: ["FOLLOW_UP", "FOLLOWUPS"] },
        callbackDate: { lt: new Date(), not: null },
      });
    } else if (dateType === "upcomming callback") {
      andConditions.push({
        status: { in: ["FOLLOW_UP", "FOLLOWUPS"] },
        callbackDate: { gte: new Date() },
      });
    } else if (dateType === "pending followup") {
      andConditions.push({
        status: { in: ["FOLLOW_UP", "FOLLOWUPS"] },
        callbackDate: null,
      });
    }

    // Date Range / Single date filter
    const dateCondition: Prisma.DateTimeFilter = {};
    if (filters.startDate?.trim()) {
      const s = new Date(filters.startDate.trim());
      if (!isNaN(s.getTime())) {
        s.setHours(0, 0, 0, 0);
        dateCondition.gte = s;
      }
    }
    if (filters.endDate?.trim()) {
      const e = new Date(filters.endDate.trim());
      if (!isNaN(e.getTime())) {
        e.setHours(23, 59, 59, 999);
        dateCondition.lte = e;
      }
    }
    if (!dateCondition.gte && !dateCondition.lte && filters.lastUpdateDate?.trim()) {
      const d = new Date(filters.lastUpdateDate.trim());
      if (!isNaN(d.getTime())) {
        const s = new Date(d);
        s.setHours(0, 0, 0, 0);
        const e = new Date(d);
        e.setHours(23, 59, 59, 999);
        dateCondition.gte = s;
        dateCondition.lte = e;
      }
    }

    if (dateCondition.gte || dateCondition.lte) {
      if (dateType === "Call Back date") {
        andConditions.push({ callbackDate: dateCondition });
      } else if (dateType === "Trial added date") {
        andConditions.push({ trials: { some: { createdAt: dateCondition } } });
      } else if (dateType === "client conversion date") {
        andConditions.push({
          payments: { some: { createdAt: dateCondition, status: "APPROVED" } },
        });
      } else if (dateType === "updated followup" || dateType === "followup added date") {
        andConditions.push({ updatedAt: dateCondition });
      } else if (dateType === "Lead uploaded date" || dateType === "lead alloted date") {
        andConditions.push({ createdAt: dateCondition });
      } else {
        andConditions.push({ createdAt: dateCondition });
      }
    }

    if (filters.trialStatus && filters.trialStatus.trim()) {
      andConditions.push({ trials: { some: { status: filters.trialStatus.trim() } } });
    }

    if (filters.serviceStatus && filters.serviceStatus.trim()) {
      andConditions.push({ invoices: { some: { status: filters.serviceStatus.trim() } } });
    }

    const svcId = filters.serviceId || (filters as Record<string, unknown>).productId as string | undefined;
    if (svcId && svcId.trim()) {
      andConditions.push({ invoices: { some: { productId: svcId.trim() } } });
    }

    const rawPaidMin = (filters as Record<string, unknown>).paidMin;
    const rawPaidMax = (filters as Record<string, unknown>).paidMax;
    const paidMin = typeof rawPaidMin === "number" ? rawPaidMin : undefined;
    const paidMax = typeof rawPaidMax === "number" ? rawPaidMax : undefined;
    if (paidMin !== undefined || paidMax !== undefined) {
      andConditions.push({
        payments: {
          some: {
            status: "APPROVED",
            amount: {
              ...(paidMin !== undefined ? { gte: paidMin } : {}),
              ...(paidMax !== undefined ? { lte: paidMax } : {}),
            },
          },
        },
      });
    } else if (filters.paidRange && filters.paidRange.trim()) {
      const parts = filters.paidRange
        .split("-")
        .map((p) => parseFloat(p.trim()))
        .filter((n) => !isNaN(n));
      if (parts.length === 2) {
        andConditions.push({
          payments: {
            some: {
              status: "APPROVED",
              amount: { gte: parts[0], lte: parts[1] },
            },
          },
        });
      } else if (parts.length === 1) {
        andConditions.push({
          payments: {
            some: {
              status: "APPROVED",
              amount: { gte: parts[0] },
            },
          },
        });
      }
    }

    const where: Prisma.LeadWhereInput = {
      AND: andConditions,
    };

    // 3. Parallel Query Execution
    const [
      totalCount,
      responseGroups,
      statusGroups,
      activeResponses,
      activeSources,
      activeProducts,
      sourceGroups,
      allUsers,
    ] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.groupBy({
        by: ["leadResponse"],
        where,
        _count: { _all: true },
      }),
      prisma.lead.groupBy({
        by: ["status"],
        where,
        _count: { _all: true },
      }),
      getActiveLeadResponseNames(),
      getActiveLeadSourceNames(),
      prisma.product.findMany({
        where: { isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.lead.groupBy({
        by: ["leadSource"],
        where: managerLeadsFilter,
        _count: { _all: true },
      }),
      prisma.user.findMany({
        where: { role: { in: ["ADMIN", "MANAGER", "EMPLOYEE"] } },
        select: { id: true, name: true, role: true, isActive: true },
        orderBy: [{ role: "asc" }, { name: "asc" }],
      }),
    ]);

    // Build status counts map
    const statusCountsMap: Record<string, number> = {};
    for (const sg of statusGroups) {
      const s = (sg.status || "").toUpperCase();
      statusCountsMap[s] = (statusCountsMap[s] || 0) + sg._count._all;
    }

    // Build response counts map aggregated by canonical name
    const canonicalResponseCounts: Record<string, number> = {};
    for (const rg of responseGroups) {
      if (rg.leadResponse) {
        const canonical = normalizeCanonicalResponse(rg.leadResponse);
        canonicalResponseCounts[canonical] =
          (canonicalResponseCounts[canonical] || 0) + rg._count._all;
      }
    }

    const unreadCount =
      (statusCountsMap["UNREAD"] || 0) + (statusCountsMap["UNFOLLOWED"] || 0);
    const followupCount =
      (statusCountsMap["FOLLOW_UP"] || 0) + (statusCountsMap["FOLLOWUPS"] || 0);
    const trialCount =
      (statusCountsMap["TRIAL"] || 0) + (statusCountsMap["TRIALS"] || 0);
    const clientCount =
      (statusCountsMap["CLIENT"] || 0) + (statusCountsMap["CLIENTS"] || 0);
    const disposedCount =
      (statusCountsMap["DISPOSED"] || 0) + (statusCountsMap["DISPOSE"] || 0);
    const readCount = statusCountsMap["READ"] || 0;

    const allKnownResponses = Array.from(
      new Set([
        ...activeResponses.map(normalizeCanonicalResponse),
        ...Object.keys(canonicalResponseCounts),
      ])
    );

    const breakdown: DispositionBreakdownItem[] = [];

    // Stage: Unread Leads
    breakdown.push({
      key: "stage:UNREAD",
      label: "Unread Leads",
      type: "stage",
      value: "UNREAD",
      count: unreadCount,
      percentage: totalCount > 0 ? Number(((unreadCount / totalCount) * 100).toFixed(1)) : 0,
    });

    // Call response items
    for (const resp of allKnownResponses) {
      const count = canonicalResponseCounts[resp] || 0;
      breakdown.push({
        key: `response:${resp}`,
        label: resp,
        type: "response",
        value: resp,
        count,
        percentage: totalCount > 0 ? Number(((count / totalCount) * 100).toFixed(1)) : 0,
      });
    }

    // Additional stages
    breakdown.push({
      key: "stage:FOLLOW_UP",
      label: "Followups",
      type: "stage",
      value: "FOLLOW_UP",
      count: followupCount,
      percentage: totalCount > 0 ? Number(((followupCount / totalCount) * 100).toFixed(1)) : 0,
    });

    breakdown.push({
      key: "stage:TRIAL",
      label: "Trials",
      type: "stage",
      value: "TRIAL",
      count: trialCount,
      percentage: totalCount > 0 ? Number(((trialCount / totalCount) * 100).toFixed(1)) : 0,
    });

    breakdown.push({
      key: "stage:CLIENT",
      label: "Clients",
      type: "stage",
      value: "CLIENT",
      count: clientCount,
      percentage: totalCount > 0 ? Number(((clientCount / totalCount) * 100).toFixed(1)) : 0,
    });

    if (disposedCount > 0) {
      breakdown.push({
        key: "stage:DISPOSED",
        label: "Disposed",
        type: "stage",
        value: "DISPOSED",
        count: disposedCount,
        percentage: totalCount > 0 ? Number(((disposedCount / totalCount) * 100).toFixed(1)) : 0,
      });
    }

    if (readCount > 0) {
      breakdown.push({
        key: "stage:READ",
        label: "Read Leads",
        type: "stage",
        value: "READ",
        count: readCount,
        percentage: totalCount > 0 ? Number(((readCount / totalCount) * 100).toFixed(1)) : 0,
      });
    }

    const deduplicatedResponses = Array.from(
      new Set(activeResponses.map(normalizeCanonicalResponse))
    );

    // Merge active master LeadSource with distinct leadSource values in managerLeadsFilter
    const leadDbSources = sourceGroups.map((g) => g.leadSource).filter(Boolean) as string[];
    const sourceMap = new Map<string, string>();
    for (const s of [...activeSources, ...leadDbSources]) {
      const trimmed = s.trim();
      if (!trimmed) continue;
      const key = trimmed.toLowerCase();
      if (!sourceMap.has(key)) {
        sourceMap.set(key, trimmed);
      }
    }
    const deduplicatedSources = Array.from(sourceMap.values()).sort((a, b) =>
      a.localeCompare(b, undefined, { sensitivity: "base" })
    );

    return {
      success: true,
      totalCount,
      breakdown,
      sources: deduplicatedSources,
      responses: deduplicatedResponses,
      products: activeProducts,
      creators: allUsers.map((u) => ({
        id: u.id,
        name: u.name,
        role: u.role,
      })),
      users: allowedUsers,
      teams: allowedTeams,
      employeeName: managerUser?.name || manager.name || "Manager",
      employeeTeamName: managerUser?.team?.name || "Operations Team",
    };
  } catch (err) {
    console.error("[GET_MANAGER_LEAD_COUNTS_SUMMARY_ERROR]", err);
    return {
      success: false,
      totalCount: 0,
      breakdown: [],
      sources: [],
      responses: [],
      products: [],
      error: "Failed to compute manager lead counts summary.",
    };
  }
}

/**
 * Retrieves eligible personnel for the manager to allot leads to:
 * 1. The manager themselves.
 * 2. Subordinate users reporting to the manager.
 * 3. Members of teams led by the manager.
 */
export async function getManagerLeadAllotmentUsersAction(): Promise<{
  success: boolean;
  users?: AllotmentUserOption[];
  error?: string;
}> {
  try {
    const manager = await requireManagerSession({ redirect: false });

    // 1. Get teams led by this manager
    const ledTeams = await prisma.team.findMany({
      where: { leaderId: manager.id },
      select: { id: true, name: true },
    });
    const ledTeamIds = ledTeams.map((t) => t.id);

    // 2. Query the manager themselves and active subordinates
    const rawUsers = await prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
        OR: [
          { id: manager.id },
          { managerId: manager.id },
          ...(ledTeamIds.length > 0 ? [{ teamId: { in: ledTeamIds } }] : []),
        ],
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        team: {
          select: { name: true },
        },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    });

    const users: AllotmentUserOption[] = rawUsers.map((u) => ({
      id: u.id,
      name: u.id === manager.id ? `${u.name} (Me)` : u.name,
      email: u.email,
      role: u.role,
      teamName: u.team?.name || ledTeams[0]?.name || null,
    }));

    return { success: true, users };
  } catch (err) {
    return handleActionError(err, "Failed to load personnel list for manager allotment.");
  }
}

/**
 * Validates whether a phone number already exists in the database for a manager session.
 */
export async function checkManagerPhoneDuplicateAction(
  rawPhone: string
): Promise<{ isDuplicate: boolean; message?: string }> {
  try {
    await requireManagerSession({ redirect: false });

    const normalized = normalizePhoneNumber(rawPhone);
    if (!normalized || normalized.length < 10) {
      return { isDuplicate: false };
    }

    const existing = await prisma.lead.findFirst({
      where: { mobile: normalized },
      select: { id: true, name: true },
    });

    if (existing) {
      return {
        isDuplicate: true,
        message: "This number already exists.",
      };
    }

    return { isDuplicate: false };
  } catch (err) {
    return {
      isDuplicate: false,
      message: err instanceof Error ? err.message : "Unable to verify number",
    };
  }
}

/**
 * Creates a new lead scoped strictly to the manager's team and createdBy.
 * Allows allotting to the manager themselves or any subordinate/team member.
 */
export async function createManagerLeadAction(
  input: CreateLeadInput
): Promise<{ success: boolean; leadId?: string; error?: string }> {
  try {
    const manager = await requireManagerSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(manager);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    if (
      !permCtx.bypassAll &&
      (!permCtx.effective.leads.enabled || !permCtx.effective.leads.sections.addLead)
    ) {
      return { success: false, error: "Forbidden: Add Lead permission is disabled for your profile." };
    }

    const name = input.name?.trim();
    if (!name || name.length < 2) {
      return { success: false, error: "Please enter a valid Lead name (at least 2 characters)." };
    }

    const normalizedMobile = normalizePhoneNumber(input.mobile || "");
    if (!normalizedMobile || normalizedMobile.length < 10) {
      return { success: false, error: "Please enter a valid 10-digit mobile number." };
    }

    // Server-side duplicate check
    const existing = await prisma.lead.findFirst({
      where: { mobile: normalizedMobile },
      select: { id: true, name: true },
    });
    if (existing) {
      return { success: false, error: "This number already exists." };
    }

    // Optional email validation
    const email = input.email?.trim().toLowerCase() || null;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { success: false, error: "Please provide a valid email address or leave it blank." };
    }

    // Determine manager team
    const ledTeams = await prisma.team.findMany({
      where: { leaderId: manager.id },
      select: { id: true, name: true },
    });
    const ledTeamIds = ledTeams.map((t) => t.id);

    const managerUser = await prisma.user.findUnique({
      where: { id: manager.id },
      select: { teamId: true },
    });

    const defaultTeamId = ledTeamIds[0] || managerUser?.teamId || null;

    let allottedUserId: string | null = null;
    let allottedTeamId: string | null = defaultTeamId;

    if (input.allotToId && input.allotToId.trim()) {
      const targetUser = await prisma.user.findUnique({
        where: { id: input.allotToId },
        select: { id: true, teamId: true, isActive: true, managerId: true },
      });

      if (targetUser && targetUser.isActive) {
        const isSelf = targetUser.id === manager.id;
        const isSubordinate = targetUser.managerId === manager.id;
        const isInLedTeam = targetUser.teamId && ledTeamIds.includes(targetUser.teamId);

        if (isSelf || isSubordinate || isInLedTeam) {
          allottedUserId = targetUser.id;
          allottedTeamId = targetUser.teamId || defaultTeamId;
        } else {
          return {
            success: false,
            error: "You can only allot leads to yourself or members of your assigned team.",
          };
        }
      }
    }

    // Dynamic response & source validation
    const rawResponse = input.leadResponse?.trim() || null;
    if (rawResponse) {
      const activeResponses = await getActiveLeadResponseNames();
      if (!activeResponses.includes(rawResponse)) {
        return { success: false, error: "Please select an active Lead Response from the system." };
      }
    }

    const activeSources = await getActiveLeadSourceNames();
    const rawSource = input.leadSource?.trim() || null;
    if (rawSource && !activeSources.includes(rawSource)) {
      return { success: false, error: "Please select an active Lead Source from the system." };
    }

    // Parse dates
    let parsedDob: Date | null = null;
    if (input.dob && input.dob.trim()) {
      const d = new Date(input.dob);
      if (!isNaN(d.getTime())) parsedDob = d;
    }

    let parsedCallbackDate: Date | null = null;
    if (input.callbackDate && input.callbackDate.trim()) {
      const d = new Date(input.callbackDate);
      if (!isNaN(d.getTime())) parsedCallbackDate = d;
    }

    // Create the lead strictly scoped
    const requestedStatus = input.status?.trim() || "UNFOLLOWED";
    if (["CLIENT", "CLIENTS"].includes(requestedStatus.toUpperCase())) {
      return {
        success: false,
        error: "Client status cannot be assigned manually during lead creation.",
      };
    }

    const newLead = await prisma.lead.create({
      data: {
        name,
        mobile: normalizedMobile,
        email,
        district: input.district?.trim() || null,
        alternateMobile: input.alternateMobile ? normalizePhoneNumber(input.alternateMobile) : null,
        dob: parsedDob,
        aadhar: input.aadhar?.trim() || null,
        fatherName: input.fatherName?.trim() || null,
        state: input.state?.trim() || null,
        city: input.city?.trim() || null,
        pan: input.pan?.trim().toUpperCase() || null,
        gstin: input.gstin?.trim().toUpperCase() || null,
        occupation: input.occupation?.trim() || null,
        segment: input.segment?.trim() || null,
        investment: input.investment?.trim() || null,
        profile: input.profile?.trim() || null,
        leadResponse: rawResponse,
        leadSource: rawSource || "DIRECT",
        description: input.description?.trim() || null,
        experience: input.experience?.trim() || null,
        status: requestedStatus,
        callbackDate: parsedCallbackDate,
        allotToId: allottedUserId,
        teamId: allottedTeamId,
        createdById: manager.id,
      },
    });

    await logActivity({
      actorId: manager.id,
      action: "CREATE_LEAD",
      targetTeamId: allottedTeamId || undefined,
      details: `Manager ${manager.name} registered team lead "${name}" (${normalizedMobile})${allottedUserId ? ` allotted to user ${allottedUserId}` : " unassigned"
        }`,
    });

    revalidatePath("/manager/leads");
    revalidatePath("/manager/leads", "page");
    revalidatePath("/manager/leads/add");
    revalidatePath("/admin/leads");

    return {
      success: true,
      leadId: newLead.id,
    };
  } catch (err) {
    return handleActionError(err, "Failed to create manager team lead.");
  }
}

/**
 * Retrieves lead details verifying strict manager team isolation.
 */
export async function getManagerLeadDetailsAction(leadId: string): Promise<{
  success: boolean;
  lead?: ManagerLeadItem;
  error?: string;
}> {
  try {
    const manager = await requireManagerSession({ redirect: false });
    if (!leadId) {
      return { success: false, error: "Lead ID is required." };
    }

    const managerUser = await prisma.user.findUnique({
      where: { id: manager.id },
      select: { teamId: true, role: true },
    });

    let boundaryFilter: Prisma.LeadWhereInput;

    if (manager.role === "ADMIN" || managerUser?.role === "ADMIN") {
      boundaryFilter = { id: leadId };
    } else {
      const ledTeams = await prisma.team.findMany({
        where: {
          OR: [
            { leaderId: manager.id },
            ...(managerUser?.teamId ? [{ id: managerUser.teamId }] : []),
          ],
        },
        select: { id: true },
      });
      const relevantTeamIds = [
        ...new Set([
          ...ledTeams.map((t) => t.id),
          ...(managerUser?.teamId ? [managerUser.teamId] : []),
        ]),
      ];

      const subordinates = await prisma.user.findMany({
        where: {
          OR: [
            { managerId: manager.id },
            ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
          ],
        },
        select: { id: true },
      });
      const subordinateIds = subordinates.map((u) => u.id);

      boundaryFilter = {
        id: leadId,
        OR: [
          ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
          ...(subordinateIds.length > 0 ? [{ allotToId: { in: subordinateIds } }] : []),
          { allotToId: manager.id },
          { createdById: manager.id },
        ],
      };
    }

    const lead = await prisma.lead.findFirst({
      where: boundaryFilter,
      include: {
        allotTo: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            team: {
              select: { id: true, name: true },
            },
            ledTeams: {
              select: { id: true, name: true },
            },
          },
        },
        team: {
          select: { id: true, name: true },
        },
      },
    });

    if (!lead) {
      return { success: false, error: "Lead not found or unauthorized access." };
    }

    const resolvedTeam =
      lead.team ||
      lead.allotTo?.team ||
      (lead.allotTo?.ledTeams && lead.allotTo.ledTeams.length > 0 ? lead.allotTo.ledTeams[0] : null);

    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    const shouldHideMobile =
      !permCtx.bypassAll &&
      permCtx.effective.leads.sections.hideMobile;

    return {
      success: true,
      lead: {
        id: lead.id,
        name: lead.name,
        mobile: shouldHideMobile ? maskMobileNumber(lead.mobile) : lead.mobile,
        email: lead.email,
        state: lead.state,
        city: lead.city,
        district: lead.district,
        alternateMobile: shouldHideMobile
          ? maskMobileNumber(lead.alternateMobile)
          : lead.alternateMobile,
        dob: lead.dob ? lead.dob.toISOString() : null,
        aadhar: lead.aadhar,
        fatherName: lead.fatherName,
        pan: lead.pan,
        gstin: lead.gstin,
        occupation: lead.occupation,
        segment: lead.segment,
        investment: lead.investment,
        profile: lead.profile,
        leadResponse: lead.leadResponse,
        leadSource: lead.leadSource,
        description: lead.description,
        experience: lead.experience,
        status: lead.status,
        callbackDate: lead.callbackDate ? lead.callbackDate.toISOString() : null,
        allotToId: lead.allotToId,
        teamId: resolvedTeam?.id || lead.teamId,
        createdById: lead.createdById,
        createdAt: lead.createdAt.toISOString(),
        updatedAt: lead.updatedAt.toISOString(),
        assignedTo: lead.allotTo,
        allotTo: lead.allotTo,
        team: resolvedTeam ? { id: resolvedTeam.id, name: resolvedTeam.name } : null,
      },
    };
  } catch (err) {
    return handleActionError(err, "Failed to load lead details.");
  }
}

/**
 * Helper to build strict manager boundary filter for finding or updating a specific lead.
 */
async function getManagerLeadBoundary(
  managerId: string,
  isRoleAdmin: boolean
): Promise<Prisma.LeadWhereInput> {
  if (isRoleAdmin) return {};

  const managerUser = await prisma.user.findUnique({
    where: { id: managerId },
    select: {
      teamId: true,
      role: true,
      ledTeams: { select: { id: true } },
    },
  });

  if (managerUser?.role === "ADMIN") return { allotToId: { not: null } };

  const ledTeamIds = managerUser?.ledTeams.map((t) => t.id) || [];
  const relevantTeamIds = [
    ...new Set([
      ...ledTeamIds,
      ...(managerUser?.teamId ? [managerUser.teamId] : []),
    ]),
  ];

  const subordinates = await prisma.user.findMany({
    where: {
      OR: [
        { managerId },
        ...(relevantTeamIds.length > 0 ? [{ teamId: { in: relevantTeamIds } }] : []),
      ],
    },
    select: { id: true },
  });
  const subordinateIds = subordinates.map((u) => u.id);
  const allowedUserIds = Array.from(new Set([managerId, ...subordinateIds]));

  return {
    allotToId: { in: allowedUserIds },
  };
}

export interface UpdateManagerLeadCallInput {
  leadId: string;
  leadResponse?: string;
  callbackDate?: string | null;
  description?: string;
  status?: string;
}

/**
 * Updates call disposition, callback date, response, and remarks for a lead strictly within the manager's boundary.
 */
export async function updateManagerLeadCallAction(
  input: UpdateManagerLeadCallInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const manager = await requireManagerSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(manager);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    if (!permCtx.bypassAll && !permCtx.effective.leadUpdate.enabled) {
      return { success: false, error: "Forbidden: Lead update permission is disabled for your profile." };
    }
    const leadId = typeof input.leadId === "string" ? input.leadId.trim() : "";
    if (!leadId) {
      return { success: false, error: "Lead ID is required." };
    }

    const boundary = await getManagerLeadBoundary(manager.id, manager.role === "ADMIN");

    const existingLead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        AND: [boundary],
      },
      select: {
        id: true,
        name: true,
        mobile: true,
        status: true,
        leadResponse: true,
        description: true,
      },
    });

    if (!existingLead) {
      return { success: false, error: "Lead not found or unauthorized access." };
    }

    const updateData: Prisma.LeadUpdateInput = {};
    let chosenResponse: string | null = null;

    if (input.leadResponse !== undefined) {
      const resp = input.leadResponse?.trim() || null;
      if (resp) {
        // Disallow setting CLIENT / Client via call disposition
        if (["CLIENT", "CLIENTS"].includes(resp.toUpperCase())) {
          return { success: false, error: "Client status cannot be assigned manually via call disposition." };
        }
        const activeResponses = await getActiveLeadResponseNames();
        if (!activeResponses.includes(resp)) {
          return { success: false, error: "Invalid Lead Response selected." };
        }
      }
      chosenResponse = resp;
      updateData.leadResponse = resp;
    }

    if (input.callbackDate !== undefined) {
      if (input.callbackDate) {
        const d = new Date(input.callbackDate);
        updateData.callbackDate = !isNaN(d.getTime()) ? d : null;
      } else {
        updateData.callbackDate = null;
      }
    }

    if (input.description !== undefined) {
      updateData.description = input.description?.trim() || null;
    }

    // Automatic Response-to-Status Mapping:
    // - If input.status === "FOLLOW_UP" OR normalized response is "FOLLOW UP" / "FOLLOW_UP" / "FOLLOWUP":
    //   -> status = "FOLLOW_UP" (moves lead to Followups tab).
    // - Else if normalized response is "FT" OR "FREE TRIAL" OR "TRIAL":
    //   -> status = "TRIAL" (moves lead to Trials tab and decrements Unread count).
    // - Else if normalized response is "DISPOSED" OR "DISPOSE":
    //   -> status = "DISPOSED" (moves lead to Disposed tab).
    // - Else (for ANY other call response such as "Interested", "Not Interested", "Busy", "NPC", "Language Issue", "Callback", "Ringing", "Switch Off", etc.):
    //   -> status = "READ" (automatically marks lead as read, moves it to Read tab, and decrements Unread count).
    const normalizedResp = chosenResponse
      ? chosenResponse.toUpperCase()
      : input.leadResponse
        ? input.leadResponse.trim().toUpperCase()
        : "";

    const isExistingClient = ["CLIENT", "CLIENTS"].includes((existingLead.status || "").toUpperCase());

    // 1. Explicit status passed from Add Update / Status dropdown takes priority (with CLIENT guard)
    if (input.status !== undefined && input.status.trim()) {
      const nextStatus = input.status.trim();
      if (["CLIENT", "CLIENTS"].includes(nextStatus.toUpperCase())) {
        const hasConfirmed = await checkLeadHasConfirmedPayment(leadId);
        if (!hasConfirmed) {
          return {
            success: false,
            error: "Cannot convert lead to CLIENT without an approved payment or active invoice.",
          };
        }
      }
      updateData.status = nextStatus;
    }
    // 2. FT / TRIAL takes priority when no explicit status override
    else if (["FT", "FREE TRIAL", "TRIAL"].includes(normalizedResp)) {
      updateData.status = "TRIAL";
    }
    // 3. PAID / PAYMENT -> CLIENT (guarded by confirmed payment)
    else if (["PAID", "PAYMENT"].includes(normalizedResp)) {
      if (!isExistingClient) {
        const hasConfirmed = await checkLeadHasConfirmedPayment(leadId);
        if (!hasConfirmed) {
          return {
            success: false,
            error: "Cannot convert lead to CLIENT without an approved payment or active invoice.",
          };
        }
      }
      updateData.status = "CLIENT";
    }
    // 4. DISPOSED takes priority when no explicit status override
    else if (["DISPOSED", "DISPOSE"].includes(normalizedResp)) {
      updateData.status = "DISPOSED";
    }
    // 5. FOLLOW_UP if response is Follow Up / Callback
    else if (["FOLLOW UP", "FOLLOW_UP", "FOLLOWUP", "CALL BACK", "CALLBACK", "CALL_BACK", "CB"].includes(normalizedResp)) {
      updateData.status = "FOLLOW_UP";
    }
    // 6. Any other non-empty call response preserves existing CLIENT status or maps to READ
    else if (normalizedResp) {
      updateData.status = isExistingClient ? existingLead.status : "READ";
    }

    try {
      await prisma.lead.update({
        where: { id: leadId },
        data: updateData,
      });
    } catch (updateErr) {
      if (
        updateErr instanceof Prisma.PrismaClientKnownRequestError &&
        updateErr.code === "P2002"
      ) {
        return {
          success: false,
          error: "A lead with this mobile number already exists.",
        };
      }
      throw updateErr;
    }

    await logActivity({
      actorId: manager.id,
      action: "LEAD_CALL_UPDATED",
      details: `Manager ${manager.name} updated call disposition for team lead "${existingLead.name}" (${existingLead.mobile}) - Status: ${updateData.status || existingLead.status}`,
    });

    revalidatePath("/manager/leads");
    revalidatePath("/manager/leads", "page");
    revalidatePath("/manager");
    revalidatePath("/manager", "page");

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to update lead call disposition.");
  }
}

export interface DisposeManagerLeadInput {
  leadId: string;
  reason?: string;
}

/**
 * Marks a lead as DISPOSED with an optional remark, strictly scoped to the manager's team boundary.
 */
export async function disposeManagerLeadAction(
  input: DisposeManagerLeadInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const manager = await requireManagerSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(manager);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    if (
      !permCtx.bypassAll &&
      !permCtx.effective.leadUpdate.enabled
    ) {
      return { success: false, error: "Forbidden: Lead update permission is disabled for your profile." };
    }
    const { leadId, reason } = input;
    if (!leadId) {
      return { success: false, error: "Lead ID is required." };
    }

    const boundary = await getManagerLeadBoundary(manager.id, manager.role === "ADMIN");

    const existingLead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        AND: [boundary],
      },
      select: {
        id: true,
        name: true,
        mobile: true,
        status: true,
        description: true,
      },
    });

    if (!existingLead) {
      return { success: false, error: "Lead not found or unauthorized access." };
    }

    const updatedDesc = reason?.trim()
      ? existingLead.description
        ? `${existingLead.description}\n[Disposed: ${reason.trim()}]`
        : `[Disposed: ${reason.trim()}]`
      : existingLead.description;

    await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: "DISPOSED",
        description: updatedDesc,
      },
    });

    await logActivity({
      actorId: manager.id,
      action: "LEAD_DISPOSED",
      details: `Manager ${manager.name} marked team lead "${existingLead.name}" (${existingLead.mobile}) as DISPOSED${reason?.trim() ? `: ${reason.trim()}` : ""
        }`,
    });

    revalidatePath("/manager/leads");
    revalidatePath("/manager/leads", "page");

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to dispose lead.");
  }
}

export interface RestoreManagerLeadInput {
  leadId: string;
  targetStatus?: "UNREAD" | "READ" | "FOLLOW_UP";
  reason?: string;
}

/**
 * Restores a DISPOSED lead back to an active working state (default: READ or UNREAD).
 * Preserves the original lead source, team, and agent assignment.
 */
export async function restoreManagerLeadAction(
  input: RestoreManagerLeadInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const manager = await requireManagerSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(manager);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    if (!permCtx.bypassAll && !permCtx.effective.leadUpdate.enabled) {
      return { success: false, error: "Forbidden: Lead update permission is disabled for your profile." };
    }
    const leadId = typeof input.leadId === "string" ? input.leadId.trim() : "";
    const { targetStatus = "READ", reason } = input;

    if (!leadId) {
      return { success: false, error: "Lead ID is required." };
    }

    const boundary = await getManagerLeadBoundary(manager.id, manager.role === "ADMIN");

    const existingLead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        AND: [boundary],
      },
      select: {
        id: true,
        name: true,
        mobile: true,
        status: true,
        description: true,
        leadSource: true,
      },
    });

    if (!existingLead) {
      return { success: false, error: "Lead not found or unauthorized access." };
    }

    const validStatus = targetStatus === "UNREAD" ? "UNREAD" : "READ";

    const updatedDesc = reason?.trim()
      ? existingLead.description
        ? `${existingLead.description}\n[Restored to ${validStatus}: ${reason.trim()}]`
        : `[Restored to ${validStatus}: ${reason.trim()}]`
      : existingLead.description;

    await prisma.lead.update({
      where: { id: leadId },
      data: {
        status: validStatus,
        description: updatedDesc,
      },
    });

    await logActivity({
      actorId: manager.id,
      action: "LEAD_RESTORED",
      details: `Manager ${manager.name} restored team lead "${existingLead.name}" (${existingLead.mobile}) from DISPOSED to ${validStatus}`,
    });

    revalidatePath("/manager/leads");
    revalidatePath("/manager/leads", "page");

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to restore lead.");
  }
}

export interface UpdateManagerLeadDetailsInput {
  leadId: string;
  name?: string;
  mobile?: string | null;
  email?: string | null;
  alternateMobile?: string | null;
  dob?: string | null;
  aadhar?: string | null;
  fatherName?: string | null;
  state?: string | null;
  city?: string | null;
  district?: string | null;
  pan?: string | null;
  gstin?: string | null;
  occupation?: string | null;
  segment?: string | null;
  investment?: string | null;
  profile?: string | null;
  leadResponse?: string | null;
  leadSource?: string | null;
  description?: string | null;
  experience?: string | null;
  status?: string;
  callbackDate?: string | null;
}

/**
 * Updates lead profile, remarks, segments, or responses within manager scope.
 * STRICTLY PREVENTS allotToId or teamId re-assignment (allotment is exclusive to Admin).
 */
export async function updateManagerLeadDetailsAction(
  input: UpdateManagerLeadDetailsInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const manager = await requireManagerSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(manager);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    if (!permCtx.bypassAll && !permCtx.effective.leadUpdate.enabled) {
      return { success: false, error: "Forbidden: Lead update permission is disabled for your profile." };
    }
    const leadId = typeof input.leadId === "string" ? input.leadId.trim() : "";
    if (!leadId) {
      return { success: false, error: "Lead ID is required." };
    }

    const boundary = await getManagerLeadBoundary(manager.id, manager.role === "ADMIN");

    const existingLead = await prisma.lead.findFirst({
      where: {
        id: leadId,
        AND: [boundary],
      },
      select: {
        id: true,
        name: true,
        mobile: true,
        status: true,
        leadResponse: true,
        leadSource: true,
        profile: true,
        experience: true,
      },
    });

    if (!existingLead) {
      return { success: false, error: "Lead not found or unauthorized access." };
    }

    const updateData: Prisma.LeadUpdateInput = {};

    if (input.name !== undefined) {
      const name = input.name?.trim();
      if (!name || name.length < 2) {
        return { success: false, error: "Please provide a valid lead name (at least 2 characters)." };
      }
      updateData.name = name;
    }

    if (input.mobile !== undefined) {
      const normalizedMobile = normalizePhoneNumber(input.mobile || "");
      if (normalizedMobile !== existingLead.mobile) {
        const canEditMobile =
          permCtx.bypassAll ||
          Boolean(
            permCtx.effective.leadUpdate.enabled &&
              permCtx.effective.leadUpdate.editMobile &&
              !permCtx.effective.leads.sections.hideMobile
          );
        if (!canEditMobile) {
          return {
            success: false,
            error: "Forbidden: Primary mobile editing is disabled for your profile.",
          };
        }
        if (normalizedMobile.length < 10) {
          return {
            success: false,
            error: "Valid 10-digit mobile number is required.",
          };
        }
        const duplicateLead = await prisma.lead.findFirst({
          where: {
            mobile: normalizedMobile,
            id: { not: leadId },
          },
          select: { id: true },
        });
        if (duplicateLead) {
          return {
            success: false,
            error: "A lead with this mobile number already exists.",
          };
        }
        updateData.mobile = normalizedMobile;
      }
    }

    if (input.email !== undefined) {
      const email = input.email?.trim().toLowerCase() || null;
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { success: false, error: "Please provide a valid email address or leave it blank." };
      }
      updateData.email = email;
    }

    if (input.alternateMobile !== undefined) {
      updateData.alternateMobile = input.alternateMobile ? normalizePhoneNumber(input.alternateMobile) : null;
    }

    if (input.dob !== undefined) {
      if (input.dob) {
        const d = new Date(input.dob);
        updateData.dob = !isNaN(d.getTime()) ? d : null;
      } else {
        updateData.dob = null;
      }
    }

    if (input.aadhar !== undefined) updateData.aadhar = input.aadhar?.trim() || null;
    if (input.fatherName !== undefined) updateData.fatherName = input.fatherName?.trim() || null;
    if (input.state !== undefined) updateData.state = input.state?.trim() || null;
    if (input.city !== undefined) updateData.city = input.city?.trim() || null;
    if (input.district !== undefined) updateData.district = input.district?.trim() || null;

    if (input.pan !== undefined) updateData.pan = input.pan?.trim().toUpperCase() || null;
    if (input.gstin !== undefined) updateData.gstin = input.gstin?.trim().toUpperCase() || null;

    if (input.occupation !== undefined) updateData.occupation = input.occupation?.trim() || null;
    if (input.segment !== undefined) updateData.segment = input.segment?.trim() || null;
    if (input.investment !== undefined) updateData.investment = input.investment?.trim() || null;

    if (input.profile !== undefined) {
      const prof = input.profile?.trim() || null;
      if (prof && !(LEAD_PROFILE_OPTIONS as readonly string[]).includes(prof)) {
        return { success: false, error: "Invalid Profile option." };
      }
      updateData.profile = prof;
    }

    if (input.experience !== undefined) {
      const exp = input.experience?.trim() || null;
      if (exp && !(LEAD_EXPERIENCE_OPTIONS as readonly string[]).includes(exp)) {
        return { success: false, error: "Invalid Experience option." };
      }
      updateData.experience = exp;
    }

    if (input.leadResponse !== undefined) {
      const resp = input.leadResponse?.trim() || null;
      if (resp) {
        if (["CLIENT", "CLIENTS"].includes(resp.toUpperCase())) {
          const hasConfirmed = await checkLeadHasConfirmedPayment(leadId);
          if (!hasConfirmed) {
            return {
              success: false,
              error: "Cannot convert lead to CLIENT without an approved payment or active invoice.",
            };
          }
        }
        const activeResponses = await getActiveLeadResponseNames();
        if (!activeResponses.includes(resp)) {
          return { success: false, error: "Invalid Lead Response selected." };
        }
      }
      updateData.leadResponse = resp;
    }

    if (input.leadSource !== undefined) {
      const src = input.leadSource?.trim() || null;
      if (src) {
        const activeSources = await getActiveLeadSourceNames();
        if (!activeSources.includes(src)) {
          return { success: false, error: "Invalid Lead Source selected." };
        }
      }
      updateData.leadSource = src;
    }

    if (input.callbackDate !== undefined) {
      if (input.callbackDate) {
        const d = new Date(input.callbackDate);
        updateData.callbackDate = !isNaN(d.getTime()) ? d : null;
      } else {
        updateData.callbackDate = null;
      }
    }

    if (input.description !== undefined) {
      updateData.description = input.description?.trim() || null;
    }

    if (input.status !== undefined) {
      const nextStatus = input.status?.trim() || existingLead.status;
      if (["CLIENT", "CLIENTS"].includes(nextStatus.toUpperCase())) {
        const hasConfirmed = await checkLeadHasConfirmedPayment(leadId);
        if (!hasConfirmed) {
          return {
            success: false,
            error: "Cannot convert lead to CLIENT without an approved payment or active invoice.",
          };
        }
      }
      updateData.status = nextStatus;
    }

    // STRICT DEFENSE: Never touch allotToId or teamId
    // Only Admin has allotment / team re-assignment rights

    try {
      await prisma.lead.update({
        where: { id: leadId },
        data: updateData,
      });
    } catch (updateErr) {
      if (
        updateErr instanceof Prisma.PrismaClientKnownRequestError &&
        updateErr.code === "P2002"
      ) {
        return {
          success: false,
          error: "A lead with this mobile number already exists.",
        };
      }
      throw updateErr;
    }

    await logActivity({
      actorId: manager.id,
      action: "LEAD_DETAILS_UPDATED",
      details: `Manager ${manager.name} updated details for team lead "${existingLead.name}" (${existingLead.mobile})`,
    });

    revalidatePath("/manager/leads");
    revalidatePath("/manager/leads", "page");

    return { success: true };
  } catch (err) {
    return handleActionError(err, "Failed to update lead details.");
  }
}

/**
 * Returns active lead responses configured in the CRM for managers.
 * Filters out "CLIENT" so leads cannot be manually converted to CLIENT via call updates.
 */
export async function getActiveManagerLeadResponsesAction(): Promise<{
  success: boolean;
  leadResponses: string[];
}> {
  try {
    await requireManagerSession({ redirect: false });
    const responses = await getActiveLeadResponseNames();
    const filteredResponses = responses.filter(
      (r) => !["CLIENT", "CLIENTS"].includes(r.trim().toUpperCase())
    );
    return { success: true, leadResponses: filteredResponses };
  } catch {
    return { success: false, leadResponses: [] };
  }
}

export interface ManagerFetchSourceItem {
  source: string;
  availableLeadsCount: number;
  remainingLimit: number;
  totalLimit: number;
  formattedRemaining: string; // e.g. "140/200"
  poolAvailableCount: number;
  status: "LEADS_AVAILABLE" | "CAN_FETCH" | "NO_LEADS";
  batchSize: number;
  availableLimit: number;
}

/**
 * Loads permitted lead sources configured by Admin for this manager,
 * calculating unattended lead counts, remaining fetch quota, pool availability, and button statuses.
 */
export async function getManagerFetchSourcesAction(): Promise<{
  success: boolean;
  sources?: ManagerFetchSourceItem[];
  error?: string;
}> {
  try {
    const manager = await requireManagerSession({ redirect: false });

    const managerUser = await prisma.user.findUnique({
      where: { id: manager.id },
      select: {
        id: true,
        employeeProfileId: true,
        role: true,
        leadFetchSources: true,
        leadFetchPermissions: { select: { leadSource: true } },
      },
    });

    if (!managerUser) {
      return { success: true, sources: [] };
    }

    // 1. Query rules assigned directly to this manager or their profile
    const permittedRules = await prisma.fetchLimitRule.findMany({
      where: {
        OR: [
          { assignedUsers: { some: { id: manager.id } } },
          ...(managerUser.employeeProfileId
            ? [{ profiles: { some: { id: managerUser.employeeProfileId } } }]
            : []),
        ],
      },
      include: {
        assignedUsers: { select: { id: true } },
        profiles: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const allottedSources = Array.from(
      new Set(
        [
          ...(managerUser.leadFetchSources || []),
          ...(managerUser.leadFetchPermissions?.map((p) => p.leadSource) || []),
        ]
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );

    if (permittedRules.length === 0 && allottedSources.length === 0) {
      return { success: true, sources: [] };
    }

    // 2. Group rules by leadSource, prioritizing direct user assignment over profile assignment
    const sourceRuleMap = new Map<string, (typeof permittedRules)[0]>();
    for (const rule of permittedRules) {
      const existing = sourceRuleMap.get(rule.leadSource);
      if (!existing) {
        sourceRuleMap.set(rule.leadSource, rule);
      } else {
        const isDirect = rule.assignedUsers.some((u) => u.id === manager.id);
        const existingIsDirect = existing.assignedUsers.some((u) => u.id === manager.id);
        if (isDirect && !existingIsDirect) {
          sourceRuleMap.set(rule.leadSource, rule);
        }
      }
    }

    const distinctRules = Array.from(sourceRuleMap.values());
    const coveredSourcesLower = new Set(
      distinctRules.map((r) => r.leadSource.trim().toLowerCase())
    );
    const fallbackSources = allottedSources.filter(
      (s) => !coveredSourcesLower.has(s.toLowerCase())
    );

    const DEFAULT_FALLBACK_AVAILABLE_LIMIT = 25;
    const DEFAULT_FALLBACK_BATCH_SIZE = 10;
    const DEFAULT_FALLBACK_FETCH_COUNT = 100;

    // 3. For each permitted source, calculate availability, limits, and status
    const ruleSourceItems: ManagerFetchSourceItem[] = await Promise.all(
      distinctRules.map(async (rule) => {
        const source = rule.leadSource;
        const availableLimit = rule.availableLimit;
        const fetchLimit = rule.fetchLimit;
        const fetchCount = rule.fetchCount; // Total allowed fetch requests / clicks

        // Fetch usage for this manager & rule
        const usage = await prisma.employeeFetchUsage.findUnique({
          where: {
            userId_ruleId: { userId: manager.id, ruleId: rule.id },
          },
        });

        const usedFetches = usage?.successfulFetches || 0;
        const remainingFetches = Math.max(0, fetchCount - usedFetches);
        const formattedRemaining = `${remainingFetches}/${fetchCount}`;

        // Count active/unattended leads currently held by the manager for this source
        const availableLeadsCount = await prisma.lead.count({
          where: {
            allotToId: manager.id,
            leadSource: source,
            status: { in: ["UNREAD", "UNFOLLOWED"] },
          },
        });

        // Number of unassigned pool leads for that source
        const poolAvailableCount = await prisma.lead.count({
          where: {
            leadSource: source,
            allotToId: null,
            teamId: null,
          },
        });

        let status: "LEADS_AVAILABLE" | "CAN_FETCH" | "NO_LEADS";
        if (availableLeadsCount > availableLimit) {
          status = "LEADS_AVAILABLE";
        } else if (poolAvailableCount <= 0 || remainingFetches <= 0) {
          status = "NO_LEADS";
        } else {
          status = "CAN_FETCH";
        }

        return {
          source,
          availableLeadsCount,
          remainingLimit: remainingFetches,
          totalLimit: fetchCount,
          formattedRemaining,
          poolAvailableCount,
          status,
          batchSize: fetchLimit,
          availableLimit,
        };
      })
    );

    const fallbackSourceItems: ManagerFetchSourceItem[] = await Promise.all(
      fallbackSources.map(async (source) => {
        const availableLeadsCount = await prisma.lead.count({
          where: {
            allotToId: manager.id,
            leadSource: source,
            status: { in: ["UNREAD", "UNFOLLOWED"] },
          },
        });

        const poolAvailableCount = await prisma.lead.count({
          where: {
            leadSource: source,
            allotToId: null,
            teamId: null,
          },
        });

        let status: "LEADS_AVAILABLE" | "CAN_FETCH" | "NO_LEADS";
        if (availableLeadsCount > DEFAULT_FALLBACK_AVAILABLE_LIMIT) {
          status = "LEADS_AVAILABLE";
        } else if (poolAvailableCount <= 0) {
          status = "NO_LEADS";
        } else {
          status = "CAN_FETCH";
        }

        return {
          source,
          availableLeadsCount,
          remainingLimit: DEFAULT_FALLBACK_FETCH_COUNT,
          totalLimit: DEFAULT_FALLBACK_FETCH_COUNT,
          formattedRemaining: `${DEFAULT_FALLBACK_FETCH_COUNT}/${DEFAULT_FALLBACK_FETCH_COUNT}`,
          poolAvailableCount,
          status,
          batchSize: DEFAULT_FALLBACK_BATCH_SIZE,
          availableLimit: DEFAULT_FALLBACK_AVAILABLE_LIMIT,
        };
      })
    );

    return { success: true, sources: [...ruleSourceItems, ...fallbackSourceItems] };
  } catch (err) {
    return handleActionError(err, "Failed to load manager fetch sources.");
  }
}

/**
 * Claims up to rule.fetchLimit unassigned pool leads for a source and
 * allots them directly to the requesting manager with full audit logging.
 */
export async function managerFetchSourceLeadsAction(
  source: string
): Promise<{
  success: boolean;
  allocatedCount?: number;
  source?: string;
  error?: string;
}> {
  try {
    const manager = await requireManagerSession({ redirect: false });
    const impersonationErr = assertNotImpersonating(manager);
    if (impersonationErr) return { success: false, error: impersonationErr };
    const permCtx = await getUserPermissionContext(manager.id, manager.role);
    if (
      !permCtx.bypassAll &&
      (!permCtx.effective.leadUpdate.enabled || !permCtx.effective.leadUpdate.leadFetch)
    ) {
      return { success: false, error: "Forbidden: Lead Fetch permission is disabled for your profile." };
    }
    const requestedSource = source?.trim();
    if (!requestedSource) {
      return { success: false, error: "Please specify a lead source to fetch." };
    }

    const managerUser = await prisma.user.findUnique({
      where: { id: manager.id },
      select: {
        id: true,
        name: true,
        teamId: true,
        employeeProfileId: true,
        employeeProfile: { select: { name: true } },
        ledTeams: { select: { id: true } },
        leadFetchSources: true,
        leadFetchPermissions: { select: { leadSource: true } },
      },
    });

    if (!managerUser) {
      return { success: false, error: "Manager profile not found." };
    }

    // 1. Find matching rule permitted for this manager
    const matchingRules = await prisma.fetchLimitRule.findMany({
      where: {
        leadSource: requestedSource,
        OR: [
          { assignedUsers: { some: { id: manager.id } } },
          ...(managerUser.employeeProfileId
            ? [{ profiles: { some: { id: managerUser.employeeProfileId } } }]
            : []),
        ],
      },
      include: {
        assignedUsers: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const allottedSources = Array.from(
      new Set(
        [
          ...(managerUser.leadFetchSources || []),
          ...(managerUser.leadFetchPermissions?.map((p) => p.leadSource) || []),
        ]
          .map((s) => s.trim())
          .filter(Boolean)
      )
    );
    const hasAllottedSource = allottedSources.some(
      (s) => s.toLowerCase() === requestedSource.toLowerCase()
    );

    if (matchingRules.length === 0 && !hasAllottedSource) {
      return {
        success: false,
        error: `You are not permitted to fetch leads for source "${requestedSource}". Please contact your Administrator.`,
      };
    }

    const directRule = matchingRules.find((r) =>
      r.assignedUsers.some((u) => u.id === manager.id)
    );
    const winningRule = directRule || matchingRules[0] || null;

    const availableLimit = winningRule ? winningRule.availableLimit : 25;
    const fetchLimit = winningRule ? winningRule.fetchLimit : 10;
    const fetchCount = winningRule ? winningRule.fetchCount : null;

    // 2. Check unattended leads threshold
    const availableLeadsCount = await prisma.lead.count({
      where: {
        allotToId: manager.id,
        leadSource: requestedSource,
        status: { in: ["UNREAD", "UNFOLLOWED"] },
      },
    });

    if (availableLeadsCount > availableLimit) {
      return {
        success: false,
        error: `Threshold reached: You have ${availableLeadsCount} unattended leads for "${requestedSource}". Max allowed threshold is ${availableLimit}. Please work on existing leads first.`,
      };
    }

    // 3. Check remaining quota (only when a FetchLimitRule applies)
    let usedFetches = 0;
    if (winningRule && fetchCount !== null) {
      const existingUsage = await prisma.employeeFetchUsage.findUnique({
        where: {
          userId_ruleId: { userId: manager.id, ruleId: winningRule.id },
        },
      });
      usedFetches = existingUsage?.successfulFetches || 0;
      if (usedFetches >= fetchCount) {
        return {
          success: false,
          error: `Fetch quota reached: You have completed all ${fetchCount} allowed fetch requests for "${requestedSource}".`,
        };
      }
    }

    const assignedTeamId = managerUser.teamId || managerUser.ledTeams[0]?.id || null;

    // 4. Atomic transaction to claim pool leads (FOR UPDATE SKIP LOCKED prevents contention)
    const result = await prisma.$transaction(async (tx) => {
      // Find eligible unassigned leads from the central pool, skipping rows locked by concurrent fetches
      const candidateLeads = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "Lead"
        WHERE "leadSource" = ${requestedSource}
          AND "allotToId" IS NULL
          AND "teamId" IS NULL
        ORDER BY "createdAt" ASC
        LIMIT ${fetchLimit}
        FOR UPDATE SKIP LOCKED
      `;

      if (candidateLeads.length === 0) {
        return { allocatedCount: 0 };
      }

      const candidateIds = candidateLeads.map((l) => l.id);

      // Concurrency lock: update only if still unassigned in pool
      const updateResult = await tx.lead.updateMany({
        where: {
          id: { in: candidateIds },
          allotToId: null,
          teamId: null,
        },
        data: {
          allotToId: manager.id,
          teamId: assignedTeamId,
          status: "UNREAD",
        },
      });

      if (updateResult.count === 0) {
        return { allocatedCount: 0 };
      }

      // Update or create usage when a FetchLimitRule applies
      let requestNumber = usedFetches + 1;
      if (winningRule) {
        const usage = await tx.employeeFetchUsage.upsert({
          where: {
            userId_ruleId: { userId: manager.id, ruleId: winningRule.id },
          },
          create: {
            userId: manager.id,
            ruleId: winningRule.id,
            leadSource: requestedSource,
            successfulFetches: 1,
            lastFetchedAt: new Date(),
          },
          update: {
            successfulFetches: { increment: 1 },
            lastFetchedAt: new Date(),
          },
        });
        requestNumber = usage.successfulFetches;
      }

      // Audit log
      await tx.leadFetchLog.create({
        data: {
          userId: manager.id,
          ruleId: winningRule ? winningRule.id : null,
          leadSource: requestedSource,
          appliedProfile: managerUser.employeeProfile?.name || "Manager",
          leadsCount: updateResult.count,
          requestNumber,
          leadIds: candidateIds.slice(0, updateResult.count),
        },
      });

      return { allocatedCount: updateResult.count };
    });

    if (!result || result.allocatedCount === 0) {
      return {
        success: false,
        error: `No unassigned leads available in the pool for "${requestedSource}".`,
      };
    }

    await logActivity({
      actorId: manager.id,
      action: "LEAD_FETCHED",
      details: `Manager ${manager.name} fetched ${result.allocatedCount} leads from source "${requestedSource}"`,
    });

    revalidatePath("/manager/leads");
    revalidatePath("/manager/leads", "page");

    return {
      success: true,
      allocatedCount: result.allocatedCount,
      source: requestedSource,
    };
  } catch (err) {
    return handleActionError(err, "Failed to fetch leads from source.");
  }
}
