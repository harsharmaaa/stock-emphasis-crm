import { requireComplianceOrAdminSession } from "@/src/lib/auth-guard";

export const instant = false;

export default async function AdminApprovalsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireComplianceOrAdminSession();

  // Shell (AdminShell / ManagerShell / EmployeeShell) is provided by AdminLayout.
  return <>{children}</>;
}
