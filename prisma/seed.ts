import { PrismaClient, Role } from "@prisma/client";
import { hash } from "bcryptjs";

const prisma = new PrismaClient();

interface SeedAccountConfig {
  role: Role;
  nameEnv: string;
  emailEnv: string;
  passwordEnv: string;
  defaultName: string;
}

const SEED_ACCOUNTS: SeedAccountConfig[] = [
  {
    role: "ADMIN",
    nameEnv: "TEST_ADMIN_NAME",
    emailEnv: "TEST_ADMIN_EMAIL",
    passwordEnv: "TEST_ADMIN_PASSWORD",
    defaultName: "Test Admin",
  },
  {
    role: "MANAGER",
    nameEnv: "TEST_MANAGER_NAME",
    emailEnv: "TEST_MANAGER_EMAIL",
    passwordEnv: "TEST_MANAGER_PASSWORD",
    defaultName: "Test Manager",
  },
  {
    role: "EMPLOYEE",
    nameEnv: "TEST_EMPLOYEE_NAME",
    emailEnv: "TEST_EMPLOYEE_EMAIL",
    passwordEnv: "TEST_EMPLOYEE_PASSWORD",
    defaultName: "Test Employee",
  },
];

async function seed() {
  if (process.env.NODE_ENV === "production") {
    console.log("[SEED] Skipping test-account seeding in production.");
    return;
  }

  console.log("[SEED] Checking environment variables for test accounts...");

  let createdOrVerifiedCount = 0;
  let skippedCount = 0;

  for (const account of SEED_ACCOUNTS) {
    const rawEmail = process.env[account.emailEnv]?.trim();
    const rawPassword = process.env[account.passwordEnv]?.trim();

    if (!rawEmail || !rawPassword) {
      console.log(
        `[SEED] SKIPPED: ${account.role} (${account.emailEnv} / ${account.passwordEnv} not configured).`
      );
      skippedCount++;
      continue;
    }

    const email = rawEmail.toLowerCase();
    const name = process.env[account.nameEnv]?.trim() || account.defaultName;

    // Hash password with bcryptjs (10 salt rounds)
    const passwordHash = await hash(rawPassword, 10);

    // Idempotent upsert: never overwrites existing live/user data
    await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        name,
        email,
        passwordHash,
        role: account.role,
        isActive: true,
      },
    });

    console.log(
      `[SEED] ENSURED: ${account.role} account ready for "${email}".`
    );
    createdOrVerifiedCount++;
  }

  console.log(
    `[SEED] Summary: ${createdOrVerifiedCount} ensured, ${skippedCount} skipped.`
  );
}

seed()
  .catch((err) => {
    console.error(
      "[SEED] Fatal error occurred during seeding:",
      err instanceof Error ? err.message : "Unknown error"
    );
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
