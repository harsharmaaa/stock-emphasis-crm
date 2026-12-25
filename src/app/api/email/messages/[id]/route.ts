import { NextRequest, NextResponse } from "next/server";
import { requireActiveEmailUser, assertNotImpersonatingApi } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireActiveEmailUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { user } = authResult;
  const impersonationErr = await assertNotImpersonatingApi(user.role);
  if (impersonationErr) {
    return NextResponse.json({ error: impersonationErr }, { status: 403 });
  }
  const { id } = await context.params;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (typeof payload !== "object" || payload === null) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const raw = payload as {
    isRead?: unknown;
    folderId?: unknown;
    moveToTrash?: unknown;
  };

  const existing = await prisma.internalEmailRecipient.findFirst({
    where: {
      id,
      userId: user.id,
    },
    select: { id: true, isDeleted: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Email message not found." },
      { status: 404 }
    );
  }

  const updateData: {
    isRead?: boolean;
    readAt?: Date | null;
    folderId?: string | null;
    isDeleted?: boolean;
  } = {};

  if (typeof raw.isRead === "boolean") {
    updateData.isRead = raw.isRead;
    updateData.readAt = raw.isRead ? new Date() : null;
  }

  if (raw.folderId === null) {
    updateData.folderId = null;
  } else if (typeof raw.folderId === "string" && raw.folderId.trim().length > 0) {
    const folder = await prisma.internalEmailFolder.findFirst({
      where: {
        id: raw.folderId.trim(),
        userId: user.id,
      },
      select: { id: true },
    });
    if (!folder) {
      return NextResponse.json(
        { error: "Target folder not found." },
        { status: 404 }
      );
    }
    updateData.folderId = folder.id;
  }

  if (typeof raw.moveToTrash === "boolean") {
    updateData.isDeleted = raw.moveToTrash;
  }

  const updated = await prisma.internalEmailRecipient.update({
    where: { id: existing.id },
    data: updateData,
    select: {
      id: true,
      isRead: true,
      readAt: true,
      folderId: true,
      isDeleted: true,
    },
  });

  return NextResponse.json({
    success: true,
    recipient: {
      ...updated,
      readAt: updated.readAt ? updated.readAt.toISOString() : null,
    },
  });
}
