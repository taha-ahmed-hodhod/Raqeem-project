import { notFound } from "next/navigation";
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
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const safeReturnTo =
    typeof query.returnTo === "string" &&
    query.returnTo.startsWith("/admin/orders")
      ? query.returnTo
      : "/admin/orders";

  const [{ order, items, governorate }, paginatedEvents] = await Promise.all([
    getAdminOrderDetailById(id),
    getPaginatedOrderStatusEvents(id, 1, 5),
  ]);

  if (!order) {
    notFound();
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
