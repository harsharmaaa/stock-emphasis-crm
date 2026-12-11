"use server";

import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";
import { logActivity } from "@/src/lib/activity-logger";
import type { TemplateItemDTO, TemplateMutationInput } from "./types";

function serializeTemplate(t: {
  id: string;
  title: string;
  type: string;
  body: string;
  dltTemplateId: string | null;
  mailFrom: string | null;
  attachmentUrl: string | null;
  isActive: boolean;
  createdBy?: { name: string } | null;
  createdAt: Date;
  updatedAt: Date;
}): TemplateItemDTO {
  return {
    id: t.id,
    title: t.title,
    type: t.type,
    body: t.body,
    dltTemplateId: t.dltTemplateId,
    mailFrom: t.mailFrom,
    attachmentUrl: t.attachmentUrl,
    isActive: t.isActive,
    createdByName: t.createdBy?.name || "Admin",
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

/**
 * Fetch all templates for Admin management.
 */
export async function getTemplatesAction(): Promise<{
  success: boolean;
  templates?: TemplateItemDTO[];
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    const raw = await prisma.template.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        createdBy: { select: { name: true } },
      },
    });

    return {
      success: true,
      templates: raw.map(serializeTemplate),
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load templates.";
    return { success: false, error: message };
  }
}

/**
 * Create a new Template.
 */
export async function createTemplateAction(
  input: TemplateMutationInput
): Promise<{
  success: boolean;
  template?: TemplateItemDTO;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    const trimmedTitle = (input.title || "").trim();
    const trimmedType = (input.type || "").trim().toUpperCase();
    const trimmedBody = (input.body || "").trim();

    if (!trimmedTitle || trimmedTitle.length < 2) {
      return {
        success: false,
        error: "Template Title is required (minimum 2 characters).",
      };
    }
    if (!trimmedType) {
      return { success: false, error: "Template Type is required." };
    }
    if (!trimmedBody) {
      return { success: false, error: "Template Body is required." };
    }

    const existing = await prisma.template.findFirst({
      where: {
        title: { equals: trimmedTitle, mode: "insensitive" },
      },
    });

    if (existing) {
      return {
        success: false,
        error: `A template titled "${existing.title}" already exists.`,
      };
    }

    const created = await prisma.template.create({
      data: {
        title: trimmedTitle,
        type: trimmedType,
        body: trimmedBody,
        dltTemplateId: input.dltTemplateId?.trim() || null,
        mailFrom: input.mailFrom?.trim() || null,
        attachmentUrl: input.attachmentUrl?.trim() || null,
        isActive: true,
        createdById: admin.id,
      },
      include: {
        createdBy: { select: { name: true } },
      },
    });

    await logActivity({
      action: "TEMPLATE_CREATED",
      details: `Created ${created.type} template "${created.title}".`,
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/templates");

    return {
      success: true,
      template: serializeTemplate(created),
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create template.";
    return { success: false, error: message };
  }
}

/**
 * Update an existing Template.
 */
export async function updateTemplateAction(
  id: string,
  input: TemplateMutationInput
): Promise<{
  success: boolean;
  template?: TemplateItemDTO;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    const trimmedTitle = (input.title || "").trim();
    const trimmedType = (input.type || "").trim().toUpperCase();
    const trimmedBody = (input.body || "").trim();

    if (!trimmedTitle || trimmedTitle.length < 2) {
      return {
        success: false,
        error: "Template Title is required (minimum 2 characters).",
      };
    }
    if (!trimmedType) {
      return { success: false, error: "Template Type is required." };
    }
    if (!trimmedBody) {
      return { success: false, error: "Template Body is required." };
    }

    const current = await prisma.template.findUnique({ where: { id } });
    if (!current) {
      return { success: false, error: "Template not found." };
    }

    const duplicate = await prisma.template.findFirst({
      where: {
        id: { not: id },
        title: { equals: trimmedTitle, mode: "insensitive" },
      },
    });

    if (duplicate) {
      return {
        success: false,
        error: `Another template titled "${duplicate.title}" already exists.`,
      };
    }

    const updated = await prisma.template.update({
      where: { id },
      data: {
        title: trimmedTitle,
        type: trimmedType,
        body: trimmedBody,
        dltTemplateId: input.dltTemplateId?.trim() || null,
        mailFrom: input.mailFrom?.trim() || null,
        attachmentUrl: input.attachmentUrl?.trim() || null,
      },
      include: {
        createdBy: { select: { name: true } },
      },
    });

    await logActivity({
      action: "TEMPLATE_UPDATED",
      details: `Updated ${updated.type} template "${updated.title}".`,
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/templates");

    return {
      success: true,
      template: serializeTemplate(updated),
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update template.";
    return { success: false, error: message };
  }
}

/**
 * Delete a Template record.
 */
export async function deleteTemplateAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    const existing = await prisma.template.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Template not found." };
    }

    await prisma.template.delete({ where: { id } });

    await logActivity({
      action: "TEMPLATE_DELETED",
      details: `Deleted ${existing.type} template "${existing.title}".`,
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/templates");

    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to delete template.";
    return { success: false, error: message };
  }
}
