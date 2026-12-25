import { NextResponse } from "next/server";
import { requireActiveChatUser, assertNotImpersonatingApi } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

export async function POST(request: Request) {
  const authResult = await requireActiveChatUser();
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const targetUserId =
    typeof (body as { targetUserId?: unknown })?.targetUserId === "string"
      ? (body as { targetUserId: string }).targetUserId.trim()
      : "";

  if (!targetUserId || targetUserId === user.id) {
    return NextResponse.json(
      { error: "A valid teammate ID is required." },
      { status: 400 }
    );
  }

  const targetUser = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, isActive: true, deletedAt: true },
  });

  if (!targetUser || !targetUser.isActive || targetUser.deletedAt) {
    return NextResponse.json(
      { error: "Teammate not found or inactive." },
      { status: 404 }
    );
  }

  const existing = await prisma.chatThread.findFirst({
    where: {
      type: "DIRECT",
      AND: [
        { participants: { some: { userId: user.id } } },
        { participants: { some: { userId: targetUserId } } },
      ],
    },
    select: { id: true },
  });

  if (existing) {
    return NextResponse.json({ threadId: existing.id });
  }

  const created = await prisma.chatThread.create({
    data: {
      type: "DIRECT",
      participants: {
        create: [{ userId: user.id }, { userId: targetUserId }],
      },
    },
    select: { id: true },
  });

  return NextResponse.json({ threadId: created.id });
}
