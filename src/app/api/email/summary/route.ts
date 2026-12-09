import { NextResponse } from "next/server";
import { requireActiveEmailUser } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

export async function GET() {
  const authResult = await requireActiveEmailUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const { user } = authResult;

  const [unreadCount, folders, groups, users] = await Promise.all([
    prisma.internalEmailRecipient.count({
      where: {
        userId: user.id,
        isDeleted: false,
        isRead: false,
        folderId: null,
      },
    }),
    prisma.internalEmailFolder.findMany({
      where: { userId: user.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        createdAt: true,
        _count: {
          select: {
            recipients: {
              where: {
                userId: user.id,
                isDeleted: false,
              },
            },
          },
        },
      },
    }),
    prisma.internalEmailGroup.findMany({
      where:
        user.role === "ADMIN"
          ? undefined
          : {
              OR: [
                { createdById: user.id },
                { members: { some: { userId: user.id } } },
              ],
            },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        createdById: true,
        createdAt: true,
        createdBy: {
          select: { id: true, name: true },
        },
        members: {
          where: {
            user: {
              isActive: true,
              deletedAt: null,
            },
          },
          select: {
            user: {
              select: {
                id: true,
                name: true,
                email: true,
                role: true,
              },
            },
          },
          orderBy: {
            user: { name: "asc" },
          },
        },
      },
    }),
    prisma.user.findMany({
      where: {
        isActive: true,
        deletedAt: null,
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        department: { select: { name: true } },
        employeeProfile: { select: { name: true } },
      },
    }),
  ]);

  return NextResponse.json({
    currentUser: user,
    unreadCount,
    folders: folders.map((f) => ({
      id: f.id,
      name: f.name,
      createdAt: f.createdAt.toISOString(),
      messageCount: f._count.recipients,
    })),
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      description: g.description,
      createdById: g.createdById,
      createdByName: g.createdBy.name,
      createdAt: g.createdAt.toISOString(),
      members: g.members.map((m) => m.user),
    })),
    users: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      departmentName: u.department?.name ?? null,
      profileName: u.employeeProfile?.name ?? null,
    })),
  });
}
