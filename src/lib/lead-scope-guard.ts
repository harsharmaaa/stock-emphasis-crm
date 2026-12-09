import { prisma } from "@/src/lib/prisma";
import type { Role } from "@prisma/client";

export interface ScopedLeadSummary {
  id: string;
  allotToId: string | null;
  teamId: string | null;
}

/**
 * Verifies whether the given authenticated user is allowed to access a specific lead:
 * - ADMIN: all leads
 * - MANAGER: own allotted leads, subordinates' leads, or leads in teams they lead
 * - EMPLOYEE: strictly leads allotted to them
 */
export async function verifyLeadAccess(
  user: { id: string; role: Role },
  leadId: string
): Promise<
  | { ok: true; lead: ScopedLeadSummary }
  | { ok: false; error: string }
> {
  const cleanLeadId = typeof leadId === "string" ? leadId.trim() : "";
  if (!cleanLeadId) {
    return { ok: false, error: "Lead ID is required." };
  }

  const lead = await prisma.lead.findUnique({
    where: { id: cleanLeadId },
    select: {
      id: true,
      allotToId: true,
      teamId: true,
      allotTo: {
        select: {
          managerId: true,
          teamId: true,
        },
      },
    },
  });

  if (!lead) {
    return { ok: false, error: "Target lead not found." };
  }

  if (user.role === "ADMIN") {
    return { ok: true, lead: { id: lead.id, allotToId: lead.allotToId, teamId: lead.teamId } };
  }

  if (user.role === "EMPLOYEE") {
    if (lead.allotToId !== user.id) {
      return { ok: false, error: "Forbidden: You do not have access to this lead." };
    }
    return { ok: true, lead: { id: lead.id, allotToId: lead.allotToId, teamId: lead.teamId } };
  }

  // MANAGER scope: self, direct subordinate, or team led by this manager
  if (lead.allotToId === user.id || lead.allotTo?.managerId === user.id) {
    return { ok: true, lead: { id: lead.id, allotToId: lead.allotToId, teamId: lead.teamId } };
  }

  const candidateTeamIds = [lead.teamId, lead.allotTo?.teamId].filter(
    (t): t is string => Boolean(t)
  );

  if (candidateTeamIds.length > 0) {
    const ledTeam = await prisma.team.findFirst({
      where: {
        leaderId: user.id,
        id: { in: candidateTeamIds },
      },
      select: { id: true },
    });

    if (ledTeam) {
      return { ok: true, lead: { id: lead.id, allotToId: lead.allotToId, teamId: lead.teamId } };
    }
  }

  return { ok: false, error: "Forbidden: You do not have access to this lead." };
}
