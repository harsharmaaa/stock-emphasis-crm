import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireActiveEmailUser, assertNotImpersonatingApi } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

const PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
  const authResult = await requireActiveEmailUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { user } = authResult;
  const { searchParams } = new URL(request.url);
  const boxParam = searchParams.get("box") ?? "inbox";
  const box =
    boxParam === "sent" || boxParam === "folder" ? boxParam : "inbox";
  const folderId = searchParams.get("folderId")?.trim() || null;
  const q = searchParams.get("q")?.trim() || "";
  const pageRaw = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? pageRaw : 1;
  const skip = (page - 1) * PAGE_SIZE;

  if (box === "sent") {
    const where: Prisma.InternalEmailWhereInput = {
      senderId: user.id,
      ...(q
        ? {
            OR: [
              { subject: { contains: q, mode: "insensitive" } },
              { body: { contains: q, mode: "insensitive" } },
              {
                recipients: {
                  some: {
                    user: {
                      OR: [
                        { name: { contains: q, mode: "insensitive" } },
                        { email: { contains: q, mode: "insensitive" } },
                      ],
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.internalEmail.count({ where }),
      prisma.internalEmail.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: PAGE_SIZE,
        select: {
          id: true,
          subject: true,
          body: true,
          createdAt: true,
          sender: {
            select: { id: true, name: true, email: true, role: true },
          },
          group: {
            select: { id: true, name: true },
          },
          recipients: {
            select: {
              id: true,
              isRead: true,
              readAt: true,
              user: {
                select: { id: true, name: true, email: true, role: true },
              },
            },
          },
        },
      }),
    ]);

    return NextResponse.json({
      box: "sent",
      page,
      pageSize: PAGE_SIZE,
      total,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      items: rows.map((row) => ({
        id: row.id,
        recipientId: null,
        emailId: row.id,
        subject: row.subject,
        body: row.body,
        createdAt: row.createdAt.toISOString(),
        isRead: true,
        readAt: null,
        folderId: null,
        folderName: null,
        sender: row.sender,
        group: row.group,
        recipients: row.recipients.map((r) => ({
          ...r.user,
          isRead: r.isRead,
        })),
      })),
    });
  }

  if (box === "folder") {
    if (!folderId) {
      return NextResponse.json(
        { error: "folderId is required when box=folder." },
        { status: 400 }
      );
    }
    const ownedFolder = await prisma.internalEmailFolder.findFirst({
      where: { id: folderId, userId: user.id },
      select: { id: true },
    });
    if (!ownedFolder) {
      return NextResponse.json(
        { error: "Folder not found or unauthorized." },
        { status: 404 }
      );
    }
  }

  const recipientWhere: Prisma.InternalEmailRecipientWhereInput = {
    userId: user.id,
    isDeleted: false,
    ...(box === "folder"
      ? { folderId }
      : q
        ? {}
        : { folderId: null }),
    ...(q
      ? {
          email: {
            OR: [
              { subject: { contains: q, mode: "insensitive" } },
              { body: { contains: q, mode: "insensitive" } },
              { sender: { name: { contains: q, mode: "insensitive" } } },
              { sender: { email: { contains: q, mode: "insensitive" } } },
            ],
          },
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.internalEmailRecipient.count({ where: recipientWhere }),
    prisma.internalEmailRecipient.findMany({
      where: recipientWhere,
      orderBy: { email: { createdAt: "desc" } },
      skip,
      take: PAGE_SIZE,
      select: {
        id: true,
        isRead: true,
        readAt: true,
        folderId: true,
        folder: { select: { id: true, name: true } },
        email: {
          select: {
            id: true,
            subject: true,
            body: true,
            createdAt: true,
            sender: {
              select: { id: true, name: true, email: true, role: true },
            },
            group: {
              select: { id: true, name: true },
            },
            recipients: {
              select: {
                user: {
                  select: { id: true, name: true, email: true, role: true },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  return NextResponse.json({
    box,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    items: rows.map((row) => ({
      id: row.id,
      recipientId: row.id,
      emailId: row.email.id,
      subject: row.email.subject,
      body: row.email.body,
      createdAt: row.email.createdAt.toISOString(),
      isRead: row.isRead,
      readAt: row.readAt ? row.readAt.toISOString() : null,
      folderId: row.folderId,
      folderName: row.folder?.name ?? null,
      sender: row.email.sender,
      group: row.email.group,
      recipients: row.email.recipients.map((r) => ({
        ...r.user,
        isRead: false,
      })),
    })),
  });
}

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
    toUserIds?: unknown;
    groupId?: unknown;
    subject?: unknown;
    body?: unknown;
  };

  const subject = typeof raw.subject === "string" ? raw.subject.trim() : "";
  const body = typeof raw.body === "string" ? raw.body.trim() : "";
  const groupId =
    typeof raw.groupId === "string" && raw.groupId.trim().length > 0
      ? raw.groupId.trim()
      : null;
  const toUserIds = Array.isArray(raw.toUserIds)
    ? raw.toUserIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0)
    : [];

  if (!subject) {
    return NextResponse.json(
      { error: "Subject is required." },
      { status: 400 }
    );
  }

  if (subject.length > 200) {
    return NextResponse.json(
      { error: "Subject cannot exceed 200 characters." },
      { status: 400 }
    );
  }

  if (!body) {
    return NextResponse.json(
      { error: "Message body is required." },
      { status: 400 }
    );
  }

  let groupMemberIds: string[] = [];
  if (groupId) {
    const group = await prisma.internalEmailGroup.findUnique({
      where: { id: groupId },
      select: {
        id: true,
        createdById: true,
        members: {
          where: {
            user: { isActive: true, deletedAt: null },
          },
          select: { userId: true },
        },
      },
    });
    if (!group) {
      return NextResponse.json(
        { error: "Selected mail group was not found." },
        { status: 404 }
      );
    }
    const isMember = group.members.some((m) => m.userId === user.id);
    if (
      user.role !== "ADMIN" &&
      group.createdById !== user.id &&
      !isMember
    ) {
      return NextResponse.json(
        { error: "Forbidden: You do not have access to this mail group." },
        { status: 403 }
      );
    }
    groupMemberIds = group.members.map((m) => m.userId);
  }

  const combinedIds = Array.from(new Set([...toUserIds, ...groupMemberIds]));
  const isExplicitSoloSelf =
    !groupId && toUserIds.length === 1 && toUserIds[0] === user.id;

  const candidateIds = isExplicitSoloSelf
    ? [user.id]
    : combinedIds.filter((id) => id !== user.id);

  if (candidateIds.length === 0) {
    return NextResponse.json(
      { error: "Select at least one recipient or mail group." },
      { status: 400 }
    );
  }

  const validUsers = await prisma.user.findMany({
    where: {
      id: { in: candidateIds },
      isActive: true,
      deletedAt: null,
    },
    select: { id: true },
  });

  const validRecipientIds = validUsers.map((u) => u.id);
  if (validRecipientIds.length === 0) {
    return NextResponse.json(
      { error: "No active recipients found." },
      { status: 400 }
    );
  }

  const created = await prisma.$transaction(async (tx) => {
    const email = await tx.internalEmail.create({
      data: {
        senderId: user.id,
        groupId,
        subject,
        body,
      },
      select: { id: true, createdAt: true },
    });

    await tx.internalEmailRecipient.createMany({
      data: validRecipientIds.map((recipientUserId) => ({
        emailId: email.id,
        userId: recipientUserId,
        isRead: recipientUserId === user.id && isExplicitSoloSelf,
        readAt:
          recipientUserId === user.id && isExplicitSoloSelf ? new Date() : null,
      })),
    });

    return email;
  });

  return NextResponse.json(
    {
      id: created.id,
      createdAt: created.createdAt.toISOString(),
      recipientCount: validRecipientIds.length,
    },
    { status: 201 }
  );
}
