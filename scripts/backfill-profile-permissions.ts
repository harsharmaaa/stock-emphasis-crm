/**
 * One-time idempotent backfill script to seed existing active EmployeeProfiles
 * with explicit `PROFILE_PERMISSIONS_<id>` rows matching their pre-rollout
 * Master-capped effective permissions before enforcing deny-by-default.
 *
 * Usage:
 *   Dry-run (default, no DB writes): npx tsx scripts/backfill-profile-permissions.ts
 *   Apply writes:                    npx tsx scripts/backfill-profile-permissions.ts --apply
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { getDefaultMasterPermissions } from "../src/features/permissions/defaults";
import {
  MASTER_PERMISSIONS_KEY,
  PERMISSION_SETTING_CATEGORY,
  PROFILE_PERMISSIONS_PREFIX,
  computeEffectivePermissions,
  getProfilePermissionsKey,
  parsePermissionMatrixJson,
} from "../src/features/permissions/server";
import type { PermissionMatrix } from "../src/features/permissions/types";

async function main() {
  const shouldApply = process.argv.includes("--apply");
  console.log(
    `[backfill-profile-permissions] Mode: ${shouldApply ? "APPLY (writes enabled)" : "DRY-RUN (read-only)"}`
  );

  const defaultMaster = getDefaultMasterPermissions();
  const masterSetting = await prisma.systemSetting.findUnique({
    where: { key: MASTER_PERMISSIONS_KEY },
    select: { value: true },
  });
  const master = parsePermissionMatrixJson(
    masterSetting?.value,
    defaultMaster
  ).matrix;

  // Pre-rollout baseline: all Master-enabled capabilities on, strict SELF/ASSIGNED lead scope, restrictive masking flags off.
  const preRolloutBaseline: PermissionMatrix = {
    ...defaultMaster,
    leads: {
      ...defaultMaster.leads,
      scopeMode: "ASSIGNED",
      accessLevel: "SELF",
      sections: {
        ...defaultMaster.leads.sections,
        hideMobile: false,
        hideTimeline: false,
      },
    },
  };
  const seededMatrix = computeEffectivePermissions(master, preRolloutBaseline);

  const [activeProfiles, existingSettings] = await Promise.all([
    prisma.employeeProfile.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.systemSetting.findMany({
      where: { key: { startsWith: PROFILE_PERMISSIONS_PREFIX } },
      select: { key: true },
    }),
  ]);

  const existingKeys = new Set(existingSettings.map((s) => s.key));
  const pendingProfiles = activeProfiles.filter(
    (p) => !existingKeys.has(getProfilePermissionsKey(p.id))
  );

  console.log(
    `[backfill-profile-permissions] Active profiles: ${activeProfiles.length}, Already configured: ${
      activeProfiles.length - pendingProfiles.length
    }, Pending backfill: ${pendingProfiles.length}`
  );

  if (pendingProfiles.length === 0) {
    console.log("[backfill-profile-permissions] Nothing to backfill.");
    return;
  }

  for (const profile of pendingProfiles) {
    console.log(
      `  - ${shouldApply ? "SEEDING" : "WOULD SEED"} ${profile.name} (${getProfilePermissionsKey(profile.id)})`
    );
  }

  if (!shouldApply) {
    console.log(
      "[backfill-profile-permissions] Dry-run complete. Re-run with --apply to write."
    );
    return;
  }

  await prisma.$transaction(
    pendingProfiles.map((profile) =>
      prisma.systemSetting.upsert({
        where: { key: getProfilePermissionsKey(profile.id) },
        update: {},
        create: {
          key: getProfilePermissionsKey(profile.id),
          value: JSON.stringify(seededMatrix),
          category: PERMISSION_SETTING_CATEGORY,
          description: `Backfilled permissions for profile ${profile.name}`,
        },
      })
    )
  );

  console.log(
    `[backfill-profile-permissions] Successfully backfilled ${pendingProfiles.length} profile(s).`
  );
}

main()
  .catch((err) => {
    console.error("[backfill-profile-permissions] Failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
