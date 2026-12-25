import { NextResponse } from "next/server";
import { requireActiveChatUser, assertNotImpersonatingApi } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";
import {
  ensureBroadcastThreadForUser,
  getUnreadCountsForUser,
} from "@/src/lib/chat-server";

export async function POST() {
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

  await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: new Date() },
    }),
    ensureBroadcastThreadForUser(user.id),
  ]);

  const { totalUnread } = await getUnreadCountsForUser(user.id);

  return NextResponse.json({ totalUnread });
}
