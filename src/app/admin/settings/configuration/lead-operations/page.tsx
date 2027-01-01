import { requireLeadToolsOrComplianceOrAdminSession } from "@/src/lib/auth-guard";
import { assertPagePermission } from "@/src/features/permissions/server";
import { getLeadOperationsBootstrapAction } from "@/src/features/lead-operations/actions";
import { LeadOperationsClient } from "@/src/features/lead-operations/lead-operations-client";

export const instant = false;

export const metadata = {
  title: "Lead Operations | Stock Emphasis CRM",
  description: "Bulk lead reassignment, recycling, filtering, disposing, deletion, and export operations.",
};

export default async function LeadOperationsPage() {
  const user = await requireLeadToolsOrComplianceOrAdminSession();
  await assertPagePermission(
    user.id,
    user.role,
    (p) =>
      Boolean(
        p.leadOperation.leadTransfer ||
          p.leadOperation.sourceTransfer ||
          p.leadOperation.leadRecycle ||
          p.leadOperation.export ||
          p.leadOperation.bulkDispose ||
          p.leadOperation.bulkDelete ||
          p.leadOperation.deleteForever
      ),
    user.role === "MANAGER" ? "/manager" : "/employee"
  );

  const res = await getLeadOperationsBootstrapAction();

  const bootstrapData = res.data ?? {
    profiles: [],
    employees: [],
    leadSources: [],
    leadResponses: [],
  };

  return <LeadOperationsClient bootstrapData={bootstrapData} />;
}
