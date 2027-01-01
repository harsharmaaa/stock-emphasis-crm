import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { prisma } from "@/src/lib/prisma";
import { getUserPermissionContext } from "@/src/features/permissions/server";
import { readVerifiedViewAsCookie } from "@/src/lib/view-as";
import type { Role } from "@prisma/client";

export interface AuthenticatedAdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  impersonatedByAdminId?: string;
  impersonatorName?: string;
}

type AuthGuardResult<T> =
  | { success: true; user: T }
  | { success: false; redirectUrl: string; errorMessage: string };

/**
 * Cached per-request Admin session and database verification.
 * Evaluates connection(), auth(), and user DB check exactly once per HTTP request lifecycle.
 */
const getCachedAdminSession = cache(async (): Promise<AuthGuardResult<AuthenticatedAdminUser>> => {
  await connection();
  const session = await auth();

  if (!session?.user?.id || !session?.user?.email) {
    return {
      success: false,
      redirectUrl: "/login",
      errorMessage: "Unauthorized: Active session required.",
    };
  }

  const { id, name, email, role } = session.user;

  if (role !== "ADMIN") {
    return {
      success: false,
      redirectUrl: role === "MANAGER" ? "/manager" : "/employee",
      errorMessage: "Forbidden: Administrator privileges required.",
    };
  }

  // Real-time database verification: ensure user exists, is active, and remains ADMIN
  const dbUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, isActive: true, deletedAt: true },
  });

  if (!dbUser || !dbUser.isActive || dbUser.deletedAt || dbUser.role !== "ADMIN") {
    return {
      success: false,
      redirectUrl: "/login",
      errorMessage: "Forbidden: Administrator privileges required or account is inactive.",
    };
  }

  return {
    success: true,
    user: {
      id,
      name: name ?? "Administrator",
      email,
      role: dbUser.role,
    },
  };
});

/**
 * Server-side security guard for Server Components and Server Actions.
 * Validates that an active session exists, the account is active in the database,
 * and belongs strictly to an ADMIN.
 *
 * Wrapped in React cache() so requests across Layouts, Pages, and Actions reuse the same DB lookup.
 */
export const requireAdminSession = cache(async (options?: {
  redirect?: boolean;
}): Promise<AuthenticatedAdminUser> => {
  const result = await getCachedAdminSession();
  const shouldRedirect = options?.redirect ?? true;

  if (!result.success) {
    if (!shouldRedirect) {
      throw new Error(result.errorMessage);
    }
    redirect(result.redirectUrl);
  }

  return result.user;
});

export interface AuthenticatedManagerUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  impersonatedByAdminId?: string;
  impersonatorName?: string;
}

/**
 * Cached per-request Manager session and database verification.
 * Evaluates connection(), auth(), and user DB check exactly once per HTTP request lifecycle.
 */
const getCachedManagerSession = cache(async (): Promise<AuthGuardResult<AuthenticatedManagerUser>> => {
  await connection();
  const session = await auth();

  if (!session?.user?.id || !session?.user?.email) {
    return {
      success: false,
      redirectUrl: "/login",
      errorMessage: "Unauthorized: Active session required.",
    };
  }

  const { id, name, email, role } = session.user;

  if (role !== "MANAGER" && role !== "ADMIN") {
    return {
      success: false,
      redirectUrl: "/employee",
      errorMessage: "Forbidden: Manager privileges required.",
    };
  }

  // Real-time database verification: ensure user exists, is active, not deleted, and is MANAGER (or ADMIN)
  const dbUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, isActive: true, deletedAt: true },
  });

  if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
    return {
      success: false,
      redirectUrl: "/login",
      errorMessage: "Forbidden: Account is inactive or does not exist.",
    };
  }

  if (dbUser.role !== "MANAGER" && dbUser.role !== "ADMIN") {
    return {
      success: false,
      redirectUrl: dbUser.role === "EMPLOYEE" ? "/employee" : "/login",
      errorMessage: "Forbidden: Manager privileges required.",
    };
  }

  // Only a real verified ADMIN may resolve the signed se_view_as cookie (zero overhead for non-admins)
  if (dbUser.role === "ADMIN") {
    const viewAs = await readVerifiedViewAsCookie();
    if (viewAs) {
      const targetUser = await prisma.user.findUnique({
        where: { id: viewAs.targetUserId },
        select: { id: true, name: true, email: true, role: true, isActive: true, deletedAt: true },
      });
      if (targetUser && targetUser.isActive && !targetUser.deletedAt && targetUser.role === "MANAGER") {
        return {
          success: true,
          user: {
            id: targetUser.id,
            name: targetUser.name,
            email: targetUser.email,
            role: targetUser.role,
            impersonatedByAdminId: dbUser.id,
            impersonatorName: name ?? "Administrator",
          },
        };
      }
    }
  }

  return {
    success: true,
    user: {
      id,
      name: name ?? "Operations Manager",
      email,
      role: dbUser.role,
    },
  };
});

