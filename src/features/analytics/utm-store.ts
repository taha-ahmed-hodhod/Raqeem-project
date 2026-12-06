import {
  extractUtmFromSearchParams,
  type OrderAttributionData,
  type UtmSnapshot,
} from "./privacy-guard";
import { readCookieConsent } from "./consent";

const FIRST_TOUCH_KEY = "raqeem_utm_first_touch_v1";
const LAST_TOUCH_KEY = "raqeem_utm_last_touch_v1";

function safeParseSnapshot(raw: string | null): UtmSnapshot | undefined {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as UtmSnapshot;
    if (parsed && typeof parsed === "object") {
      return parsed;
    }
  } catch {
    // Ignore invalid JSON
  }
  return undefined;
}

/**
 * Captures UTM campaign parameters & external referrer hostname on landing.
 * Respects user cookie consent: clears stored attribution if optional tracking is rejected.
 */
export function captureAttributionFromLocation(): void {
  if (typeof window === "undefined") return;

  const consent = readCookieConsent();
  if (consent.decided && !consent.analytics && !consent.marketing) {
    clearStoredAttribution();
    return;
  }

  const searchParams = new URLSearchParams(window.location.search);
  const snapshot = extractUtmFromSearchParams(
    searchParams,
    document.referrer,
    window.location.pathname,
  );
  if (!snapshot) return;

  try {
    // Session-scoped last touch
    window.sessionStorage.setItem(LAST_TOUCH_KEY, JSON.stringify(snapshot));

    // Persist first-touch across sessions only when consent is granted
    if (consent.analytics || consent.marketing) {
      if (!window.localStorage.getItem(FIRST_TOUCH_KEY)) {
        window.localStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(snapshot));
      }
    }
  } catch {
    // Ignore private-browsing storage exceptions
  }
}

export function clearStoredAttribution(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(FIRST_TOUCH_KEY);
    window.sessionStorage.removeItem(LAST_TOUCH_KEY);
  } catch {
    // Ignore
  }
}

export function getOrderAttributionPayload(): OrderAttributionData | undefined {
  if (typeof window === "undefined") return undefined;

  const consent = readCookieConsent();
  if (consent.decided && !consent.analytics && !consent.marketing) {
    return undefined;
  }

  try {
    const firstTouch = safeParseSnapshot(
      window.localStorage.getItem(FIRST_TOUCH_KEY),
    );
    const lastTouch = safeParseSnapshot(
      window.sessionStorage.getItem(LAST_TOUCH_KEY),
    );

    if (!firstTouch && !lastTouch) return undefined;

    return {
      ...(firstTouch ? { firstTouch } : {}),
      ...(lastTouch ? { lastTouch } : {}),
    };
  } catch {
    return undefined;
  }
}
