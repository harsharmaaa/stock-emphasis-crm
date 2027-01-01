import { requireLeadToolsOrComplianceOrAdminSession } from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { PermissionProvider } from "@/src/features/permissions/permission-context";
import { AdminShell } from "@/src/components/layout/admin-shell";
import { EmployeeShell } from "@/src/components/layout/employee-shell";
import { ManagerShell } from "@/src/components/layout/manager-shell";

export const instant = false;

export const metadata = {
  title: "Admin Portal | Stock Emphasis CRM",
  description: "Enterprise administration portal for Stock Emphasis CRM.",
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireLeadToolsOrComplianceOrAdminSession();

  if (user.role === "ADMIN") {
    return (
      <AdminShell
        adminName={user.name}
        adminEmail={user.email}
        adminRole={user.role}
      >
        {children}
      </AdminShell>
    );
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
