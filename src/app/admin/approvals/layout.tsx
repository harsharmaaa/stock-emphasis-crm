import { requireComplianceOrAdminSession } from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { PermissionProvider } from "@/src/features/permissions/permission-context";
import { EmployeeShell } from "@/src/components/layout/employee-shell";
import { ManagerShell } from "@/src/components/layout/manager-shell";

export const instant = false;

export default async function AdminApprovalsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireComplianceOrAdminSession();

  // ADMIN users already receive AdminShell from the parent AdminLayout.
  if (user.role === "ADMIN") {
    return <>{children}</>;
  }

  const permissionContext = await getUserPermissionContext(user.id, user.role);

  if (user.role === "MANAGER") {
    return (
      <PermissionProvider value={permissionContext}>
        <ManagerShell
          managerName={user.name}
          managerEmail={user.email}
          managerRole={user.role}
          permissionContext={permissionContext}
        >
          {children}
        </ManagerShell>
      </PermissionProvider>
    );
  }

  return (
    <PermissionProvider value={permissionContext}>
      <EmployeeShell
        employeeName={user.name}
        employeeEmail={user.email}
        employeeRole={user.role}
        permissionContext={permissionContext}
      >
        {children}
      </EmployeeShell>
    </PermissionProvider>
  );
}
