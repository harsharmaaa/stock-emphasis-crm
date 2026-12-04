import { NextResponse } from "next/server";
import { requireActiveChatUser } from "@/src/lib/auth-guard";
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
