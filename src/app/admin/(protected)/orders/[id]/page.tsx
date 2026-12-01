import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getAdminOrderDetailById,
  getPaginatedOrderStatusEvents,
} from "@/features/admin/queries";
import { OrderDetailWorkspace } from "@/components/admin/order-detail-workspace";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string; notif?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const safeReturnTo =
    typeof query.returnTo === "string" &&
    (query.returnTo.startsWith("/admin/orders") ||
      query.returnTo.startsWith("/admin/notifications")) &&
    !query.returnTo.startsWith("//")
      ? query.returnTo
      : "/admin/orders";

  const [{ order, items, governorate }, paginatedEvents] = await Promise.all([
    getAdminOrderDetailById(id),
    getPaginatedOrderStatusEvents(id, 1, 5),
  ]);

  if (!order) {
    notFound();
  }

  // Automatically mark the linked admin notification as read when opening this order
  // (works seamlessly from Notifications page, Navbar Bell, Web Push, and Email links)
  try {
    const supabase = await createSupabaseServerClient();
    const nowIso = new Date().toISOString();
    const notifId =
      typeof query.notif === "string" &&
      /^[0-9a-f-]{36}$/i.test(query.notif.trim())
        ? query.notif.trim()
        : null;

    if (notifId) {
      await supabase
        .from("admin_notifications")
        .update({ read_at: nowIso })
        .eq("id", notifId)
        .is("read_at", null);
    } else {
      await supabase
        .from("admin_notifications")
        .update({ read_at: nowIso })
        .eq("order_id", order.id)
        .is("read_at", null);
    }
  } catch {
    // Non-fatal: never block order detail rendering if read-sync fails
  }

  return (
    <OrderDetailWorkspace
      key={order.id}
      order={order}
      items={items}
      initialEvents={paginatedEvents.events}
      initialEventsTotal={paginatedEvents.totalCount}
      governorate={governorate}
      returnTo={safeReturnTo}
    />
  );
}