/**
 * Server-side security guard for Manager Server Components and Server Actions.
 * Validates that an active session exists, the account is active in the database,
 * and belongs to a MANAGER (or ADMIN for management oversight).
 *
 * Wrapped in React cache() so requests across Layouts, Pages, and Actions reuse the same DB lookup.
 */
export const requireManagerSession = cache(async (options?: {
  redirect?: boolean;
}): Promise<AuthenticatedManagerUser> => {
  const result = await getCachedManagerSession();
  const shouldRedirect = options?.redirect ?? true;

  if (!result.success) {
    if (!shouldRedirect) {
      throw new Error(result.errorMessage);
    }
    redirect(result.redirectUrl);
  }

  return result.user;
});

export interface AuthenticatedEmployeeUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  teamId: string | null;
  managerId: string | null;
  impersonatedByAdminId?: string;
  impersonatorName?: string;
}

/**
 * Cached per-request Employee session and database verification.
 * Evaluates connection(), auth(), and user DB check exactly once per HTTP request lifecycle.
 */
const getCachedEmployeeSession = cache(async (): Promise<AuthGuardResult<AuthenticatedEmployeeUser>> => {
  await connection();
  const session = await auth();

  if (!session?.user?.id || !session?.user?.email) {
    return {
      success: false,
      redirectUrl: "/login",
      errorMessage: "Unauthorized: Active session required.",
    };
  }

  const { id, name, email } = session.user;

  // Real-time database verification: ensure user exists, is active, and not deleted
  const dbUser = await prisma.user.findUnique({
    where: { id },
    select: { id: true, role: true, isActive: true, deletedAt: true, teamId: true, managerId: true },
  });

  if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
    return {
      success: false,
      redirectUrl: "/login",
      errorMessage: "Forbidden: Account is inactive or does not exist.",
    };
  }

  if (dbUser.role !== "EMPLOYEE" && dbUser.role !== "ADMIN" && dbUser.role !== "MANAGER") {
    return {
      success: false,
      redirectUrl: "/login",
      errorMessage: "Forbidden: Employee workspace access required.",
    };
  }

  // Only a real verified ADMIN may resolve the signed se_view_as cookie (zero overhead for non-admins)
  if (dbUser.role === "ADMIN") {
    const viewAs = await readVerifiedViewAsCookie();
    if (viewAs) {
      const targetUser = await prisma.user.findUnique({
        where: { id: viewAs.targetUserId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          deletedAt: true,
          teamId: true,
          managerId: true,
        },
      });
      if (
        targetUser &&
        targetUser.isActive &&
        !targetUser.deletedAt &&
        (targetUser.role === "EMPLOYEE" || targetUser.role === "MANAGER")
      ) {
        return {
          success: true,
          user: {
            id: targetUser.id,
            name: targetUser.name,
            email: targetUser.email,
            role: targetUser.role,
            teamId: targetUser.teamId,
            managerId: targetUser.managerId,
            impersonatedByAdminId: dbUser.id,
            impersonatorName: name ?? "Administrator",
          },
        };
      }
    }
  }

  return {
    success: true,
    user: {
      id,
      name: name ?? "Warehouse Employee",
      email,
      role: dbUser.role,
      teamId: dbUser.teamId,
      managerId: dbUser.managerId,
    },
  };
});

