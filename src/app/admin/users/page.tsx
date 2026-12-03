import { requireAdminSession } from "@/src/lib/auth-guard";
import {
  getUsersAction,
  getEmployeeFormDataAction,
} from "@/src/features/users/actions";
import { UserManagementClient } from "@/src/features/users/user-management-client";

export const instant = false;

export const metadata = {
  title: "Employee Directory | Stock Emphasis CRM",
  description: "Manage employee working profiles, designations, calling extensions, and lead fetch permissions.",
};

export default async function AdminUsersPage() {
  const admin = await requireAdminSession();

  // Load initial page of active non-deleted users + real-time profile/manager options in parallel
  const [initialData, formDataRes] = await Promise.all([
    getUsersAction({ page: 1, pageSize: 10 }),
    getEmployeeFormDataAction(),
  ]);

  const users = initialData.data?.users ?? [];
  const totalCount = initialData.data?.totalCount ?? 0;
  const totalPages = initialData.data?.totalPages ?? 1;
  const profiles = formDataRes.success && formDataRes.data ? formDataRes.data.profiles : [];
  const managers = formDataRes.success && formDataRes.data ? formDataRes.data.managers : [];

  return (
    <UserManagementClient
      initialUsers={users}
      initialTotalCount={totalCount}
      initialTotalPages={totalPages}
      currentAdminId={admin.id}
      profiles={profiles}
      managers={managers}
    />
  );
}
