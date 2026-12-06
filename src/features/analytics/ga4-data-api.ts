import crypto from "node:crypto";

export type AnalyticsDatePreset =
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "90d"
  | "custom";

export interface ResolvedCairoDateRange {
  preset: AnalyticsDatePreset;
  startDate: string; // YYYY-MM-DD in Africa/Cairo
  endDate: string; // YYYY-MM-DD in Africa/Cairo
  startIsoUtc: string;
  endIsoUtc: string;
}

export interface Ga4DailyPoint {
  date: string; // YYYY-MM-DD
  users: number;
  sessions: number;
  pageViews: number;
}

export interface Ga4NamedMetric {
  label: string;
  sessions: number;
  users: number;
}

export interface Ga4TopPage {
  path: string;
  views: number;
  users: number;
}

export interface Ga4CampaignRow {
  campaign: string;
  source: string;
  medium: string;
  sessions: number;
  users: number;
}

export interface Ga4ReportResult {
  connected: boolean;
  error?: string;
  overview?: {
    totalUsers: number;
    newUsers: number;
    pageViews: number;
    sessions: number;
    activeUsers: number;
  };
  funnelEvents?: {
    clickOrderCta: number;
    formStart: number;
    generateLead: number;
  };
  dailySeries?: Ga4DailyPoint[];
  sources?: Ga4NamedMetric[];
  devices?: Ga4NamedMetric[];
  topPages?: Ga4TopPage[];
  campaigns?: Ga4CampaignRow[];
}

function formatCairoYmd(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function shiftYmd(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m! || 1) - 1, d! || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function isValidYmd(value?: string | null): value is string {
  return Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value));
}

/**
 * Resolves a date preset or custom range strictly in `Africa/Cairo` business timezone.
 */
