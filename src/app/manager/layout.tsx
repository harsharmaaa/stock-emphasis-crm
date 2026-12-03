import { requireManagerSession } from "@/src/lib/auth-guard";
import { getUserPermissionContext } from "@/src/features/permissions/server";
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
    <ManagerShell
      managerName={manager.name}
      managerEmail={manager.email}
      managerRole={manager.role}
      permissionContext={permissionContext}
    >
      {children}
    </ManagerShell>
  );
}
