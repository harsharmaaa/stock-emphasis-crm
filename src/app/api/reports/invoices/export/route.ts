import { NextRequest, NextResponse } from "next/server";
import { requireEmployeeSession, assertNotImpersonating } from "@/src/lib/auth-guard";
import { prisma } from "@/src/lib/prisma";
import { logActivity } from "@/src/lib/activity-logger";
import type { GetInvoiceReportInput } from "@/src/features/reports/types";
import {
  getInvoiceReportAuthContext,
  buildScopedInvoiceReportWhere,
  INVOICE_REPORT_ROW_SELECT,
  hydrateInvoiceReportRows,
  INVOICE_REPORT_CSV_HEADERS,
  invoiceReportRowToCsvLine,
  escapeCsvCell,
} from "@/src/features/reports/invoice-report-shared";

const EXPORT_BATCH_SIZE = 1500;

export async function GET(req: NextRequest) {
  try {
    let sessionUser;
    try {
      sessionUser = await requireEmployeeSession({ redirect: false });
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const impersonationErr = assertNotImpersonating(sessionUser);
    if (impersonationErr) {
      return NextResponse.json({ error: impersonationErr }, { status: 403 });
    }

    const sp = req.nextUrl.searchParams;
    const rawPortal = sp.get("portalRole");
    const requestedPortal =
      rawPortal === "ADMIN" || rawPortal === "MANAGER" || rawPortal === "EMPLOYEE"
        ? rawPortal
        : undefined;

    const {
      effectiveRole,
      canExportCsv,
      shouldHideMobile,
      canManageInvoiceStatus,
    } = await getInvoiceReportAuthContext(
      sessionUser.id,
      sessionUser.role,
      requestedPortal
    );

    if (!canExportCsv) {
      return NextResponse.json(
        {
          error:
            "Forbidden: Invoice Report CSV export permission is disabled for your profile.",
        },
        { status: 403 }
      );
    }

    const input: GetInvoiceReportInput = {
      fromDate: sp.get("fromDate") || undefined,
      toDate: sp.get("toDate") || undefined,
      dateType: sp.get("dateType") === "paymentDate" ? "paymentDate" : "invoiceDate",
      status: sp.get("status") || undefined,
      productId: sp.get("productId") || undefined,
      executiveId: sp.get("executiveId") || undefined,
      managerId: sp.get("managerId") || undefined,
      teamId: sp.get("teamId") || undefined,
      state: sp.get("state") || undefined,
      paymentModeId: sp.get("paymentModeId") || undefined,
      search: sp.get("search") || undefined,
    };

    const where = await buildScopedInvoiceReportWhere(
      input,
      effectiveRole,
      sessionUser.id,
      canManageInvoiceStatus
    );

    // Quick existence check before starting stream so empty results return clean JSON 404/400
    const firstBatch = await prisma.invoice.findMany({
      where,
      orderBy: [{ invoiceDate: "desc" }, { id: "desc" }],
      take: EXPORT_BATCH_SIZE,
      select: INVOICE_REPORT_ROW_SELECT,
    });

    if (firstBatch.length === 0) {
      return NextResponse.json(
        { error: "No invoice records found matching the selected filters." },
        { status: 404 }
      );
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const filename = `invoice-report-${todayIso}.csv`;
    const encoder = new TextEncoder();

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let totalExported = 0;
        try {
          // UTF-8 BOM + CSV Header
          const headerLine =
            "\uFEFF" + INVOICE_REPORT_CSV_HEADERS.map(escapeCsvCell).join(",") + "\r\n";
          controller.enqueue(encoder.encode(headerLine));

          let batch = firstBatch;
          let cursorId: string | undefined;

          while (batch.length > 0) {
            const rows = await hydrateInvoiceReportRows(
              batch,
              totalExported,
              shouldHideMobile,
              canManageInvoiceStatus,
              null
            );

            const chunkText = rows.map(invoiceReportRowToCsvLine).join("\r\n") + "\r\n";
            controller.enqueue(encoder.encode(chunkText));

            totalExported += batch.length;
            cursorId = batch[batch.length - 1].id;

            if (batch.length < EXPORT_BATCH_SIZE) {
              break;
            }

            batch = await prisma.invoice.findMany({
              where,
              orderBy: [{ invoiceDate: "desc" }, { id: "desc" }],
              cursor: { id: cursorId },
              skip: 1,
              take: EXPORT_BATCH_SIZE,
              select: INVOICE_REPORT_ROW_SELECT,
            });
          }

          try {
            await logActivity({
              actorId: sessionUser.id,
              action: "INVOICE_REPORT_EXPORTED",
              details: `Streamed ${totalExported} invoice report row(s) to CSV (${effectiveRole} portal).`,
            });
          } catch {
            // Non-blocking audit log
          }

          controller.close();
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to export invoice report CSV." },
      { status: 500 }
    );
  }
}
