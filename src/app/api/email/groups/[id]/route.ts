import { NextRequest, NextResponse } from "next/server";
import { requireActiveEmailUser, assertNotImpersonatingApi } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

export async function DELETE(
  _request: NextRequest,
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

  const group = await prisma.internalEmailGroup.findUnique({
    where: { id },
    select: { id: true, createdById: true },
  });

  if (!group) {
    return NextResponse.json({ error: "Group not found." }, { status: 404 });
  }

  if (group.createdById !== user.id && user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Only the group creator or an Admin can delete this group." },
      { status: 403 }
    );
  }

  await prisma.internalEmailGroup.delete({
    where: { id: group.id },
  });

  return NextResponse.json({ success: true });
}
