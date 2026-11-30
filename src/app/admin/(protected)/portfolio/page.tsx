import { getAdminCommercialAndCmsData } from "@/features/admin/queries";
import { PortfolioManager } from "@/components/admin/portfolio-manager";

export const dynamic = "force-dynamic";

export default async function AdminPortfolioPage() {
  const { portfolio } = await getAdminCommercialAndCmsData();

  return <PortfolioManager initialItems={portfolio} />;
}
