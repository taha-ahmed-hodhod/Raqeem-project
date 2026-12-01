import { NextResponse } from "next/server";
import { getAnnouncementBarContent } from "@/features/content/cms-data";

export const dynamic = "force-dynamic";

/**
 * Public read-only endpoint returning ONLY the announcement bar visibility
 * and bilingual copy for real-time updates on open visitor tabs.
 * Contains zero private/admin data.
 */
export async function GET() {
  const data = await getAnnouncementBarContent();
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
