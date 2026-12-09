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
  const rows = await prisma.$queryRaw<Array<{ threadId: string; unreadCount: bigint }>>`
    SELECT cp."threadId", COUNT(cm."id") AS "unreadCount"
    FROM "ChatParticipant" cp
    INNER JOIN "ChatMessage" cm
      ON cm."threadId" = cp."threadId"
     AND cm."senderId" <> cp."userId"
     AND cm."createdAt" > cp."lastReadAt"
    WHERE cp."userId" = ${userId}
    GROUP BY cp."threadId"
  `;

  const byThread = new Map<string, number>();
  let totalUnread = 0;

  for (const row of rows) {
    const count = Number(row.unreadCount) || 0;
    if (count > 0) {
      byThread.set(row.threadId, count);
      totalUnread += count;
    }
  }

  return {
    totalUnread,
    byThread,
  };
}
