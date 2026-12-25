import { NextRequest, NextResponse } from "next/server";
import { requireActiveEmailUser, assertNotImpersonatingApi } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

export async function POST(request: NextRequest) {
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
    name?: unknown;
    description?: unknown;
    memberIds?: unknown;
  };

  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  const description =
    typeof raw.description === "string" && raw.description.trim().length > 0
      ? raw.description.trim()
      : null;
  const memberIds = Array.isArray(raw.memberIds)
    ? Array.from(
        new Set(
          raw.memberIds.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0
          )
        )
      )
    : [];

  if (!name) {
    return NextResponse.json(
      { error: "Group name is required." },
      { status: 400 }
    );
  }

  if (name.length > 60) {
    return NextResponse.json(
      { error: "Group name cannot exceed 60 characters." },
      { status: 400 }
    );
  }

  if (memberIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one team member for the group." },
      { status: 400 }
    );
  }

  const validUsers = await prisma.user.findMany({
    where: {
      id: { in: memberIds },
      isActive: true,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (validUsers.length === 0) {
    return NextResponse.json(
      { error: "No valid active members selected." },
      { status: 400 }
    );
  }

  const group = await prisma.$transaction(async (tx) => {
    const createdGroup = await tx.internalEmailGroup.create({
      data: {
        name,
        description,
        createdById: user.id,
        members: {
          create: validUsers.map((u) => ({ userId: u.id })),
        },
      },
      select: {
        id: true,
        name: true,
        description: true,
        createdById: true,
        createdAt: true,
        createdBy: { select: { name: true } },
        members: {
          select: {
            user: {
              select: { id: true, name: true, email: true, role: true },
            },
          },
        },
      },
    });
    return createdGroup;
  });

  return NextResponse.json(
    {
      group: {
        id: group.id,
        name: group.name,
        description: group.description,
        createdById: group.createdById,
        createdByName: group.createdBy.name,
        createdAt: group.createdAt.toISOString(),
        members: group.members.map((m) => m.user),
      },
    },
    { status: 201 }
  );
}
