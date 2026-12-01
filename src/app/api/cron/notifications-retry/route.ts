import { NextResponse, type NextRequest } from "next/server";
import { dispatchNotificationOutbox } from "@/features/notifications/dispatcher";

export const dynamic = "force-dynamic";

/**
 * Automated background retry worker for pending/failed notification outbox rows.
 * Triggered by Vercel Cron (`vercel.json`) with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get("authorization") ?? "";

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const summary = await dispatchNotificationOutbox({
    limit: 25,
    forceRetry: false,
  });

  return NextResponse.json(
    {
      ok: true,
      processed: summary.processed,
      sent: summary.sent,
      failed: summary.failed,
      skipped: summary.skipped,
      expiredSubscriptionsRemoved: summary.expiredSubscriptionsRemoved,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
