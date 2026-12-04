"use server";

import { revalidatePath } from "next/cache";
import { requireAdminSession, handleActionError } from "@/src/lib/auth-guard";
import { logActivity } from "@/src/lib/activity-logger";
import { prisma } from "@/src/lib/prisma";
import {
  getDefaultMasterPermissions,
  getDefaultProfilePermissions,
} from "./defaults";
import {
  MASTER_PERMISSIONS_KEY,
  PERMISSION_SETTING_CATEGORY,
  PROFILE_PERMISSIONS_PREFIX,
  getProfilePermissionsKey,
  normalizePermissionMatrix,
  readMasterPermissions,
  readProfilePermissions,
  resolveEffectivePermissionsForUser,
} from "./server";
import type {
  EffectivePermissionsResult,
  PermissionEmployeeOption,
  PermissionMatrix,
  PermissionProfileOption,
} from "./types";

/**
 * Fetches the global Master permission matrix.
 */
export async function getMasterPermissionsAction(): Promise<{
  success: boolean;
  permissions?: PermissionMatrix;
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });
    const permissions = await readMasterPermissions();
    return { success: true, permissions };
  } catch (err) {
    return handleActionError(err, "Failed to load master permissions.");
  }
}

/**
 * Persists the global Master permission matrix in SystemSetting.
 */
export async function saveMasterPermissionsAction(
  matrix: PermissionMatrix
): Promise<{
  success: boolean;
  permissions?: PermissionMatrix;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });
    const normalized = normalizePermissionMatrix(
      matrix,
      getDefaultMasterPermissions()
    );

    await prisma.systemSetting.upsert({
      where: { key: MASTER_PERMISSIONS_KEY },
      update: {
        value: JSON.stringify(normalized),
        category: PERMISSION_SETTING_CATEGORY,
      },
      create: {
        key: MASTER_PERMISSIONS_KEY,
        value: JSON.stringify(normalized),
        category: PERMISSION_SETTING_CATEGORY,
        description: "Global Master Permission Matrix",
      },
    });

    await logActivity({
      action: "MASTER_PERMISSIONS_UPDATED",
      details: "Updated global Master permission matrix.",
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/permissions");
    revalidatePath("/admin/settings");
    revalidatePath("/manager", "layout");
    revalidatePath("/employee", "layout");

    return { success: true, permissions: normalized };
  } catch (err) {
    return handleActionError(err, "Failed to save master permissions.");
  }
}

/**
 * Lists all active EmployeeProfile options along with whether each profile has custom permissions saved.
 */
export async function getPermissionProfilesAction(): Promise<{
  success: boolean;
  profiles?: PermissionProfileOption[];
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    const [rawProfiles, savedSettings] = await Promise.all([
      prisma.employeeProfile.findMany({
        where: { isActive: true },
        orderBy: [{ department: { name: "asc" } }, { name: "asc" }],
        select: {
          id: true,
          name: true,
          departmentId: true,
          isActive: true,
          department: { select: { name: true } },
        },
      }),
      prisma.systemSetting.findMany({
        where: {
          key: { startsWith: PROFILE_PERMISSIONS_PREFIX },
        },
        select: { key: true },
      }),
    ]);

    const configuredKeys = new Set(savedSettings.map((s) => s.key));

    const profiles: PermissionProfileOption[] = rawProfiles.map((p) => ({
      id: p.id,
      name: p.name,
      departmentId: p.departmentId,
      departmentName: p.department.name,
      isActive: p.isActive,
      hasCustomPermissions: configuredKeys.has(getProfilePermissionsKey(p.id)),
    }));

    return { success: true, profiles };
  } catch (err) {
    return handleActionError(err, "Failed to load employee profiles.");
  }
}

/**
 * Fetches a specific EmployeeProfile's saved permissions and custom-configuration flag.
 */
export async function getProfilePermissionsAction(
  employeeProfileId: string
): Promise<{
  success: boolean;
  permissions?: PermissionMatrix;
  hasCustomPermissions?: boolean;
  profileName?: string;
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    if (!employeeProfileId?.trim()) {
      return { success: false, error: "Employee profile ID is required." };
    }

    const profile = await prisma.employeeProfile.findUnique({
      where: { id: employeeProfileId },
      select: { id: true, name: true },
    });

    if (!profile) {
      return { success: false, error: "Employee profile not found." };
    }

    const { permissions, hasCustomPermissions } =
      await readProfilePermissions(employeeProfileId);

    return {
      success: true,
      permissions,
      hasCustomPermissions,
      profileName: profile.name,
    };
  } catch (err) {
    return handleActionError(err, "Failed to load profile permissions.");
  }
}

/**
 * Persists custom permissions for a specific EmployeeProfile in SystemSetting.
 */
export async function saveProfilePermissionsAction(
  employeeProfileId: string,
  matrix: PermissionMatrix
): Promise<{
  success: boolean;
  permissions?: PermissionMatrix;
  hasCustomPermissions?: boolean;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    if (!employeeProfileId?.trim()) {
      return { success: false, error: "Employee profile ID is required." };
    }

    const profile = await prisma.employeeProfile.findUnique({
      where: { id: employeeProfileId },
      select: { id: true, name: true },
    });

    if (!profile) {
      return { success: false, error: "Employee profile not found." };
    }

    const normalized = normalizePermissionMatrix(
      matrix,
      getDefaultProfilePermissions()
    );
    const key = getProfilePermissionsKey(employeeProfileId);

    await prisma.systemSetting.upsert({
      where: { key },
      update: {
        value: JSON.stringify(normalized),
        category: PERMISSION_SETTING_CATEGORY,
      },
      create: {
        key,
        value: JSON.stringify(normalized),
        category: PERMISSION_SETTING_CATEGORY,
        description: `Permission matrix for profile ${profile.name}`,
      },
    });

    await logActivity({
      action: "PROFILE_PERMISSIONS_UPDATED",
      details: `Updated permissions for profile '${profile.name}' (${profile.id}).`,
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/permissions");
    revalidatePath("/admin/settings");
    revalidatePath("/manager", "layout");
    revalidatePath("/employee", "layout");

    return {
      success: true,
      permissions: normalized,
      hasCustomPermissions: true,
    };
  } catch (err) {
    return handleActionError(err, "Failed to save profile permissions.");
  }
}

/**
 * Lists all active non-deleted users for the Employee effective-permissions inspector.
 */
export async function getPermissionEmployeesAction(): Promise<{
  success: boolean;
  employees?: PermissionEmployeeOption[];
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
      },
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        employeeProfileId: true,
        employeeProfile: { select: { name: true } },
        department: { select: { name: true } },
      },
    });

    const employees: PermissionEmployeeOption[] = users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      employeeProfileId: u.employeeProfileId,
      profileName: u.employeeProfile?.name ?? null,
      departmentName: u.department?.name ?? null,
    }));

    return { success: true, employees };
  } catch (err) {
    return handleActionError(err, "Failed to load employees.");
  }
}

/**
 * Returns the read-only effective permission breakdown (master, profile, effective,
 * hasCustomPermissions, useRoleFallback) for a specific employee.
 */
export async function getEmployeeEffectivePermissionsAction(
  userId: string
): Promise<{
  success: boolean;
  result?: EffectivePermissionsResult;
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    if (!userId?.trim()) {
      return { success: false, error: "User ID is required." };
    }

    const result = await resolveEffectivePermissionsForUser(userId);
    if (!result) {
      return { success: false, error: "Employee not found." };
    }

    return { success: true, result };
  } catch (err) {
    return handleActionError(
      err,
      "Failed to resolve employee effective permissions."
    );
  }
}
