import { requireEmployeeSession } from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { PermissionProvider } from "@/src/features/permissions/permission-context";
import { EmployeeShell } from "@/src/components/layout/employee-shell";

export const instant = false;

export const metadata = {
  title: "Employee Portal | Stock Emphasis CRM",
  description: "Warehouse inventory staff workspace, team assignment, and task management.",
};

export default async function EmployeeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const employee = await requireEmployeeSession();
  const permissionContext = await getUserPermissionContext(employee.id, employee.role);

  return (
    <PermissionProvider value={permissionContext}>
      <EmployeeShell
        employeeName={employee.name}
        employeeEmail={employee.email}
        employeeRole={employee.role}
        permissionContext={permissionContext}
        impersonatedByAdminId={employee.impersonatedByAdminId}
        impersonatorName={employee.impersonatorName}
      >
        {children}
      </EmployeeShell>
    </PermissionProvider>
  );
}
