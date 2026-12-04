import { NextResponse } from "next/server";
import { requireActiveChatUser } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";
import {
  ONLINE_THRESHOLD_MS,
  ensureBroadcastThreadForUser,
  getUnreadCountsForUser,
} from "@/src/lib/chat-server";

export async function GET() {
  const authResult = await requireActiveChatUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { user } = authResult;
  const now = new Date();

  const [, broadcastThreadId] = await Promise.all([
    prisma.user.update({
      where: { id: user.id },
      data: { lastSeenAt: now },
    }),
    ensureBroadcastThreadForUser(user.id),
  ]);

  const [activeUsers, directThreads, broadcastThread, unreadSummary] =
    await Promise.all([
      prisma.user.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          id: { not: user.id },
        },
        select: {
          id: true,
          name: true,
          role: true,
          lastSeenAt: true,
          employeeProfile: { select: { name: true } },
          department: { select: { name: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.chatThread.findMany({
        where: {
          type: "DIRECT",
          participants: { some: { userId: user.id } },
        },
        select: {
          id: true,
          lastMessageAt: true,
          participants: {
            where: { userId: { not: user.id } },
            select: { userId: true },
          },
        },
      }),
      prisma.chatThread.findUnique({
        where: { id: broadcastThreadId },
        select: { id: true, title: true, lastMessageAt: true },
      }),
      getUnreadCountsForUser(user.id),
    ]);

  const directByPeerId = new Map<
    string,
    { threadId: string; lastMessageAt: string }
  >();
  for (const t of directThreads) {
    const peer = t.participants[0];
    if (peer) {
      directByPeerId.set(peer.userId, {
        threadId: t.id,
        lastMessageAt: t.lastMessageAt.toISOString(),
      });
    }
  }

  const nowMs = now.getTime();
  const users = activeUsers.map((u) => {
    const direct = directByPeerId.get(u.id);
    const isOnline = Boolean(
      u.lastSeenAt && nowMs - u.lastSeenAt.getTime() <= ONLINE_THRESHOLD_MS
    );
    return {
      id: u.id,
      name: u.name,
      role: u.role,
      profileName: u.employeeProfile?.name ?? null,
      departmentName: u.department?.name ?? null,
      isOnline,
      lastSeenAt: u.lastSeenAt ? u.lastSeenAt.toISOString() : null,
      directThreadId: direct?.threadId ?? null,
      unreadCount: direct
        ? unreadSummary.byThread.get(direct.threadId) ?? 0
        : 0,
      lastMessageAt: direct?.lastMessageAt ?? null,
    };
  });

  return NextResponse.json({
    currentUser: {
      id: user.id,
      name: user.name,
      role: user.role,
      canBroadcast: user.canBroadcast,
    },
    totalUnread: unreadSummary.totalUnread,
    broadcast: {
      threadId: broadcastThreadId,
      title: broadcastThread?.title ?? "Team Broadcast",
      unreadCount: unreadSummary.byThread.get(broadcastThreadId) ?? 0,
      lastMessageAt: broadcastThread?.lastMessageAt.toISOString() ?? null,
      canPostBroadcast: user.canBroadcast,
    },
    users,
  });
}