/**
 * Server-side security guard for Employee Server Components and Server Actions.
 * Validates that an active session exists, the account is active in the database,
 * and belongs to an EMPLOYEE (or ADMIN/MANAGER for staff oversight).
 *
 * Wrapped in React cache() so requests across Layouts, Pages, and Actions reuse the same DB lookup.
 */
export const requireEmployeeSession = cache(async (options?: {
  redirect?: boolean;
}): Promise<AuthenticatedEmployeeUser> => {
  const result = await getCachedEmployeeSession();
  const shouldRedirect = options?.redirect ?? true;

  if (!result.success) {
    if (!shouldRedirect) {
      throw new Error(result.errorMessage);
    }
    redirect(result.redirectUrl);
  }

  return result.user;
});

export interface AuthenticatedChatUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  canBroadcast: boolean;
}

export type ActiveChatUserResult =
  | { ok: true; user: AuthenticatedChatUser }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Authenticates any active, non-deleted user for Team Chat API Route Handlers
 * and enforces `communication.enabled && communication.chating` permissions.
 */
export async function requireActiveChatUser(): Promise<ActiveChatUserResult> {
  const session = await auth();

  if (!session?.user?.id || !session?.user?.email) {
    return {
      ok: false,
      status: 401,
      error: "Unauthorized: Active session required.",
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: Account is inactive or does not exist.",
    };
  }

  const permCtx = await getUserPermissionContext(dbUser.id, dbUser.role);
  const canChat =
    permCtx.bypassAll ||
    (permCtx.effective.communication.enabled && permCtx.effective.communication.chating);

  if (!canChat) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: Team chat permission is disabled.",
    };
  }

  const canBroadcast =
    permCtx.bypassAll ||
    (permCtx.effective.communication.enabled && permCtx.effective.communication.chatBroadcast);

  return {
    ok: true,
    user: {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
      canBroadcast,
    },
  };
}

export interface AuthenticatedEmailUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  impersonatedByAdminId?: string;
  impersonatorName?: string;
}

export type ActiveEmailUserResult =
  | { ok: true; user: AuthenticatedEmailUser }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Authenticates any active, non-deleted user for Internal Email API Route Handlers
 * and enforces `communication.enabled && communication.internalMailing` permissions.
 */
export async function requireActiveEmailUser(): Promise<ActiveEmailUserResult> {
  const session = await auth();

  if (!session?.user?.id || !session?.user?.email) {
    return {
      ok: false,
      status: 401,
      error: "Unauthorized: Active session required.",
    };
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: Account is inactive or does not exist.",
    };
  }

  const permCtx = await getUserPermissionContext(dbUser.id, dbUser.role);
  const canInternalMail =
    permCtx.bypassAll ||
    (permCtx.effective.communication.enabled &&
      permCtx.effective.communication.internalMailing);

  if (!canInternalMail) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: Internal mailing permission is disabled.",
    };
  }

  return {
    ok: true,
    user: {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      role: dbUser.role,
    },
  };
}

export interface AuthenticatedComplianceOrAdminUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  isCompliance: boolean;
  departmentName: string | null;
  profileName: string | null;
  impersonatedByAdminId?: string;
  impersonatorName?: string;
}

/**
 * Cached per-request Compliance Officer or Admin session and database verification.
 * Grants access if user has role ADMIN OR belongs to a Compliance department / profile.
 */
