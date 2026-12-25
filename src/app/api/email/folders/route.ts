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

  const name =
    typeof payload === "object" &&
    payload !== null &&
    typeof (payload as { name?: unknown }).name === "string"
      ? (payload as { name: string }).name.trim()
      : "";

  if (!name) {
    return NextResponse.json(
      { error: "Folder name is required." },
      { status: 400 }
    );
  }

  if (name.length > 50) {
    return NextResponse.json(
      { error: "Folder name cannot exceed 50 characters." },
      { status: 400 }
    );
  }

  const existing = await prisma.internalEmailFolder.findFirst({
    where: {
      userId: user.id,
      name: { equals: name, mode: "insensitive" },
    },
    select: { id: true },
  });

  if (existing) {
    return NextResponse.json(
      { error: "A folder with this name already exists." },
      { status: 409 }
    );
  }

  const folder = await prisma.internalEmailFolder.create({
    data: {
      userId: user.id,
      name,
    },
    select: {
      id: true,
      name: true,
      createdAt: true,
    },
  });

  return NextResponse.json(
    {
      folder: {
        id: folder.id,
        name: folder.name,
        createdAt: folder.createdAt.toISOString(),
        messageCount: 0,
      },
    },
    { status: 201 }
  );
}
