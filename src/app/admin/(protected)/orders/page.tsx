import { getPaginatedFilteredAdminOrders } from "@/features/admin/queries";
import { AdminOrdersManager } from "@/components/admin/admin-orders-manager";

export default async function AdminOrdersListPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    stage?: string;
    gov?: string;
    page?: string;
  }>;
}) {
  const filters = await searchParams;
  const activeStage = filters.stage || "all";
  const activeGov = filters.gov || "all";
  const activeQuery = filters.q || "";
  const parsedPage = Number.parseInt(filters.page ?? "1", 10);
  const requestedPage =
    Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const { orders, governorates, page, pageSize, totalCount, totalPages } =
    await getPaginatedFilteredAdminOrders({
      q: activeQuery,
      stage: activeStage,
      gov: activeGov,
      page: requestedPage,
      pageSize: 5,
    });

  return (
    <AdminOrdersManager
      key={`${activeQuery}|${activeStage}|${activeGov}|${page}`}
      orders={orders}
      governorates={governorates}
      totalCount={totalCount}
      page={page}
      pageSize={pageSize}
      totalPages={totalPages}
      activeQuery={activeQuery}
      activeStage={activeStage}
      activeGov={activeGov}
    />
  );
}
