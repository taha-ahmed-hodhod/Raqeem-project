import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  let body: { notificationId?: string; orderId?: string; all?: boolean } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();

  if (body.all === true) {
    await supabase
      .from("admin_notifications")
      .update({ read_at: nowIso })
      .is("read_at", null);
  } else if (
    typeof body.notificationId === "string" &&
    body.notificationId.trim().length > 0
  ) {
    await supabase
      .from("admin_notifications")
      .update({ read_at: nowIso })
      .eq("id", body.notificationId.trim())
      .is("read_at", null);
  } else if (
    typeof body.orderId === "string" &&
    body.orderId.trim().length > 0
  ) {
    await supabase
      .from("admin_notifications")
      .update({ read_at: nowIso })
      .eq("order_id", body.orderId.trim())
      .is("read_at", null);
  } else {
    return NextResponse.json(
      { ok: false, error: "missing_target" },
      { status: 400, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const { count } = await supabase
    .from("admin_notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);

  revalidatePath("/admin");
  revalidatePath("/admin/notifications");

  return NextResponse.json(
    { ok: true, unreadCount: count ?? 0 },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}
