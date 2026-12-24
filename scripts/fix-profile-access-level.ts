/**
 * One-time idempotent fix script to clamp `PROFILE_PERMISSIONS_*` rows in `SystemSetting`
 * where `leads.accessLevel === "ALL"` down to `"SELF"`, leaving all other flags untouched.
 *
 * Usage:
 *   Dry-run (default, no DB writes): npx tsx scripts/fix-profile-access-level.ts
 *   Apply writes:                    npx tsx scripts/fix-profile-access-level.ts --apply
 */
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { PROFILE_PERMISSIONS_PREFIX } from "../src/features/permissions/server";

async function main() {
  const shouldApply = process.argv.includes("--apply");
  console.log(
    `[fix-profile-access-level] Mode: ${shouldApply ? "APPLY (writes enabled)" : "DRY-RUN (read-only)"}`
  );

  const settings = await prisma.systemSetting.findMany({
    where: { key: { startsWith: PROFILE_PERMISSIONS_PREFIX } },
    select: { key: true, value: true },
    orderBy: { key: "asc" },
  });

  const updates: Array<{ key: string; nextValue: string }> = [];

  for (const row of settings) {
    try {
      const parsed = JSON.parse(row.value) as {
        leads?: { accessLevel?: string; [k: string]: unknown };
        [k: string]: unknown;
      };
      if (parsed?.leads?.accessLevel === "ALL") {
        const nextParsed = {
          ...parsed,
          leads: {
            ...parsed.leads,
            accessLevel: "SELF",
          },
        };
        updates.push({
          key: row.key,
          nextValue: JSON.stringify(nextParsed),
        });
      }
    } catch (err) {
      console.warn(`[fix-profile-access-level] Skipping invalid JSON in ${row.key}:`, err);
    }
  }

  console.log(
    `[fix-profile-access-level] Inspected: ${settings.length}, Need clamp ("ALL" -> "SELF"): ${updates.length}`
  );

  if (updates.length === 0) {
    console.log("[fix-profile-access-level] Nothing to update.");
    return;
  }

  for (const u of updates) {
    console.log(`  - ${shouldApply ? "UPDATING" : "WOULD UPDATE"} ${u.key} (leads.accessLevel: "ALL" -> "SELF")`);
  }

  if (!shouldApply) {
    console.log("[fix-profile-access-level] Dry-run complete. Re-run with --apply to write.");
    return;
  }

  await prisma.$transaction(
    updates.map((u) =>
      prisma.systemSetting.update({
        where: { key: u.key },
        data: { value: u.nextValue },
      })
    )
  );

  console.log(`[fix-profile-access-level] Successfully updated ${updates.length} profile setting(s).`);
}

main()
  .catch((err) => {
    console.error("[fix-profile-access-level] Failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
