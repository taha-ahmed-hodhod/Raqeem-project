import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env";
import {
  fetchGa4AnalyticsReport,
  resolveCairoDateRange,
  type Ga4ReportResult,
  type ResolvedCairoDateRange,
} from "./ga4-data-api";
import type { OrderAttributionData } from "./privacy-guard";

export interface SystemOrderAttributionRow {
  source: string;
  medium: string;
  campaign: string;
  ordersCount: number;
}

export interface AdminMarketingAnalyticsData {
  range: ResolvedCairoDateRange;
  ga4: Ga4ReportResult;
  systemOrders: {
    totalSaved: number;
    attributedCount: number;
    byCampaign: SystemOrderAttributionRow[];
  };
  conversionRatePercent: number | null;
}

function getAdminServiceClient() {
  const env = getServerEnv();
  const url =
    env.NEXT_PUBLIC_SUPABASE_URL ?? "https://ojdlkoqettqnlluqfnmt.supabase.co";
  const key =
    env.SUPABASE_SERVICE_ROLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getAdminMarketingAnalyticsData(params: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
}): Promise<AdminMarketingAnalyticsData> {
  const range = resolveCairoDateRange(params);
  const supabase = getAdminServiceClient();

  const [ga4, ordersRes] = await Promise.all([
    fetchGa4AnalyticsReport(range),
    supabase
      .from("orders")
      .select("id, created_at, status, attribution")
      .gte("created_at", range.startIsoUtc)
      .lte("created_at", range.endIsoUtc),
  ]);

  const rows = (ordersRes.data ?? []) as Array<{
    id: string;
    created_at: string;
    status: string;
    attribution?: OrderAttributionData | null;
  }>;

  const totalSaved = rows.length;
  let attributedCount = 0;
  const campaignMap = new Map<string, SystemOrderAttributionRow>();

  for (const row of rows) {
    const touch = row.attribution?.lastTouch ?? row.attribution?.firstTouch;
    if (touch && (touch.utm_source || touch.utm_campaign || touch.referrer_host)) {
      attributedCount += 1;
      const source = touch.utm_source || touch.referrer_host || "مباشر";
      const medium = touch.utm_medium || "غير محدد";
      const campaign = touch.utm_campaign || "بدون حملة";
      const key = `${source}|${medium}|${campaign}`;
      const existing = campaignMap.get(key);
      if (existing) {
        existing.ordersCount += 1;
      } else {
        campaignMap.set(key, { source, medium, campaign, ordersCount: 1 });
      }
    }
  }

  const byCampaign = Array.from(campaignMap.values()).sort(
    (a, b) => b.ordersCount - a.ordersCount,
  );

  const sessions = ga4.connected && ga4.overview ? ga4.overview.sessions : 0;
  const conversionRatePercent =
    sessions > 0 ? Number(((totalSaved / sessions) * 100).toFixed(2)) : null;

  return {
    range,
    ga4,
    systemOrders: {
      totalSaved,
      attributedCount,
      byCampaign,
    },
    conversionRatePercent,
  };
}
