import { NextResponse } from "next/server";
import { requireActiveChatUser, assertNotImpersonatingApi } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

const MAX_MESSAGE_LENGTH = 2000;

interface RouteContext {
  params: Promise<{ threadId: string }>;
}

export async function GET(request: Request, context: RouteContext) {
  const authResult = await requireActiveChatUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { user } = authResult;
  const { threadId } = await context.params;

  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    select: {
      id: true,
      type: true,
      title: true,
      participants: {
        select: { userId: true, lastReadAt: true },
      },
    },
  });

  if (!thread) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  const isParticipant = thread.participants.some((p) => p.userId === user.id);

  if (thread.type === "BROADCAST") {
    if (!isParticipant) {
      await prisma.chatParticipant.upsert({
        where: { threadId_userId: { threadId: thread.id, userId: user.id } },
        create: { threadId: thread.id, userId: user.id, lastReadAt: new Date() },
        update: {},
      });
    }
  } else if (!isParticipant) {
    return NextResponse.json(
      { error: "Forbidden: You are not a participant in this conversation." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const afterParam = searchParams.get("after");
  const afterDate = afterParam ? new Date(afterParam) : null;
  const hasValidAfter = Boolean(afterDate && !Number.isNaN(afterDate.getTime()));

  const rawMessages = hasValidAfter
    ? await prisma.chatMessage.findMany({
        where: {
          threadId: thread.id,
          createdAt: { gt: afterDate! },
        },
        orderBy: { createdAt: "asc" },
        take: 100,
        select: {
          id: true,
          threadId: true,
          senderId: true,
          body: true,
          createdAt: true,
          sender: {
            select: {
              id: true,
              name: true,
              role: true,
              employeeProfile: { select: { name: true } },
            },
          },
        },
      })
    : (
        await prisma.chatMessage.findMany({
          where: { threadId: thread.id },
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            threadId: true,
            senderId: true,
            body: true,
            createdAt: true,
            sender: {
              select: {
                id: true,
                name: true,
                role: true,
                employeeProfile: { select: { name: true } },
              },
            },
          },
        })
      ).reverse();

  // Mark thread as read for current user
  await prisma.chatParticipant.updateMany({
    where: { threadId: thread.id, userId: user.id },
    data: { lastReadAt: new Date() },
  });

  // Determine latest read timestamp among other participants for ✓ / ✓✓
  const otherParticipants = thread.participants.filter(
    (p) => p.userId !== user.id
  );
  const maxOtherReadMs =
    otherParticipants.length > 0
      ? Math.max(...otherParticipants.map((p) => p.lastReadAt.getTime()))
      : 0;

  const messages = rawMessages.map((m) => ({
    id: m.id,
    threadId: m.threadId,
    senderId: m.senderId,
    senderName: m.sender.name,
    senderRole: m.sender.role,
    senderProfile: m.sender.employeeProfile?.name ?? null,
    body: m.body,
    createdAt: m.createdAt.toISOString(),
    isReadByPeer:
      m.senderId === user.id &&
      maxOtherReadMs > 0 &&
      m.createdAt.getTime() <= maxOtherReadMs,
  }));

  return NextResponse.json({
    thread: {
      id: thread.id,
      type: thread.type,
      title: thread.title,
    },
    messages,
  });
}

export async function POST(request: Request, context: RouteContext) {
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
  const { threadId } = await context.params;

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawBody =
    typeof (payload as { body?: unknown })?.body === "string"
      ? (payload as { body: string }).body.trim()
      : "";

  if (!rawBody || rawBody.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      {
        error: `Message must be between 1 and ${MAX_MESSAGE_LENGTH} characters.`,
      },
      { status: 400 }
    );
  }

  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    select: {
      id: true,
      type: true,
      participants: { select: { userId: true } },
    },
  });

  if (!thread) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  const isParticipant = thread.participants.some((p) => p.userId === user.id);

  if (thread.type === "BROADCAST") {
    if (!user.canBroadcast) {
      return NextResponse.json(
        {
          error:
            "Forbidden: Broadcast permission required to post in Team Broadcast.",
        },
        { status: 403 }
      );
    }
    if (!isParticipant) {
      await prisma.chatParticipant.upsert({
        where: { threadId_userId: { threadId: thread.id, userId: user.id } },
        create: { threadId: thread.id, userId: user.id, lastReadAt: new Date() },
        update: {},
      });
    }
  } else if (!isParticipant) {
    return NextResponse.json(
      { error: "Forbidden: You are not a participant in this conversation." },
      { status: 403 }
    );
  }

  const saved = await prisma.$transaction(async (tx) => {
    const message = await tx.chatMessage.create({
      data: {
        threadId: thread.id,
        senderId: user.id,
        body: rawBody,
      },
      select: {
        id: true,
        threadId: true,
        senderId: true,
        body: true,
        createdAt: true,
        sender: {
          select: {
            id: true,
            name: true,
            role: true,
            employeeProfile: { select: { name: true } },
          },
        },
      },
    });

    await tx.chatThread.update({
      where: { id: thread.id },
      data: { lastMessageAt: message.createdAt },
    });

    await tx.chatParticipant.updateMany({
      where: { threadId: thread.id, userId: user.id },
      data: { lastReadAt: message.createdAt },
    });

    return message;
  });

  return NextResponse.json(
    {
      message: {
        id: saved.id,
        threadId: saved.threadId,
        senderId: saved.senderId,
        senderName: saved.sender.name,
        senderRole: saved.sender.role,
        senderProfile: saved.sender.employeeProfile?.name ?? null,
        body: saved.body,
        createdAt: saved.createdAt.toISOString(),
        isReadByPeer: false,
      },
    },
    { status: 201 }
  );
}

export async function DELETE(request: Request, context: RouteContext) {
  const authResult = await requireActiveChatUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { user } = authResult;
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Forbidden: Only administrators can moderate Team Broadcast messages.",
      },
      { status: 403 }
    );
  }

  const { threadId } = await context.params;
  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    select: { id: true, type: true, createdAt: true },
  });

  if (!thread) {
    return NextResponse.json({ error: "Thread not found." }, { status: 404 });
  }

  if (thread.type !== "BROADCAST") {
    return NextResponse.json(
      {
        error:
          "Forbidden: Moderation is restricted to the Team Broadcast channel.",
      },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const clearAll = searchParams.get("clearAll") === "true";
  const messageId = searchParams.get("messageId")?.trim() ?? "";

  if (clearAll) {
    await prisma.$transaction(async (tx) => {
      await tx.chatMessage.deleteMany({
        where: { threadId: thread.id },
      });
      await tx.chatThread.update({
        where: { id: thread.id },
        data: { lastMessageAt: thread.createdAt },
      });
    });

    return NextResponse.json({ cleared: true });
  }

  if (!messageId) {
    return NextResponse.json(
      { error: "Provide either messageId or clearAll=true." },
      { status: 400 }
    );
  }

  const existing = await prisma.chatMessage.findFirst({
    where: { id: messageId, threadId: thread.id },
    select: { id: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Broadcast message not found." },
      { status: 404 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.chatMessage.delete({
      where: { id: messageId },
    });

    const latest = await tx.chatMessage.findFirst({
      where: { threadId: thread.id },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    await tx.chatThread.update({
      where: { id: thread.id },
      data: { lastMessageAt: latest?.createdAt ?? thread.createdAt },
    });
  });

  return NextResponse.json({ deletedId: messageId });
}