const getCachedComplianceOrAdminSession = cache(
  async (): Promise<AuthGuardResult<AuthenticatedComplianceOrAdminUser>> => {
    await connection();
    const session = await auth();

    if (!session?.user?.id || !session?.user?.email) {
      return {
        success: false,
        redirectUrl: "/login",
        errorMessage: "Unauthorized: Active session required.",
      };
    }

    const { id, name, email } = session.user;

    const dbUser = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        deletedAt: true,
        department: { select: { name: true } },
        employeeProfile: { select: { name: true } },
      },
    });

    if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
      return {
        success: false,
        redirectUrl: "/login",
        errorMessage: "Forbidden: Account is inactive or does not exist.",
      };
    }

    const deptName = dbUser.department?.name || "";
    const profName = dbUser.employeeProfile?.name || "";
    const isComplianceName =
      deptName.toLowerCase().includes("compliance") ||
      profName.toLowerCase().includes("compliance");

    let isCompliance = isComplianceName;
    if (dbUser.role !== "ADMIN") {
      const permCtx = await getUserPermissionContext(dbUser.id, dbUser.role);
      const hasAnyMasterCompliance =
        permCtx.master.compliance.enabled ||
        permCtx.master.payment.approve ||
        permCtx.master.invoice.approve ||
        permCtx.master.trial.approveTrials;

      if (!permCtx.useRoleFallback) {
        isCompliance =
          permCtx.effective.compliance.enabled ||
          permCtx.effective.payment.approve ||
          permCtx.effective.invoice.approve ||
          permCtx.effective.trial.approveTrials;
      } else {
        isCompliance = isComplianceName && hasAnyMasterCompliance;
      }
    }

    if (dbUser.role !== "ADMIN" && !isCompliance) {
      return {
        success: false,
        redirectUrl: dbUser.role === "MANAGER" ? "/manager" : "/employee",
        errorMessage: "Forbidden: Compliance Officer or Administrator privileges required.",
      };
    }

    return {
      success: true,
      user: {
        id,
        name: name ?? dbUser.name ?? "Compliance Officer",
        email,
        role: dbUser.role,
        isCompliance,
        departmentName: dbUser.department?.name || null,
        profileName: dbUser.employeeProfile?.name || null,
      },
    };
  }
);

/**
 * Server-side security guard for Compliance/Admin Server Components and Actions.
 * Validates that an active session belongs to an ADMIN or an authorized COMPLIANCE staff member.
 */
export const requireComplianceOrAdminSession = cache(
  async (options?: {
    redirect?: boolean;
  }): Promise<AuthenticatedComplianceOrAdminUser> => {
    const result = await getCachedComplianceOrAdminSession();
    const shouldRedirect = options?.redirect ?? true;

    if (!result.success) {
      if (!shouldRedirect) {
        throw new Error(result.errorMessage);
      }
      redirect(result.redirectUrl);
    }

    return result.user;
  }
);

function hasAnyLeadToolsPermission(matrix: {
  leadUpload: {
    enabled: boolean;
    leadSourceEnabled: boolean;
    leadSourceAddUpdate: boolean;
    leadSourceAllSource: boolean;
    leadSourceDelete: boolean;
    fetchLimitEnabled: boolean;
    fetchLimitAddUpdate: boolean;
    fetchLimitDelete: boolean;
    leadAllotment: boolean;
    autoAllotmentSetting: boolean;
    autoRecycleSetting: boolean;
  };
  leadOperation: {
    enabled: boolean;
    leadTransfer: boolean;
    sourceTransfer: boolean;
    leadRecycle: boolean;
    export: boolean;
    bulkDispose: boolean;
    bulkDelete: boolean;
    deleteForever: boolean;
  };
}): boolean {
  const lu = matrix.leadUpload;
  const lo = matrix.leadOperation;
  return Boolean(
    lu.enabled ||
      lu.leadSourceEnabled ||
      lu.leadSourceAddUpdate ||
      lu.leadSourceAllSource ||
      lu.leadSourceDelete ||
      lu.fetchLimitEnabled ||
      lu.fetchLimitAddUpdate ||
      lu.fetchLimitDelete ||
      lu.leadAllotment ||
      lu.autoAllotmentSetting ||
      lu.autoRecycleSetting ||
      lo.enabled ||
      lo.leadTransfer ||
      lo.sourceTransfer ||
      lo.leadRecycle ||
      lo.export ||
      lo.bulkDispose ||
      lo.bulkDelete ||
      lo.deleteForever
  );
}

