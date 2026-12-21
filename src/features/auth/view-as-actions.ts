"use server";

import { revalidatePath } from "next/cache";
import { requireAdminSession, handleActionError } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";
import { logActivity } from "@/src/lib/activity-logger";
import { setViewAsCookie, clearViewAsCookie } from "@/src/lib/view-as";

export interface ViewAsUserOption {
  id: string;
  name: string;
  email: string;
  role: "MANAGER" | "EMPLOYEE";
  teamLabel: string | null;
}

export async function listViewAsUsersAction(): Promise<{
  success: boolean;
  users?: ViewAsUserOption[];
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    const rows = await prisma.user.findMany({
      where: {
        role: { in: ["MANAGER", "EMPLOYEE"] },
        isActive: true,
        deletedAt: null,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: { select: { name: true } },
        team: { select: { name: true } },
      },
      orderBy: [{ role: "asc" }, { name: "asc" }],
    });

    const users: ViewAsUserOption[] = rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role === "MANAGER" ? "MANAGER" : "EMPLOYEE",
      teamLabel: u.team?.name || u.department?.name || null,
    }));

    return { success: true, users };
  } catch (err) {
    return handleActionError(err, "Failed to load users for View As.");
  }
}

export async function startViewAsAction(targetUserId: string): Promise<{
  success: boolean;
  route?: "/manager" | "/employee";
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    const trimmedId = typeof targetUserId === "string" ? targetUserId.trim() : "";
    if (!trimmedId) {
      return { success: false, error: "Target user ID is required." };
    }

    const target = await prisma.user.findUnique({
      where: { id: trimmedId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        deletedAt: true,
      },
    });

    if (
      !target ||
      !target.isActive ||
      target.deletedAt ||
      (target.role !== "MANAGER" && target.role !== "EMPLOYEE")
    ) {
      return {
        success: false,
        error: "Target user must be an active Manager or Employee.",
      };
    }

    const ok = await setViewAsCookie(target.id);
    if (!ok) {
      return {
        success: false,
        error: "Server signing secret is not configured.",
      };
    }

    try {
      await logActivity({
        action: "VIEW_AS_STARTED",
        details: `Admin ${admin.name} started Read-Only View As for ${target.name} (${target.role})`,
        actorId: admin.id,
        targetUserId: target.id,
      });
    } catch {
      // Non-blocking audit log
    }

    const route = target.role === "MANAGER" ? "/manager" : "/employee";
    revalidatePath(route);
    return { success: true, route };
  } catch (err) {
    return handleActionError(err, "Failed to start View As.");
  }
}

export async function stopViewAsAction(): Promise<{
  success: boolean;
  route: "/admin";
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });
    await clearViewAsCookie();

    try {
      await logActivity({
        action: "VIEW_AS_EXITED",
        details: `Admin ${admin.name} exited Read-Only View As`,
        actorId: admin.id,
      });
    } catch {
      // Non-blocking audit log
    }

    revalidatePath("/manager");
    revalidatePath("/employee");
    revalidatePath("/admin");

    return { success: true, route: "/admin" };
  } catch (err) {
    return {
      success: false,
      route: "/admin",
      error: err instanceof Error ? err.message : "Unauthorized.",
    };
  }
}
