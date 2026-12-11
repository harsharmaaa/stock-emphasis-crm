"use server";

import { revalidatePath } from "next/cache";
import { requireAdminSession } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";
import { logActivity } from "@/src/lib/activity-logger";
import type {
  ProductGroupItemDTO,
  ProductGroupMutationInput,
  ProductOptionDTO,
} from "./types";

function serializeProductGroup(group: {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdBy?: { name: string } | null;
  createdAt: Date;
  updatedAt: Date;
  items: {
    product: {
      id: string;
      name: string;
      isActive: boolean;
    };
  }[];
}): ProductGroupItemDTO {
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    isActive: group.isActive,
    products: group.items.map((item) => ({
      id: item.product.id,
      name: item.product.name,
      isActive: item.product.isActive,
    })),
    createdByName: group.createdBy?.name || "Admin",
    createdAt: group.createdAt.toISOString(),
    updatedAt: group.updatedAt.toISOString(),
  };
}

/**
 * Fetch all product groups with their linked products, plus available product options.
 * Restricted to Admin users.
 */
export async function getProductGroupsAction(): Promise<{
  success: boolean;
  groups?: ProductGroupItemDTO[];
  products?: ProductOptionDTO[];
  error?: string;
}> {
  try {
    await requireAdminSession({ redirect: false });

    const [rawGroups, rawProducts] = await Promise.all([
      prisma.productGroup.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          createdBy: { select: { name: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  isActive: true,
                },
              },
            },
            orderBy: {
              product: { name: "asc" },
            },
          },
        },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          isActive: true,
        },
      }),
    ]);

    return {
      success: true,
      groups: rawGroups.map(serializeProductGroup),
      products: rawProducts,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load product groups.";
    return { success: false, error: message };
  }
}

/**
 * Create a new ProductGroup with its ProductGroupItem links.
 */
export async function createProductGroupAction(
  input: ProductGroupMutationInput
): Promise<{
  success: boolean;
  group?: ProductGroupItemDTO;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    const trimmedName = (input.name || "").trim();
    if (!trimmedName || trimmedName.length < 2) {
      return {
        success: false,
        error: "Group Name is required (minimum 2 characters).",
      };
    }

    const existing = await prisma.productGroup.findFirst({
      where: {
        name: { equals: trimmedName, mode: "insensitive" },
      },
    });

    if (existing) {
      return {
        success: false,
        error: `A product group named "${existing.name}" already exists.`,
      };
    }

    const uniqueProductIds = Array.from(
      new Set((input.productIds || []).filter(Boolean))
    );
    const trimmedDescription = input.description?.trim() || null;

    const created = await prisma.$transaction(async (tx) => {
      return tx.productGroup.create({
        data: {
          name: trimmedName,
          description: trimmedDescription,
          isActive: true,
          createdById: admin.id,
          items:
            uniqueProductIds.length > 0
              ? {
                  create: uniqueProductIds.map((productId) => ({ productId })),
                }
              : undefined,
        },
        include: {
          createdBy: { select: { name: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  isActive: true,
                },
              },
            },
            orderBy: {
              product: { name: "asc" },
            },
          },
        },
      });
    });

    await logActivity({
      action: "PRODUCT_GROUP_CREATED",
      details: `Created product group "${created.name}" with ${uniqueProductIds.length} product(s).`,
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/product-groups");

    return {
      success: true,
      group: serializeProductGroup(created),
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to create product group.";
    return { success: false, error: message };
  }
}

/**
 * Update an existing ProductGroup and sync its ProductGroupItem links.
 */
export async function updateProductGroupAction(
  id: string,
  input: ProductGroupMutationInput
): Promise<{
  success: boolean;
  group?: ProductGroupItemDTO;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    const trimmedName = (input.name || "").trim();
    if (!trimmedName || trimmedName.length < 2) {
      return {
        success: false,
        error: "Group Name is required (minimum 2 characters).",
      };
    }

    const current = await prisma.productGroup.findUnique({ where: { id } });
    if (!current) {
      return { success: false, error: "Product group not found." };
    }

    const duplicate = await prisma.productGroup.findFirst({
      where: {
        id: { not: id },
        name: { equals: trimmedName, mode: "insensitive" },
      },
    });

    if (duplicate) {
      return {
        success: false,
        error: `Another product group named "${duplicate.name}" already exists.`,
      };
    }

    const uniqueProductIds = Array.from(
      new Set((input.productIds || []).filter(Boolean))
    );
    const trimmedDescription = input.description?.trim() || null;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.productGroupItem.deleteMany({
        where: { groupId: id },
      });

      return tx.productGroup.update({
        where: { id },
        data: {
          name: trimmedName,
          description: trimmedDescription,
          items:
            uniqueProductIds.length > 0
              ? {
                  create: uniqueProductIds.map((productId) => ({ productId })),
                }
              : undefined,
        },
        include: {
          createdBy: { select: { name: true } },
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  isActive: true,
                },
              },
            },
            orderBy: {
              product: { name: "asc" },
            },
          },
        },
      });
    });

    await logActivity({
      action: "PRODUCT_GROUP_UPDATED",
      details: `Updated product group "${updated.name}" (${uniqueProductIds.length} product(s)).`,
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/product-groups");

    return {
      success: true,
      group: serializeProductGroup(updated),
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to update product group.";
    return { success: false, error: message };
  }
}

/**
 * Delete a ProductGroup (cascade deletes ProductGroupItem rows).
 */
export async function deleteProductGroupAction(id: string): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    const admin = await requireAdminSession({ redirect: false });

    const existing = await prisma.productGroup.findUnique({ where: { id } });
    if (!existing) {
      return { success: false, error: "Product group not found." };
    }

    await prisma.productGroup.delete({ where: { id } });

    await logActivity({
      action: "PRODUCT_GROUP_DELETED",
      details: `Deleted product group "${existing.name}".`,
      actorId: admin.id,
    });

    revalidatePath("/admin/settings/product-groups");

    return { success: true };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to delete product group.";
    return { success: false, error: message };
  }
}
