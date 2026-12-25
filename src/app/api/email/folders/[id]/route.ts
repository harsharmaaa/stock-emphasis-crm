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

  const folder = await prisma.internalEmailFolder.findUnique({
    where: { id },
    select: { id: true, userId: true },
  });

  if (!folder) {
    return NextResponse.json({ error: "Folder not found." }, { status: 404 });
  }

  if (folder.userId !== user.id) {
    return NextResponse.json(
      { error: "Forbidden: You can only delete your own folders." },
      { status: 403 }
    );
  }

  await prisma.internalEmailFolder.delete({
    where: { id: folder.id },
  });

  return NextResponse.json({ success: true });
}
