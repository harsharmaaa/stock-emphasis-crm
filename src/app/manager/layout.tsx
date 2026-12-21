import { requireManagerSession } from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { PermissionProvider } from "@/src/features/permissions/permission-context";
import { ManagerShell } from "@/src/components/layout/manager-shell";

export const instant = false;

export const metadata = {
  title: "Manager Portal | Stock Emphasis CRM",
  description: "Operations supervision, team monitoring, and subordinate employee management.",
};

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const manager = await requireManagerSession();
  const permissionContext = await getUserPermissionContext(manager.id, manager.role);

  return (
    <PermissionProvider value={permissionContext}>
      <ManagerShell
        managerName={manager.name}
        managerEmail={manager.email}
        managerRole={manager.role}
        permissionContext={permissionContext}
        impersonatedByAdminId={manager.impersonatedByAdminId}
        impersonatorName={manager.impersonatorName}
      >
        {children}
      </ManagerShell>
    </PermissionProvider>
  );
}