const getCachedLeadToolsOrComplianceOrAdminSession = cache(
  async (): Promise<
    | { success: true; user: AuthenticatedComplianceOrAdminUser }
    | { success: false; redirectUrl: string; errorMessage: string }
  > => {
    const session = await auth();

    if (!session || !session.user || !session.user.id) {
      return {
        success: false,
        redirectUrl: "/login",
        errorMessage: "Unauthorized: Authentication required.",
      };
    }

    const { id, name, email } = session.user;

    const dbUser = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        deletedAt: true,
        department: { select: { name: true } },
        employeeProfile: { select: { name: true } },
      },
    });

    if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
      return {
        success: false,
        redirectUrl: "/login",
        errorMessage: "Forbidden: Account is inactive or does not exist.",
      };
    }

    if (dbUser.role === "ADMIN") {
      return {
        success: true,
        user: {
          id,
          name: name ?? dbUser.name ?? "Admin",
          email: email ?? dbUser.email,
          role: dbUser.role,
          isCompliance: true,
          departmentName: dbUser.department?.name || null,
          profileName: dbUser.employeeProfile?.name || null,
        },
      };
    }

    const permCtx = await getUserPermissionContext(dbUser.id, dbUser.role);
    const deptName = dbUser.department?.name || "";
    const profName = dbUser.employeeProfile?.name || "";
    const isComplianceName =
      deptName.toLowerCase().includes("compliance") ||
      profName.toLowerCase().includes("compliance");

    const hasAnyMasterCompliance =
      permCtx.master.compliance.enabled ||
      permCtx.master.payment.approve ||
      permCtx.master.invoice.approve ||
      permCtx.master.trial.approveTrials;

    const isCompliance = !permCtx.useRoleFallback
      ? permCtx.effective.compliance.enabled ||
        permCtx.effective.payment.approve ||
        permCtx.effective.invoice.approve ||
        permCtx.effective.trial.approveTrials
      : isComplianceName && hasAnyMasterCompliance;

    const hasLeadTools =
      !permCtx.useRoleFallback && hasAnyLeadToolsPermission(permCtx.effective);

    if (!isCompliance && !hasLeadTools) {
      return {
        success: false,
        redirectUrl: dbUser.role === "MANAGER" ? "/manager" : "/employee",
        errorMessage:
          "Forbidden: Lead Tools, Compliance, or Administrator privileges required.",
      };
    }

    return {
      success: true,
      user: {
        id,
        name: name ?? dbUser.name ?? "Staff",
        email: email ?? dbUser.email,
        role: dbUser.role,
        isCompliance,
        departmentName: dbUser.department?.name || null,
        profileName: dbUser.employeeProfile?.name || null,
      },
    };
  }
);

/**
 * Server-side guard for routes/actions accessible by ADMIN, Compliance staff,
 * or non-admin users with Lead Upload / Allotment / Lead Operation permissions.
 */
export const requireLeadToolsOrComplianceOrAdminSession = cache(
  async (options?: {
    redirect?: boolean;
  }): Promise<AuthenticatedComplianceOrAdminUser> => {
    const result = await getCachedLeadToolsOrComplianceOrAdminSession();
    const shouldRedirect = options?.redirect ?? true;

    if (!result.success) {
      if (!shouldRedirect) {
        throw new Error(result.errorMessage);
      }
      redirect(result.redirectUrl);
    }

    return result.user;
  }
);

export function assertNotImpersonating(sessionUser: {
  impersonatedByAdminId?: string;
}): string | null {
  if (sessionUser.impersonatedByAdminId) {
    return "Read-only View As mode: changes are disabled.";
  }
  return null;
}

