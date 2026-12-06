import { redirect } from "next/navigation";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { getAdminMarketingAnalyticsData } from "@/features/analytics/admin-analytics-data";
import { AnalyticsDashboardClient } from "@/components/admin/analytics-dashboard-client";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    redirect("/admin/login?next=/admin/analytics");
  }

  const params = await searchParams;
  const data = await getAdminMarketingAnalyticsData({
    preset: params.range ?? "30d",
    from: params.from ?? null,
    to: params.to ?? null,
  });

  return <AnalyticsDashboardClient data={data} />;
}
