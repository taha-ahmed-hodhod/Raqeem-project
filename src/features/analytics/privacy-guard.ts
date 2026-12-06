/**
 * Children's Privacy & Zero-PII Analytics Guard for Raqeem | رقيم.
 *
 * Strictly forbids sending child names, ages, photos, interests, guardian names,
 * phone numbers, emails, addresses, or order notes to GA4, Meta Pixel, or Meta CAPI.
 */

const BLOCKED_PARAM_SUBSTRINGS = [
  "child",
  "name",
  "phone",
  "mobile",
  "whatsapp_number",
  "email",
  "mail",
  "address",
  "photo",
  "image_url",
  "avatar",
  "note",
  "age",
  "interest",
  "guardian",
  "customer",
  "password",
  "token",
  "secret",
];

const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_PATTERN = /(?:\+?\d[\d\s-]{7,}\d)/;

export type SafeAnalyticsParamValue = string | number | boolean;
export type SafeAnalyticsParams = Record<string, SafeAnalyticsParamValue>;

export function containsPotentialPii(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return EMAIL_PATTERN.test(trimmed) || PHONE_PATTERN.test(trimmed);
}

/**
 * Sanitizes any event parameters before dispatching to GA4 or Meta.
 * Strips blocked keys and values that look like emails or phone numbers.
 */
export function sanitizeAnalyticsParams(
  raw?: Record<string, unknown>,
): SafeAnalyticsParams {
  if (!raw) return {};

  const safe: SafeAnalyticsParams = {};
  for (const [key, value] of Object.entries(raw)) {
    const normalizedKey = key.toLowerCase();
    if (
      BLOCKED_PARAM_SUBSTRINGS.some((blocked) =>
        normalizedKey.includes(blocked),
      )
    ) {
      continue;
    }

    if (typeof value === "boolean") {
      safe[key] = value;
    } else if (typeof value === "number" && Number.isFinite(value)) {
      safe[key] = value;
    } else if (typeof value === "string") {
      const cleaned = value.trim().slice(0, 120);
      if (cleaned && !containsPotentialPii(cleaned)) {
        safe[key] = cleaned;
      }
    }
  }

  return safe;
}

/**
 * Validates and cleans a UTM parameter value (max 100 chars, no PII).
 */
export function sanitizeUtmValue(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim().slice(0, 100);
  if (!trimmed || containsPotentialPii(trimmed)) return null;
  // Strip control characters and angle brackets
  const cleaned = trimmed.replace(/[\u0000-\u001F<>]/g, "").trim();
  return cleaned || null;
}

export interface UtmSnapshot {
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  referrer_host?: string;
  landing_path?: string;
  captured_at?: string;
}

export interface OrderAttributionData {
  firstTouch?: UtmSnapshot;
  lastTouch?: UtmSnapshot;
}

export function extractUtmFromSearchParams(
  searchParams: URLSearchParams,
  referrer?: string | null,
  landingPath?: string | null,
): UtmSnapshot | null {
  const utm_source = sanitizeUtmValue(searchParams.get("utm_source"));
  const utm_medium = sanitizeUtmValue(searchParams.get("utm_medium"));
  const utm_campaign = sanitizeUtmValue(searchParams.get("utm_campaign"));
  const utm_content = sanitizeUtmValue(searchParams.get("utm_content"));
  const utm_term = sanitizeUtmValue(searchParams.get("utm_term"));

  let referrer_host: string | undefined;
  if (referrer) {
    try {
      const parsed = new URL(referrer);
      if (
        parsed.hostname &&
        parsed.hostname !== "raqeem-project.vercel.app" &&
        parsed.hostname !== "localhost"
      ) {
        referrer_host = parsed.hostname.toLowerCase().slice(0, 100);
      }
    } catch {
      // Ignore malformed referrer
    }
  }

  const hasUtm = Boolean(
    utm_source || utm_medium || utm_campaign || utm_content || utm_term,
  );
  if (!hasUtm && !referrer_host) {
    return null;
  }

  const snapshot: UtmSnapshot = {
    ...(utm_source ? { utm_source } : {}),
    ...(utm_medium ? { utm_medium } : {}),
    ...(utm_campaign ? { utm_campaign } : {}),
    ...(utm_content ? { utm_content } : {}),
    ...(utm_term ? { utm_term } : {}),
    ...(referrer_host ? { referrer_host } : {}),
    ...(landingPath ? { landing_path: landingPath.slice(0, 120) } : {}),
    captured_at: new Date().toISOString(),
  };

  return snapshot;
}
