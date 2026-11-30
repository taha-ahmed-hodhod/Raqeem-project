import { NextResponse } from "next/server";
import { verifyAdminAccess } from "@/lib/security/admin-auth";

export const dynamic = "force-dynamic";

/**
 * Lightweight session check used by the public navbar's Admin Entry button
 * so authenticated admins navigate directly to `/admin` without flashing
 * `/admin/login` or a blank white screen.
 */
export async function GET() {
  try {
    const access = await verifyAdminAccess();
    return NextResponse.json(
      { authorized: access.authorized },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { authorized: false },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      },
    );
  }
}
