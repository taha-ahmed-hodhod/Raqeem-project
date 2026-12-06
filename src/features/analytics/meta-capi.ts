import { OFFICIAL_PRODUCTION_URL } from "@/lib/url";

export interface MetaCapiLeadPayload {
  eventId: string;
  eventSourceUrl?: string;
  currency: "EGP";
  valueEgp: number;
  numItems: number;
  locale: "ar" | "en";
}

/**
 * Optional Server-Side Meta Conversions API (CAPI) Lead Reporter.
 *
 * Strict Privacy & Reliability Rules:
 * - Server-only (`META_CAPI_ACCESS_TOKEN` is NEVER exposed to the browser).
 * - Zero Advanced Matching, zero customer phone/email/name/address, zero child PII.
 * - Uses official `event_id` deduplication matching the client Meta Pixel `Lead` event.
 * - Non-blocking: any network/API error is caught silently and NEVER affects order creation.
 */
export async function sendMetaCapiLeadEvent(
  payload: MetaCapiLeadPayload,
): Promise<{ sent: boolean; skipped?: boolean; reason?: string }> {
  const pixelId = (
    process.env.META_PIXEL_ID ||
    process.env.NEXT_PUBLIC_META_PIXEL_ID ||
    ""
  ).trim();
  const accessToken = (process.env.META_CAPI_ACCESS_TOKEN || "").trim();

  if (!pixelId || !accessToken) {
    return { sent: false, skipped: true, reason: "meta_capi_not_configured" };
  }

  const testEventCode = (process.env.META_CAPI_TEST_EVENT_CODE || "").trim();
  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(pixelId)}/events?access_token=${encodeURIComponent(accessToken)}`;

  const body: Record<string, unknown> = {
    data: [
      {
        event_name: "Lead",
        event_time: Math.floor(Date.now() / 1000),
        event_id: payload.eventId,
        action_source: "website",
        event_source_url:
          payload.eventSourceUrl || `${OFFICIAL_PRODUCTION_URL}/${payload.locale}/order`,
        user_data: {
          country: ["631257c3a8d8f5d66468c8a287f6841f96012c9f1d458a997a2d4c2ef99c92a4"], // sha256("eg") — country-only, zero PII
        },
        custom_data: {
          currency: payload.currency,
          value: Number(payload.valueEgp.toFixed(2)),
          num_items: payload.numItems,
          content_category: "personalized_coloring_book",
        },
      },
    ],
    ...(testEventCode ? { test_event_code: testEventCode } : {}),
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return { sent: false, reason: `http_${res.status}` };
    }
    return { sent: true };
  } catch {
    return { sent: false, reason: "network_error" };
  }
}
