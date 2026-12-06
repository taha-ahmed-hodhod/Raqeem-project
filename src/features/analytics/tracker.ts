import { readCookieConsent } from "./consent";
import {
  sanitizeAnalyticsParams,
  type SafeAnalyticsParams,
} from "./privacy-guard";

export type RaqeemAnalyticsEventName =
  | "page_view"
  | "view_item"
  | "view_gallery"
  | "view_book_story"
  | "select_package"
  | "click_order_cta"
  | "form_start"
  | "add_another_book"
  | "begin_checkout"
  | "generate_lead"
  | "click_whatsapp"
  | "click_phone"
  | "click_social_link";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    fbq?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

const FIRED_LEAD_STORAGE_PREFIX = "raqeem_lead_tracked:";

function isTrackablePublicEnvironment(): boolean {
  if (typeof window === "undefined") return false;
  // Never track Admin Dashboard routes
  if (window.location.pathname.startsWith("/admin")) return false;

  const isProd = process.env.NODE_ENV === "production";
  const debugEnabled = process.env.NEXT_PUBLIC_ANALYTICS_DEBUG === "true";
  return isProd || debugEnabled;
}

/**
 * Generates a unique, non-PII event ID used for Meta Pixel + Conversions API
 * official event deduplication.
 */
export function createDeduplicationEventId(prefix = "rqm"): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Centralized GA4 + Meta Pixel event tracker.
 * - Enforces Zero-PII sanitization
 * - Enforces Cookie Consent (analytics for GA4, marketing for Meta Pixel)
 * - Never fires on `/admin`
 * - Never fires `purchase` on order submission or deposit selection
 */
export function trackRaqeemEvent(
  eventName: RaqeemAnalyticsEventName,
  rawParams?: Record<string, unknown>,
  options?: { eventId?: string; dedupeKey?: string },
): void {
  if (!isTrackablePublicEnvironment()) return;

  const consent = readCookieConsent();
  if (!consent.analytics && !consent.marketing) return;

  // Prevent duplicate lead events on reload (e.g. /order/success refresh)
  if (options?.dedupeKey) {
    try {
      const storageKey = `${FIRED_LEAD_STORAGE_PREFIX}${options.dedupeKey}`;
      if (window.sessionStorage.getItem(storageKey) === "1") {
        return;
      }
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Continue safely if sessionStorage unavailable
    }
  }

  const safeParams: SafeAnalyticsParams = sanitizeAnalyticsParams(rawParams);

  // 1. Google Analytics 4
  if (consent.analytics && typeof window.gtag === "function") {
    try {
      window.gtag("event", eventName, safeParams);
    } catch {
      // Analytics must never break UI
    }
  }

  // 2. Meta Pixel (only if marketing consent granted)
  if (consent.marketing && typeof window.fbq === "function") {
    try {
      const eventOpts = options?.eventId
        ? { eventID: options.eventId }
        : undefined;

      switch (eventName) {
        case "page_view":
          window.fbq("track", "PageView");
          break;
        case "view_item":
        case "view_book_story":
        case "select_package":
          window.fbq("track", "ViewContent", safeParams, eventOpts);
          break;
        case "form_start":
        case "begin_checkout":
          window.fbq("track", "InitiateCheckout", safeParams, eventOpts);
          break;
        case "generate_lead":
          window.fbq("track", "Lead", safeParams, eventOpts);
          break;
        case "click_whatsapp":
        case "click_phone":
          window.fbq("track", "Contact", safeParams, eventOpts);
          break;
        default:
          window.fbq("trackCustom", eventName, safeParams, eventOpts);
          break;
      }
    } catch {
      // Marketing scripts must never break UI
    }
  }
}
