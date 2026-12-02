export interface NavigationClickContext {
  href: string | null;
  currentHref: string;
  target?: string | null;
  download?: boolean;
  noLoader?: boolean;
  defaultPrevented?: boolean;
  button?: number;
  metaKey?: boolean;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/**
 * Determines whether clicking an `<a>` element should trigger the public
 * Raqeem page-navigation loading experience.
 *
 * Strictly returns `false` for:
 * - Same-page anchor/hash links (e.g. `#pricing-section`, `#order-form-section`)
 * - Modified clicks (Cmd/Ctrl/Shift/Alt/middle-click), `target="_blank"`, `download`
 * - External URLs (WhatsApp, Facebook, Instagram, etc.)
 * - Non-HTTP(S) schemes (`mailto:`, `tel:`, `javascript:`)
 * - `/admin` routes (handled by the dedicated AdminTransitionScreen)
 * - Links opted out via `data-no-nav-loader="true"`
 */
export function shouldTriggerPublicNavigationLoading(
  ctx: NavigationClickContext,
): boolean {
  if (ctx.defaultPrevented) return false;
  if (ctx.noLoader) return false;
  if (ctx.download) return false;
  if (ctx.metaKey || ctx.ctrlKey || ctx.shiftKey || ctx.altKey) return false;
  if (typeof ctx.button === "number" && ctx.button !== 0) return false;
  if (ctx.target && ctx.target !== "_self") return false;

  const rawHref = ctx.href?.trim();
  if (!rawHref || rawHref.startsWith("#")) return false;
  if (
    rawHref.startsWith("mailto:") ||
    rawHref.startsWith("tel:") ||
    rawHref.startsWith("javascript:") ||
    rawHref.startsWith("whatsapp:")
  ) {
    return false;
  }

  let currentUrl: URL;
  let targetUrl: URL;
  try {
    currentUrl = new URL(ctx.currentHref);
    targetUrl = new URL(rawHref, currentUrl.href);
  } catch {
    return false;
  }

  // External origins never trigger internal route loading
  if (targetUrl.origin !== currentUrl.origin) return false;

  // Admin routes have their own dedicated transition flow
  if (
    targetUrl.pathname === "/admin" ||
    targetUrl.pathname.startsWith("/admin/")
  ) {
    return false;
  }

  // Same pathname + same query string (including hash-only jumps on current page)
  if (
    targetUrl.pathname === currentUrl.pathname &&
    targetUrl.search === currentUrl.search
  ) {
    return false;
  }

  return true;
}
