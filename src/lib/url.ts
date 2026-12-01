/**
 * Centralized Canonical Production URL & Safe Redirect Helpers.
 *
 * - Official Production Domain: https://raqeem-project.vercel.app
 * - Never allows localhost, 127.0.0.1, or unintended preview URLs in Production emails/notifications.
 */

export const OFFICIAL_PRODUCTION_URL = "https://raqeem-project.vercel.app";

function isLocalOrInvalidHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower === "localhost" ||
    lower === "127.0.0.1" ||
    lower === "0.0.0.0" ||
    lower === "::1" ||
    lower.endsWith(".local")
  );
}

/**
 * Resolves the canonical base URL for links inside emails and notifications.
 * In Production (`NODE_ENV === "production"` or `VERCEL_ENV === "production"`),
 * any localhost/loopback or non-official preview URL is rejected in favor of
 * `OFFICIAL_PRODUCTION_URL` (`https://raqeem-project.vercel.app`).
 */
export function resolveCanonicalAppUrl(candidate?: string | null): string {
  const isProd =
    process.env.VERCEL_ENV === "production" ||
    process.env.NODE_ENV === "production";

  const raw = (
    process.env.APP_URL ||
    candidate ||
    process.env.NEXT_PUBLIC_APP_URL ||
    ""
  ).trim();

  if (raw) {
    try {
      const parsed = new URL(raw);
      const isHttps = parsed.protocol === "https:";
      const isHttp = parsed.protocol === "http:";
      if (isHttps || (!isProd && isHttp)) {
        if (!isProd) {
          return parsed.origin;
        }
        // In Production: never emit localhost or unintended Vercel preview URLs
        if (
          !isLocalOrInvalidHost(parsed.hostname) &&
          (!parsed.hostname.endsWith(".vercel.app") ||
            parsed.hostname === "raqeem-project.vercel.app")
        ) {
          return parsed.origin;
        }
      }
    } catch {
      // Invalid URL — fall through to canonical default
    }
  }

  return isProd ? OFFICIAL_PRODUCTION_URL : "http://localhost:3000";
}

/**
 * Constructs a canonical full URL for an admin order detail page.
 */
export function buildAdminOrderUrl(
  orderId?: string | null,
  candidateBaseUrl?: string | null,
): string {
  const base = resolveCanonicalAppUrl(candidateBaseUrl);
  const safeId =
    typeof orderId === "string" && /^[0-9a-f-]{36}$/i.test(orderId.trim())
      ? orderId.trim()
      : "";
  const path = safeId ? `/admin/orders/${safeId}` : "/admin/orders";
  return new URL(path, base).toString();
}

/**
 * Validates and sanitizes a post-login `next` redirect target so only safe
 * internal `/admin` paths are allowed (prevents Open Redirect attacks).
 */
export function sanitizeAdminNextPath(raw?: string | null): string {
  if (!raw || typeof raw !== "string") {
    return "/admin";
  }
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/admin") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    trimmed.includes("://") ||
    trimmed.startsWith("/admin/login")
  ) {
    return "/admin";
  }
  return trimmed;
}
