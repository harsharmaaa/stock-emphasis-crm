import { prisma } from "@/src/lib/prisma";

export interface FloorTargetAchievementItem {
  id: string;
  kind: "EMPLOYEE" | "TEAM";
  name: string;
  targetAmount: number;
  achievedAmount: number;
  achievementPercent: number;
  tier: "ACHIEVED" | "OVERACHIEVER";
}

const IST_OFFSET_MS = 330 * 60 * 1000;

function getIstMonthKey(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/**
 * Computes floor-wide target achievements (>= 100%) strictly scoped to the given
 * current IST month window (`startOfMonth..endOfMonth`).
 * Read-only; excludes zero-target users/teams and never carries over prior months.
 */
export async function getFloorTargetAchievements(
  startOfMonth: Date,
  endOfMonth: Date
): Promise<FloorTargetAchievementItem[]> {
  if (
    Number.isNaN(startOfMonth.getTime()) ||
    Number.isNaN(endOfMonth.getTime()) ||
    startOfMonth >= endOfMonth
  ) {
    return [];
  }

  const monthKey = getIstMonthKey(startOfMonth);

  const [employees, teams, approvedPayments] = await Promise.all([
    prisma.user.findMany({
      where: { isActive: true, deletedAt: null },
      select: {
        id: true,
        name: true,
        employeeTarget: true,
      },
    }),
    prisma.team.findMany({
      select: {
        id: true,
        name: true,
        members: {
          where: { isActive: true, deletedAt: null },
          select: { id: true, employeeTarget: true },
        },
      },
    }),
    prisma.payment.findMany({
      where: {
        status: "APPROVED",
        paymentDate: { gte: startOfMonth, lte: endOfMonth },
      },
      select: {
        amount: true,
        leadOwnerId: true,
        teamId: true,
      },
    }),
  ]);

  const employeeSalesMap = new Map<string, number>();
  for (const p of approvedPayments) {
    if (p.leadOwnerId) {
      employeeSalesMap.set(
        p.leadOwnerId,
        (employeeSalesMap.get(p.leadOwnerId) || 0) + Number(p.amount)
      );
    }
  }

  const resultsMap = new Map<string, FloorTargetAchievementItem>();

  for (const emp of employees) {
    const targetAmount = emp.employeeTarget || 0;
    if (targetAmount <= 0) continue;

    const achievedAmount = employeeSalesMap.get(emp.id) || 0;
    if (achievedAmount < targetAmount) continue;

    const achievementPercent = Math.round((achievedAmount / targetAmount) * 100);
    const id = `emp:${emp.id}:${monthKey}`;
    resultsMap.set(id, {
      id,
      kind: "EMPLOYEE",
      name: emp.name,
      targetAmount,
      achievedAmount,
      achievementPercent,
      tier: achievementPercent > 100 ? "OVERACHIEVER" : "ACHIEVED",
    });
  }

  for (const team of teams) {
    const teamTarget = team.members.reduce(
      (acc, m) => acc + (m.employeeTarget || 0),
      0
    );
    if (teamTarget <= 0) continue;

    const memberIds = new Set(team.members.map((m) => m.id));
    let teamAchieved = 0;
    for (const p of approvedPayments) {
      if (p.teamId === team.id || (p.leadOwnerId && memberIds.has(p.leadOwnerId))) {
        teamAchieved += Number(p.amount);
      }
    }

    if (teamAchieved < teamTarget) continue;

    const achievementPercent = Math.round((teamAchieved / teamTarget) * 100);
    const id = `team:${team.id}:${monthKey}`;
    resultsMap.set(id, {
      id,
      kind: "TEAM",
      name: team.name,
      targetAmount: teamTarget,
      achievedAmount: teamAchieved,
      achievementPercent,
      tier: achievementPercent > 100 ? "OVERACHIEVER" : "ACHIEVED",
    });
  }

  return Array.from(resultsMap.values()).sort(
    (a, b) =>
      b.achievementPercent - a.achievementPercent ||
      b.achievedAmount - a.achievedAmount
  );
}
