import { cache } from "react";
import { redirect } from "next/navigation";
import type { Prisma, Role } from "@prisma/client";
import { prisma } from "@/src/lib/prisma";
import {
  getDefaultMasterPermissions,
  getDefaultProfilePermissions,
} from "./defaults";
import type {
  EffectivePermissionsResult,
  LeadAccessLevel,
  LeadScopeMode,
  PermissionMatrix,
} from "./types";

export interface UserPermissionContext {
  bypassAll: boolean;
  useRoleFallback: boolean;
  hasCustomPermissions: boolean;
  master: PermissionMatrix;
  effective: PermissionMatrix;
}

export const MASTER_PERMISSIONS_KEY = "MASTER_PERMISSIONS";
export const PROFILE_PERMISSIONS_PREFIX = "PROFILE_PERMISSIONS_";
export const PERMISSION_SETTING_CATEGORY = "PERMISSIONS";

export function getProfilePermissionsKey(employeeProfileId: string): string {
  return `${PROFILE_PERMISSIONS_PREFIX}${employeeProfileId}`;
}

const ACCESS_LEVEL_RANK: Record<LeadAccessLevel, number> = {
  SELF: 0,
  TEAM: 1,
  ALL: 2,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function mergeBooleans<T extends object>(
  raw: unknown,
  fallback: T
): T {
  const source = isRecord(raw) ? raw : {};
  const result = { ...fallback };
  for (const key of Object.keys(fallback) as Array<keyof T>) {
    const fallbackVal = fallback[key];
    const rawVal = source[key as string];
    if (typeof fallbackVal === "boolean" && typeof rawVal === "boolean") {
      result[key] = rawVal as T[keyof T];
    }
  }
  return result;
}

function andBooleans<T extends object>(
  master: T,
  profile: T
): T {
  const result = { ...profile };
  for (const key of Object.keys(profile) as Array<keyof T>) {
    const masterVal = master[key];
    const profileVal = profile[key];
    if (typeof masterVal === "boolean" && typeof profileVal === "boolean") {
      result[key] = (masterVal && profileVal) as T[keyof T];
    }
  }
  return result;
}

function isValidScopeMode(val: unknown): val is LeadScopeMode {
  return val === "ASSIGNED" || val === "CREATED";
}

function isValidAccessLevel(val: unknown): val is LeadAccessLevel {
  return val === "SELF" || val === "TEAM" || val === "ALL";
}

/**
 * Normalizes an arbitrary JSON payload against a fallback PermissionMatrix
 * so missing or invalid keys safely fall back to defaults.
 */
export function normalizePermissionMatrix(
  raw: unknown,
  fallback: PermissionMatrix
): PermissionMatrix {
  const src = isRecord(raw) ? raw : {};
  const rawLeads = isRecord(src.leads) ? src.leads : {};

  return {
    leads: {
      enabled:
        typeof rawLeads.enabled === "boolean"
          ? rawLeads.enabled
          : fallback.leads.enabled,
      scopeMode: isValidScopeMode(rawLeads.scopeMode)
        ? rawLeads.scopeMode
        : fallback.leads.scopeMode,
      accessLevel: isValidAccessLevel(rawLeads.accessLevel)
        ? rawLeads.accessLevel
        : fallback.leads.accessLevel,
      sections: mergeBooleans(rawLeads.sections, fallback.leads.sections),
    },
    trial: mergeBooleans(src.trial, fallback.trial),
    payment: mergeBooleans(src.payment, fallback.payment),
    invoice: mergeBooleans(src.invoice, fallback.invoice),
    leadUpdate: mergeBooleans(src.leadUpdate, fallback.leadUpdate),
    leadUpload: mergeBooleans(src.leadUpload, fallback.leadUpload),
    leadOperation: mergeBooleans(src.leadOperation, fallback.leadOperation),
    compliance: mergeBooleans(src.compliance, fallback.compliance),
    sms: mergeBooleans(src.sms, fallback.sms),
    email: mergeBooleans(src.email, fallback.email),
    callingReport: mergeBooleans(src.callingReport, fallback.callingReport),
    tips: mergeBooleans(src.tips, fallback.tips),
    report: mergeBooleans(src.report, fallback.report),
    communication: mergeBooleans(src.communication, fallback.communication),
    settings: mergeBooleans(src.settings, fallback.settings),
  };
}

/**
 * Parses stored SystemSetting JSON string into a normalized PermissionMatrix.
 */
export function parsePermissionMatrixJson(
  rawJson: string | null | undefined,
  fallback: PermissionMatrix
): { matrix: PermissionMatrix; valid: boolean } {
  if (!rawJson) {
    return { matrix: fallback, valid: false };
  }
  try {
    const parsed: unknown = JSON.parse(rawJson);
    if (!isRecord(parsed)) {
      return { matrix: fallback, valid: false };
    }
    return { matrix: normalizePermissionMatrix(parsed, fallback), valid: true };
  } catch {
    return { matrix: fallback, valid: false };
  }
}

/**
 * Computes effective permissions as `Master && Profile`,
 * capping `leads.accessLevel` by Master's `SELF < TEAM < ALL`.
 */
export function computeEffectivePermissions(
  master: PermissionMatrix,
  profile: PermissionMatrix
): PermissionMatrix {
  const effectiveAccessLevel: LeadAccessLevel =
    ACCESS_LEVEL_RANK[profile.leads.accessLevel] <=
    ACCESS_LEVEL_RANK[master.leads.accessLevel]
      ? profile.leads.accessLevel
      : master.leads.accessLevel;

  return {
    leads: {
      enabled: master.leads.enabled && profile.leads.enabled,
      scopeMode: profile.leads.scopeMode,
      accessLevel: effectiveAccessLevel,
      sections: andBooleans(master.leads.sections, profile.leads.sections),
    },
    trial: andBooleans(master.trial, profile.trial),
    payment: andBooleans(master.payment, profile.payment),
    invoice: andBooleans(master.invoice, profile.invoice),
    leadUpdate: andBooleans(master.leadUpdate, profile.leadUpdate),
    leadUpload: andBooleans(master.leadUpload, profile.leadUpload),
    leadOperation: andBooleans(master.leadOperation, profile.leadOperation),
    compliance: andBooleans(master.compliance, profile.compliance),
    sms: andBooleans(master.sms, profile.sms),
    email: andBooleans(master.email, profile.email),
    callingReport: andBooleans(master.callingReport, profile.callingReport),
    tips: andBooleans(master.tips, profile.tips),
    report: andBooleans(master.report, profile.report),
    communication: andBooleans(master.communication, profile.communication),
    settings: andBooleans(master.settings, profile.settings),
  };
}

/**
 * Reads the persisted Master permission matrix (falling back to defaults if not yet saved).
 */
export async function readMasterPermissions(): Promise<PermissionMatrix> {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: MASTER_PERMISSIONS_KEY },
    select: { value: true },
  });

  return parsePermissionMatrixJson(
    setting?.value,
    getDefaultMasterPermissions()
  ).matrix;
}