export function resolveCairoDateRange(input: {
  preset?: string | null;
  from?: string | null;
  to?: string | null;
  now?: Date;
}): ResolvedCairoDateRange {
  const todayCairo = formatCairoYmd(input.now ?? new Date());
  const rawPreset = (input.preset || "30d") as AnalyticsDatePreset;

  let startDate = shiftYmd(todayCairo, -29);
  let endDate = todayCairo;
  let preset: AnalyticsDatePreset = "30d";

  if (rawPreset === "today") {
    preset = "today";
    startDate = todayCairo;
    endDate = todayCairo;
  } else if (rawPreset === "yesterday") {
    preset = "yesterday";
    startDate = shiftYmd(todayCairo, -1);
    endDate = startDate;
  } else if (rawPreset === "7d") {
    preset = "7d";
    startDate = shiftYmd(todayCairo, -6);
    endDate = todayCairo;
  } else if (rawPreset === "90d") {
    preset = "90d";
    startDate = shiftYmd(todayCairo, -89);
    endDate = todayCairo;
  } else if (
    rawPreset === "custom" &&
    isValidYmd(input.from) &&
    isValidYmd(input.to)
  ) {
    preset = "custom";
    startDate = input.from <= input.to ? input.from : input.to;
    endDate = input.from <= input.to ? input.to : input.from;
  }

  // Africa/Cairo is UTC+2 (standard); use generous day boundary for Postgres timestamptz filtering
  const startIsoUtc = `${startDate}T00:00:00+02:00`;
  const endIsoUtc = `${endDate}T23:59:59.999+02:00`;

  return {
    preset,
    startDate,
    endDate,
    startIsoUtc,
    endIsoUtc,
  };
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

async function getGoogleAccessToken(
  serviceAccountEmail: string,
  privateKeyRaw: string,
): Promise<string> {
  const privateKey = privateKeyRaw.replace(/\\n/g, "\n");
  const nowSec = Math.floor(Date.now() / 1000);

  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: serviceAccountEmail,
      scope: "https://www.googleapis.com/auth/analytics.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: nowSec,
      exp: nowSec + 3600,
    }),
  );

  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${header}.${claim}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    throw new Error(`oauth_token_failed_${tokenRes.status}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error("missing_access_token");
  }
  return tokenJson.access_token;
}

interface Ga4RunReportResponse {
  rows?: Array<{
    dimensionValues?: Array<{ value?: string }>;
    metricValues?: Array<{ value?: string }>;
  }>;
}

async function runGa4Report(
  propertyId: string,
  accessToken: string,
  body: Record<string, unknown>,
): Promise<Ga4RunReportResponse> {
  const res = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    },
  );
  if (!res.ok) {
    throw new Error(`ga4_report_failed_${res.status}`);
  }
  return (await res.json()) as Ga4RunReportResponse;
}

function toInt(val?: string): number {
  const n = Number(val);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function formatGa4Date(raw?: string): string {
  if (!raw || raw.length !== 8) return raw ?? "";
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

/**
 * Fetches live Google Analytics 4 Data API metrics on the server.
 * Returns `{ connected: false }` if GA4 Data API credentials are not configured.
 * NEVER returns mock data.
 */
export async function fetchGa4AnalyticsReport(
  range: ResolvedCairoDateRange,
): Promise<Ga4ReportResult> {
  const propertyId = (process.env.GA4_PROPERTY_ID || "").trim();
  const clientEmail = (process.env.GA4_SERVICE_ACCOUNT_EMAIL || "").trim();
  const privateKey = (process.env.GA4_SERVICE_ACCOUNT_PRIVATE_KEY || "").trim();

  if (!propertyId || !clientEmail || !privateKey) {
    return { connected: false };
  }

  try {
    const accessToken = await getGoogleAccessToken(clientEmail, privateKey);
    const dateRanges = [{ startDate: range.startDate, endDate: range.endDate }];

    const [
      overviewRes,
      dailyRes,
      sourcesRes,
      devicesRes,
      pagesRes,
      campaignsRes,
      eventsRes,
    ] = await Promise.all([
      runGa4Report(propertyId, accessToken, {
        dateRanges,
        metrics: [
          { name: "totalUsers" },
          { name: "newUsers" },
          { name: "screenPageViews" },
          { name: "sessions" },
          { name: "activeUsers" },
        ],
      }),
      runGa4Report(propertyId, accessToken, {
        dateRanges,
        dimensions: [{ name: "date" }],
        metrics: [
          { name: "activeUsers" },
          { name: "sessions" },
          { name: "screenPageViews" },
        ],
        orderBys: [{ dimension: { dimensionName: "date" } }],
      }),
      runGa4Report(propertyId, accessToken, {
        dateRanges,
        dimensions: [{ name: "sessionSourceMedium" }],
        metrics: [{ name: "sessions" }, { name: "totalUsers" }],
        limit: 8,
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      }),
      runGa4Report(propertyId, accessToken, {
        dateRanges,
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "sessions" }, { name: "totalUsers" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      }),
      runGa4Report(propertyId, accessToken, {
        dateRanges,
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "totalUsers" }],
        limit: 8,
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      }),
      runGa4Report(propertyId, accessToken, {
        dateRanges,
        dimensions: [
          { name: "sessionCampaignName" },
          { name: "sessionSource" },
          { name: "sessionMedium" },
        ],
        metrics: [{ name: "sessions" }, { name: "totalUsers" }],
        limit: 10,
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      }),
      runGa4Report(propertyId, accessToken, {
        dateRanges,
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        dimensionFilter: {
          filter: {
            fieldName: "eventName",
            inListFilter: {
              values: ["click_order_cta", "form_start", "generate_lead"],
            },
          },
        },
      }),
    ]);

    const ovMetrics = overviewRes.rows?.[0]?.metricValues ?? [];
    const overview = {
      totalUsers: toInt(ovMetrics[0]?.value),
      newUsers: toInt(ovMetrics[1]?.value),
      pageViews: toInt(ovMetrics[2]?.value),
      sessions: toInt(ovMetrics[3]?.value),
      activeUsers: toInt(ovMetrics[4]?.value),
    };

    const dailySeries: Ga4DailyPoint[] = (dailyRes.rows ?? []).map((row) => ({
      date: formatGa4Date(row.dimensionValues?.[0]?.value),
      users: toInt(row.metricValues?.[0]?.value),
      sessions: toInt(row.metricValues?.[1]?.value),
      pageViews: toInt(row.metricValues?.[2]?.value),
    }));

    const sources: Ga4NamedMetric[] = (sourcesRes.rows ?? []).map((row) => ({
      label: row.dimensionValues?.[0]?.value || "(direct) / (none)",
      sessions: toInt(row.metricValues?.[0]?.value),
      users: toInt(row.metricValues?.[1]?.value),
    }));

    const devices: Ga4NamedMetric[] = (devicesRes.rows ?? []).map((row) => ({
      label: row.dimensionValues?.[0]?.value || "unknown",
      sessions: toInt(row.metricValues?.[0]?.value),
      users: toInt(row.metricValues?.[1]?.value),
    }));

    const topPages: Ga4TopPage[] = (pagesRes.rows ?? [])
      .filter((row) => !(row.dimensionValues?.[0]?.value || "").startsWith("/admin"))
      .map((row) => ({
        path: row.dimensionValues?.[0]?.value || "/",
        views: toInt(row.metricValues?.[0]?.value),
        users: toInt(row.metricValues?.[1]?.value),
      }));

    const campaigns: Ga4CampaignRow[] = (campaignsRes.rows ?? [])
      .map((row) => ({
        campaign: row.dimensionValues?.[0]?.value || "(not set)",
        source: row.dimensionValues?.[1]?.value || "(direct)",
        medium: row.dimensionValues?.[2]?.value || "(none)",
        sessions: toInt(row.metricValues?.[0]?.value),
        users: toInt(row.metricValues?.[1]?.value),
      }))
      .filter((c) => c.campaign !== "(not set)" || c.source !== "(direct)");

    const eventCounts = new Map<string, number>();
    for (const row of eventsRes.rows ?? []) {
      const name = row.dimensionValues?.[0]?.value;
      if (name) {
        eventCounts.set(name, toInt(row.metricValues?.[0]?.value));
      }
    }

    return {
      connected: true,
      overview,
      funnelEvents: {
        clickOrderCta: eventCounts.get("click_order_cta") ?? 0,
        formStart: eventCounts.get("form_start") ?? 0,
        generateLead: eventCounts.get("generate_lead") ?? 0,
      },
      dailySeries,
      sources,
      devices,
      topPages,
      campaigns,
    };
  } catch {
    return {
      connected: true,
      error: "تعذر جلب البيانات من خدمة التحليلات حاليًا. يرجى التحقق من صلاحيات الربط والمحاولة لاحقًا.",
    };
  }
}
