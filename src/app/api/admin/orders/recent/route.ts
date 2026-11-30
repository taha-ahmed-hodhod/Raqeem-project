import { NextRequest, NextResponse } from "next/server";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { getPaginatedRecentOrders } from "@/features/admin/queries";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
  const rawLimit = Number.parseInt(searchParams.get("limit") ?? "5", 10);

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const pageSize =
    Number.isFinite(rawLimit) && rawLimit >= 1 && rawLimit <= 25 ? rawLimit : 5;

  const result = await getPaginatedRecentOrders(page, pageSize);

  return NextResponse.json(result, {
    status: 200,
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}