/**
 * Reads a specific EmployeeProfile's saved permission matrix and whether custom rules exist.
 */
export async function readProfilePermissions(
  employeeProfileId: string
): Promise<{
  permissions: PermissionMatrix;
  hasCustomPermissions: boolean;
}> {
  const setting = await prisma.systemSetting.findUnique({
    where: { key: getProfilePermissionsKey(employeeProfileId) },
    select: { value: true },
  });

  const parsed = parsePermissionMatrixJson(
    setting?.value,
    getDefaultProfilePermissions()
  );

  return {
    permissions: parsed.matrix,
    hasCustomPermissions: parsed.valid,
  };
}

/**
 * Resolves the effective permission breakdown for a given user ID.
 * When `hasCustomPermissions` is false, `useRoleFallback` is true so existing
 * role-based CRM behavior remains untouched until Admin saves profile rules.
 */
export async function resolveEffectivePermissionsForUser(
  userId: string
): Promise<EffectivePermissionsResult | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      deletedAt: true,
      employeeProfileId: true,
      employeeProfile: {
        select: { id: true, name: true },
      },
    },
  });

  if (!user || user.deletedAt) {
    return null;
  }

  const master = await readMasterPermissions();

  if (!user.employeeProfileId) {
    const defaultProfile = getDefaultProfilePermissions();
    return {
      master,
      profile: defaultProfile,
      effective: defaultProfile,
      hasCustomPermissions: false,
      useRoleFallback: true,
      employeeProfileId: null,
      profileName: null,
    };
  }

  const { permissions: profile, hasCustomPermissions } =
    await readProfilePermissions(user.employeeProfileId);

  return {
    master,
    profile,
    effective: computeEffectivePermissions(master, profile),
    hasCustomPermissions,
    useRoleFallback: !hasCustomPermissions,
    employeeProfileId: user.employeeProfileId,
    profileName: user.employeeProfile?.name ?? null,
  };
}