/**
 * HTTP API guard: returns an error message if an Admin currently has an
 * active `se_view_as` impersonation cookie. Zero overhead for non-Admin users.
 */
export async function assertNotImpersonatingApi(role: Role): Promise<string | null> {
  if (role !== "ADMIN") return null;
  const viewAs = await readVerifiedViewAsCookie();
  if (viewAs) {
    return "Read-only View As mode: changes are disabled.";
  }
  return null;
}

/**
 * Validates safety rules for modifying user status or role:
 * 1. An Admin cannot deactivate their own account.
 * 2. An Admin cannot demote their own role away from ADMIN.
 * 3. Deactivating or demoting another Admin cannot leave 0 active Admins in the database.
 */
export async function validateAdminSafety({
  currentAdminId,
  targetUserId,
  newRole,
  newIsActive,
  isDeleting,
}: {
  currentAdminId: string;
  targetUserId: string;
  newRole?: Role;
  newIsActive?: boolean;
  isDeleting?: boolean;
}): Promise<{ safe: boolean; error?: string }> {
  const isTargetSelf = currentAdminId === targetUserId;

  // 0. Prevent self-deletion
  if (isTargetSelf && isDeleting) {
    return {
      safe: false,
      error: "Security restriction: You cannot delete your own active Administrator account.",
    };
  }

  // 1. Prevent self-deactivation
  if (isTargetSelf && newIsActive === false) {
    return {
      safe: false,
      error: "Security restriction: You cannot deactivate your own active Administrator account.",
    };
  }

  // 2. Prevent self-demotion
  if (isTargetSelf && newRole !== undefined && newRole !== "ADMIN") {
    return {
      safe: false,
      error: "Security restriction: You cannot demote your own Administrator role.",
    };
  }

  // 3. If target user is an Admin, ensure at least one other active Admin remains
  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, role: true, isActive: true },
  });

  if (!targetUser) {
    return { safe: false, error: "Target user account not found." };
  }

  const willBeInactiveOrNonAdmin =
    (targetUser.role === "ADMIN" && newRole !== undefined && newRole !== "ADMIN") ||
    (targetUser.role === "ADMIN" && newIsActive === false) ||
    (targetUser.role === "ADMIN" && isDeleting === true);

  if (willBeInactiveOrNonAdmin) {
    const activeAdminsCount = await prisma.user.count({
      where: {
        role: "ADMIN",
        isActive: true,
        deletedAt: null,
        NOT: { id: targetUserId },
      },
    });

    if (activeAdminsCount < 1) {
      return {
        safe: false,
        error:
          "Security restriction: System requires at least one active Administrator. Deactivating or demoting this account is prohibited.",
      };
    }
  }

  return { safe: true };
}

/**
 * Normalizes Server Action error responses:
 * 1. Re-throws Next.js redirect and notFound exceptions so they are never swallowed.
 * 2. Preserves expected authorization / permission messages.
 * 3. Sanitizes unexpected database and internal exceptions into safe generic messages.
 */
export function handleActionError(
  err: unknown,
  defaultMessage: string
): { success: false; error: string } {
  // Never swallow Next.js internal control-flow exceptions (redirects, not-found, prerender postponement)
  if (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string"
  ) {
    const digest = (err as { digest: string }).digest;
    if (
      digest.startsWith("NEXT_") ||
      digest === "HANGING_PROMISE_REJECTION" ||
      digest === "CLIENT_HOOK_DYNAMIC" ||
      digest.startsWith("DYNAMIC_SERVER_USAGE")
    ) {
      throw err;
    }
  }

  // Preserve intentional authorization / permission error messages
  if (
    err instanceof Error &&
    (err.message.startsWith("Unauthorized:") || err.message.startsWith("Forbidden:"))
  ) {
    return { success: false, error: err.message };
  }

  // Log unexpected internal database / server error securely on server
  console.error(`[ACTION_ERROR] ${defaultMessage}:`, err);

  return { success: false, error: defaultMessage };
}
