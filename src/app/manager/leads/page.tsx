import { requireManagerSession } from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import {
  getManagerLeadsAction,
  getActiveManagerLeadResponsesAction,
} from "@/src/features/manager/lead-actions";
import { ManagerLeadsClient } from "@/src/features/manager/manager-leads-client";
import { normalizeStatusFilter } from "@/src/lib/utils";

export const instant = false;

export const metadata = {
  title: "Team Leads | Manager Portal",
  description: "Supervise team-assigned prospective leads, calling dispositions, and conversion metrics.",
};

interface ManagerLeadsPageProps {
  searchParams: Promise<{
    status?: string;
    search?: string;
    q?: string;
  }>;
}

export default async function ManagerLeadsPage({
  searchParams,
}: ManagerLeadsPageProps) {
  const manager = await requireManagerSession();
  const permissionContext = await getUserPermissionContext(manager.id, manager.role);

  const resolvedParams = await searchParams;
  const rawStatus = resolvedParams.status || "ALL";
  const normalizedStatus = normalizeStatusFilter(rawStatus) || "ALL";
  const search = (resolvedParams.search || resolvedParams.q || "").trim();

  // Fetch paginated manager leads (pageSize: 25) and active responses in parallel
  const [leadsRes, responsesRes] = await Promise.all([
    getManagerLeadsAction({
      status: normalizedStatus !== "ALL" ? normalizedStatus : undefined,
      search: search || undefined,
      pageSize: 25,
    }),
    getActiveManagerLeadResponsesAction(),
  ]);

  const initialLeads = leadsRes.success && leadsRes.leads ? leadsRes.leads : [];
  const statusCounts = leadsRes.statusCounts;
  const initialResponses =
    responsesRes.success && responsesRes.leadResponses
      ? responsesRes.leadResponses
      : undefined;

  return (
    <ManagerLeadsClient
      initialLeads={initialLeads}
      initialStatus={normalizedStatus}
      initialSearch={search}
      initialStatusCounts={statusCounts}
      initialResponses={initialResponses}
      permissionContext={permissionContext}
    />
  );
}
