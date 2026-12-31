import { requireComplianceOrAdminSession } from "@/src/lib/auth-guard";
import { AdminShell } from "@/src/components/layout/admin-shell";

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
  const user = await requireComplianceOrAdminSession();

  if (user.role !== "ADMIN") {
    return <>{children}</>;
  }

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
