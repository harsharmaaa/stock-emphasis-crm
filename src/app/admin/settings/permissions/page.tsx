import { requireAdminSession } from "@/src/lib/auth-guard";
import {
  getMasterPermissionsAction,
  getPermissionProfilesAction,
  getPermissionEmployeesAction,
} from "@/src/features/permissions/actions";
import { getDefaultMasterPermissions } from "@/src/features/permissions/defaults";
import { PermissionsClient } from "@/src/features/permissions/permissions-client";

export const instant = false;

export const metadata = {
  title: "Permissions | Stock Emphasis CRM",
  description:
    "Manage global master permissions, profile-level access matrices, and inspect employee effective permissions.",
};

export default async function AdminPermissionsPage() {
  await requireAdminSession();

  const [masterRes, profilesRes, employeesRes] = await Promise.all([
    getMasterPermissionsAction(),
    getPermissionProfilesAction(),
    getPermissionEmployeesAction(),
  ]);

  return (
    <PermissionsClient
      initialMaster={masterRes.permissions ?? getDefaultMasterPermissions()}
      initialProfiles={profilesRes.profiles ?? []}
      initialEmployees={employeesRes.employees ?? []}
    />
  );
}
