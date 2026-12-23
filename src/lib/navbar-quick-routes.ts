export interface QuickRouteItem {
  title: string;
  subtitle: string;
  href: string;
  keywords: string;
}

const ADMIN_QUICK_ROUTES: readonly QuickRouteItem[] = [
  { title: "Admin Overview", subtitle: "Executive KPIs & live telemetry", href: "/admin", keywords: "dashboard overview home kpi" },
  { title: "Global Lead Search", subtitle: "Lifecycle search & full lead editor", href: "/admin/search", keywords: "search lookup lifecycle" },
  { title: "All Leads Directory", subtitle: "Manage, filter, and allot leads", href: "/admin/leads", keywords: "leads directory list" },
  { title: "Add New Lead", subtitle: "Create a prospective lead manually", href: "/admin/leads/add", keywords: "add create lead" },
  { title: "Allot Leads", subtitle: "Distribute pool leads to staff", href: "/admin/leads/allot", keywords: "allot assign distribute leads" },
  { title: "Upload Leads", subtitle: "Bulk CSV/Excel lead import", href: "/admin/leads/upload", keywords: "upload import csv excel" },
  { title: "Audit Activity Log", subtitle: "System & user action history", href: "/admin/activity", keywords: "activity log audit history" },
  { title: "Payment History", subtitle: "All approved & pending payments", href: "/admin/history/payments", keywords: "payments history collections" },
  { title: "Invoice History", subtitle: "Generated client invoices", href: "/admin/history/invoices", keywords: "invoices billing history" },
  { title: "Trial History", subtitle: "Free trial allocations", href: "/admin/history/trials", keywords: "trials free trial history" },
  { title: "Payment Approvals", subtitle: "Review pending payment requests", href: "/admin/approvals/payments", keywords: "approve payment pending" },
  { title: "Invoice Approvals", subtitle: "Review pending invoices", href: "/admin/approvals/invoices", keywords: "approve invoice pending" },
  { title: "Trial Approvals", subtitle: "Review pending free trials", href: "/admin/approvals/trials", keywords: "approve trial pending" },
  { title: "User Management", subtitle: "Employees, managers & targets", href: "/admin/users", keywords: "users employees staff list targets" },
  { title: "Add Employee", subtitle: "Onboard new CRM user", href: "/admin/users/add", keywords: "add user employee onboard" },
  { title: "Teams & Hierarchy", subtitle: "Manage squads and team leads", href: "/admin/teams", keywords: "teams hierarchy squads" },
  { title: "Employee Profiles", subtitle: "Role profiles & limits", href: "/admin/profiles", keywords: "profiles limits designation" },
  { title: "Departments", subtitle: "Organizational units", href: "/admin/departments", keywords: "departments" },
  { title: "Fetch Limits", subtitle: "Source fetch rules & quotas", href: "/admin/fetch-limits", keywords: "fetch limits quota rules" },
  { title: "System Settings", subtitle: "CRM configuration hub", href: "/admin/settings", keywords: "settings configuration" },
  { title: "Role Permissions", subtitle: "RBAC permission matrix", href: "/admin/settings/permissions", keywords: "permissions rbac access" },
  { title: "Company Settings", subtitle: "Company & compliance details", href: "/admin/settings/company", keywords: "company settings branding" },
  { title: "Products & Plans", subtitle: "Advisory products & pricing", href: "/admin/settings/products", keywords: "products plans pricing" },
];

const MANAGER_QUICK_ROUTES: readonly QuickRouteItem[] = [
  { title: "Manager Overview", subtitle: "Team targets, KPIs & reports", href: "/manager", keywords: "dashboard overview home kpi" },
  { title: "Team Leads", subtitle: "Supervise & update team leads", href: "/manager/leads", keywords: "leads directory list" },
  { title: "Add New Lead", subtitle: "Create a lead for your team", href: "/manager/leads/add", keywords: "add create lead" },
  { title: "Team Activity", subtitle: "Recent team updates & logs", href: "/manager/activity", keywords: "activity log history" },
  { title: "Payment History", subtitle: "Team payment collections", href: "/manager/history/payments", keywords: "payments history collections" },
  { title: "Invoice History", subtitle: "Team client invoices", href: "/manager/history/invoices", keywords: "invoices billing history" },
  { title: "Trial History", subtitle: "Team free trials", href: "/manager/history/trials", keywords: "trials free trial history" },
  { title: "Calling Reports", subtitle: "Agent call duration & metrics", href: "/manager/calling/reports", keywords: "calling reports calls duration" },
  { title: "My Employees", subtitle: "Supervised agents & targets", href: "/manager/employees", keywords: "employees staff agents" },
  { title: "My Teams", subtitle: "Assigned teams & roster", href: "/manager/teams", keywords: "teams roster" },
  { title: "Team Chat", subtitle: "Internal messaging", href: "/manager/chat", keywords: "chat messages" },
  { title: "Internal Email", subtitle: "Team internal mail", href: "/manager/email", keywords: "email mail" },
];

const EMPLOYEE_QUICK_ROUTES: readonly QuickRouteItem[] = [
  { title: "Employee Overview", subtitle: "Personal target, KPIs & charts", href: "/employee", keywords: "dashboard overview home kpi" },
  { title: "My Assigned Leads", subtitle: "Call, update & manage leads", href: "/employee/leads", keywords: "leads directory list" },
  { title: "Add New Lead", subtitle: "Create a new prospective lead", href: "/employee/leads/add", keywords: "add create lead" },
  { title: "My Payments", subtitle: "Submitted & approved payments", href: "/employee/payments", keywords: "payments history collections" },
  { title: "My Invoices", subtitle: "Client invoices & receipts", href: "/employee/invoices", keywords: "invoices billing history" },
  { title: "My Trials", subtitle: "Free trials assigned to your leads", href: "/employee/trials", keywords: "trials free trial history" },
  { title: "Team Chat", subtitle: "Internal messaging", href: "/employee/chat", keywords: "chat messages" },
  { title: "Internal Email", subtitle: "Internal mail inbox", href: "/employee/email", keywords: "email mail" },
];

export type NavbarSearchRole = "ADMIN" | "MANAGER" | "EMPLOYEE";

const ROUTES_BY_ROLE: Record<NavbarSearchRole, readonly QuickRouteItem[]> = {
  ADMIN: ADMIN_QUICK_ROUTES,
  MANAGER: MANAGER_QUICK_ROUTES,
  EMPLOYEE: EMPLOYEE_QUICK_ROUTES,
};

/**
 * Filters static role-scoped quick-jump routes strictly by the caller's role.
 * Zero cross-role route leakage and zero database queries.
 */
export function filterQuickRoutes(
  role: NavbarSearchRole,
  rawQuery: string,
  limit: number = 5
): QuickRouteItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];
  const routes = ROUTES_BY_ROLE[role] || [];
  return routes
    .filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q)
    )
    .slice(0, limit);
}
