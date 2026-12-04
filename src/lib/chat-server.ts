import { prisma } from "@/src/lib/prisma";

export const ONLINE_THRESHOLD_MS = 90_000;

/**
 * Ensures the global Team Broadcast thread exists and the user is enrolled.
 * Returns the broadcast thread ID.
 */
export async function ensureBroadcastThreadForUser(userId: string): Promise<string> {
  let broadcast = await prisma.chatThread.findFirst({
    where: { type: "BROADCAST" },
    select: { id: true },
    orderBy: { createdAt: "asc" },
  });

  if (!broadcast) {
    broadcast = await prisma.chatThread.create({
      data: {
        type: "BROADCAST",
        title: "Team Broadcast",
      },
      select: { id: true },
    });
  }

  await prisma.chatParticipant.upsert({
    where: {
      threadId_userId: {
        threadId: broadcast.id,
        userId,
      },
    },
    create: {
      threadId: broadcast.id,
      userId,
      lastReadAt: new Date(),
    },
    update: {},
  });

  return broadcast.id;
}

/**
 * Returns unread message counts keyed by threadId and the overall totalUnread
 * for a given user across all their threads.
 */
export async function getUnreadCountsForUser(userId: string): Promise<{
  totalUnread: number;
  byThread: Map<string, number>;
}> {
  const participations = await prisma.chatParticipant.findMany({
    where: { userId },
    select: { threadId: true, lastReadAt: true },
  });

  const byThread = new Map<string, number>();
  if (participations.length === 0) {
    return { totalUnread: 0, byThread };
  }

  const unreadMessages = await prisma.chatMessage.findMany({
    where: {
      senderId: { not: userId },
      OR: participations.map((p) => ({
        threadId: p.threadId,
        createdAt: { gt: p.lastReadAt },
      })),
    },
    select: { threadId: true },
  });

  for (const msg of unreadMessages) {
    byThread.set(msg.threadId, (byThread.get(msg.threadId) ?? 0) + 1);
  }

  return {
    totalUnread: unreadMessages.length,
    byThread,
  };
}
