import { NextRequest, NextResponse } from "next/server";
import { requireActiveChatUser } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";

export interface RecentApprovedPaymentDto {
  id: string;
  employeeName: string;
  teamName: string | null;
  amount: number;
  updatedAt: string;
}

const TIE_WINDOW_MS = 2000;

export async function GET(request: NextRequest) {
  const authResult = await requireActiveChatUser();
  if (!authResult.ok) {
    return NextResponse.json(
      { error: authResult.error },
      { status: authResult.status }
    );
  }

  const now = new Date();
  const sinceParam = request.nextUrl.searchParams.get("since");

  if (!sinceParam) {
    return NextResponse.json(
      { serverTime: now.toISOString(), approvals: [] as RecentApprovedPaymentDto[] },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const sinceDate = new Date(sinceParam);
  if (Number.isNaN(sinceDate.getTime())) {
    return NextResponse.json(
      { error: "Invalid 'since' timestamp" },
      { status: 400 }
    );
  }

  // Overlap slightly to avoid missing same-millisecond approvals; client deduplicates by id
  const querySince = new Date(sinceDate.getTime() - TIE_WINDOW_MS);

  const payments = await prisma.payment.findMany({
    where: {
      status: "APPROVED",
      updatedAt: { gte: querySince },
    },
    orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
    take: 25,
    select: {
      id: true,
      amount: true,
      updatedAt: true,
      leadOwner: { select: { name: true } },
      createdBy: { select: { name: true } },
      team: { select: { name: true } },
    },
  });

  const approvals: RecentApprovedPaymentDto[] = payments.map((p) => ({
    id: p.id,
    employeeName: p.leadOwner?.name || p.createdBy?.name || "Team Member",
    teamName: p.team?.name || null,
    amount: Number(p.amount),
    updatedAt: p.updatedAt.toISOString(),
  }));

  return NextResponse.json(
    {
      serverTime: now.toISOString(),
      approvals,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
