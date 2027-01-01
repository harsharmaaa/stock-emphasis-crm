import { requireLeadToolsOrComplianceOrAdminSession } from "@/src/lib/auth-guard";
import { assertPagePermission } from "@/src/features/permissions/server";
import { getActiveLeadSourceNames } from "@/src/lib/lead-sources-helper";
import {
  getLeadAllotmentUsersAction,
  getLeadSourceCountsAction,
} from "@/src/features/leads/actions";
import { prisma } from "@/src/lib/prisma";
import { AllotLeadsClient } from "@/src/features/leads/allot-leads-client";

export const instant = false;

export const metadata = {
  title: "Allot Leads | Stock Emphasis CRM",
  description: "Bulk allocate unassigned prospect leads to sales and advisory personnel.",
};

export default async function AdminAllotLeadsPage() {
  const user = await requireLeadToolsOrComplianceOrAdminSession();
  await assertPagePermission(
    user.id,
    user.role,
    (p) => p.leadUpload.leadAllotment,
    user.role === "MANAGER" ? "/manager" : "/employee"
  );

  const [usersRes, countsRes, activeSources, employeeProfiles] = await Promise.all([
    getLeadAllotmentUsersAction(),
    getLeadSourceCountsAction({ unassignedOnly: true }),
    getActiveLeadSourceNames(),
    prisma.employeeProfile.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const allotmentUsers = usersRes.success && usersRes.users ? usersRes.users : [];
  const sourceCounts = countsRes.success && countsRes.counts ? countsRes.counts : {};

  return (
    <AllotLeadsClient
      allotmentUsers={allotmentUsers}
      initialSourceCounts={sourceCounts}
      employeeProfiles={employeeProfiles}
      activeSources={activeSources}
    />
  );
}
