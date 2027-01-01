import { requireLeadToolsOrComplianceOrAdminSession } from "@/src/lib/auth-guard";
import { assertPagePermission } from "@/src/features/permissions/server";
import { getLeadSourcesAction } from "@/src/features/lead-sources/actions";
import { LeadSourcesClient } from "@/src/features/lead-sources/lead-sources-client";

export const instant = false;

export const metadata = {
  title: "Lead Sources | Stock Emphasis CRM",
  description: "Configure marketing channels, lead origins, and authorized lead sources.",
};

export default async function LeadSourcesPage() {
  const user = await requireLeadToolsOrComplianceOrAdminSession();
  await assertPagePermission(
    user.id,
    user.role,
    (p) => p.leadUpload.leadSourceEnabled,
    user.role === "MANAGER" ? "/manager" : "/employee"
  );

  const res = await getLeadSourcesAction();

  return <LeadSourcesClient initialSources={res.leadSources ?? []} />;
}