/**
 * Cached per-request permission context for any authenticated user.
 * - ADMIN always bypasses permission restrictions (`bypassAll: true`).
 * - When a non-admin user's profile has no custom permissions, `useRoleFallback: true`
 *   preserves 100% of existing role-based CRM behavior.
 */
export const getUserPermissionContext = cache(
  async (userId: string, role: Role): Promise<UserPermissionContext> => {
    const defaultMaster = getDefaultMasterPermissions();
    if (role === "ADMIN") {
      return {
        bypassAll: true,
        useRoleFallback: true,
        hasCustomPermissions: false,
        master: defaultMaster,
        effective: defaultMaster,
      };
    }

    const resolved = await resolveEffectivePermissionsForUser(userId);
    const master = resolved?.master ?? (await readMasterPermissions());

    if (!resolved || resolved.useRoleFallback) {
      // Role-fallback baseline: all capabilities enabled, restrictive masking flags off,
      // capped by global Master permissions so Master disables apply globally.
      const roleBaseline: PermissionMatrix = {
        ...defaultMaster,
        leads: {
          ...defaultMaster.leads,
          sections: {
            ...defaultMaster.leads.sections,
            hideMobile: false,
            hideTimeline: false,
          },
        },
      };

      return {
        bypassAll: false,
        useRoleFallback: true,
        hasCustomPermissions: false,
        master,
        effective: computeEffectivePermissions(master, roleBaseline),
      };
    }

    return {
      bypassAll: false,
      useRoleFallback: false,
      hasCustomPermissions: true,
      master,
      effective: resolved.effective,
    };
  }
);

/**
 * Builds a Prisma LeadWhereInput when custom profile permissions are active,
 * or blocks leads when Master globally disables `leads.enabled`.
 * Returns `null` when `bypassAll` is true, or when `useRoleFallback` is true
 * and Master allows `leads.enabled`, preserving existing role-based scope queries.
 */
export async function buildCustomLeadScopeWhere(
  userId: string,
  ctx: UserPermissionContext
): Promise<Prisma.LeadWhereInput | null> {
  if (ctx.bypassAll) {
    return null;
  }

  if (!ctx.effective.leads.enabled) {
    return { id: "__PERMISSION_DENIED__" };
  }

  if (ctx.useRoleFallback) {
    return null;
  }

  const field =
    ctx.effective.leads.scopeMode === "CREATED" ? "createdById" : "allotToId";
  const level = ctx.effective.leads.accessLevel;

  if (level === "ALL") {
    return {};
  }

  if (level === "SELF") {
    return { [field]: userId };
  }

  // TEAM access: user + subordinates + members of teams led or joined
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      teamId: true,
      ledTeams: { select: { id: true } },
    },
  });

  const relevantTeamIds = Array.from(
    new Set([
      ...(user?.ledTeams.map((t) => t.id) ?? []),
      ...(user?.teamId ? [user.teamId] : []),
    ])
  );

  const teamUsers = await prisma.user.findMany({
    where: {
      OR: [
        { managerId: userId },
        ...(relevantTeamIds.length > 0
          ? [{ teamId: { in: relevantTeamIds } }]
          : []),
      ],
    },
    select: { id: true },
  });

  const allowedIds = Array.from(
    new Set([userId, ...teamUsers.map((u) => u.id)])
  );

  return { [field]: { in: allowedIds } };
}

/**
 * Server Component route guard: redirects to `redirectTo` if the user's
 * custom profile permissions explicitly disable the required capability.
 */
export async function assertPagePermission(
  userId: string,
  role: Role,
  predicate: (effective: PermissionMatrix) => boolean,
  redirectTo: string
): Promise<void> {
  const ctx = await getUserPermissionContext(userId, role);
  if (!ctx.bypassAll && !predicate(ctx.effective)) {
    redirect(redirectTo);
  }
}
