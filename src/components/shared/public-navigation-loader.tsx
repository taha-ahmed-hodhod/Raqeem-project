"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import { RaqeemLoadingScreen } from "@/components/shared/raqeem-loading-screen";
import { shouldTriggerPublicNavigationLoading } from "@/lib/navigation-loading";

/**
 * Tiny anti-flicker grace window (ms) before elevating from the instant top
 * progress bar to the full-screen Raqeem pencil overlay.
 *
 * - Cached/prefetched routes that resolve in <120ms finish seamlessly without
 *   any jarring flash.
 * - Real network/server navigations immediately reveal the unified Raqeem
 *   loading screen and dismiss it the instant the new route commits.
 */
const OVERLAY_GRACE_MS = 120;

/**
 * Safety ceiling (ms): if a navigation is silently aborted or stalls on a dead
 * connection, transition to an actionable Retry/Close error card rather than
 * spinning indefinitely.
 */
const NAVIGATION_TIMEOUT_MS = 15_000;

interface PendingNavigationState {
  fromRouteKey: string;
  targetPath: string;
  showOverlay: boolean;
  error: string | null;
}

/**
 * Public-site real navigation loading observer for Next.js App Router.
 *
 * - Gives immediate 0ms visual feedback (slim brand progress bar at top edge)
 *   the instant a real internal public route link is clicked.
 * - Elevates to the unified `RaqeemLoadingScreen` (same design as Admin
 *   Dashboard) if the target route is still fetching after `OVERLAY_GRACE_MS`.
 * - Dismisses instantaneously when the target route commits (never holds a
 *   fixed artificial timer).
 * - Yields automatically if Next.js `loading.tsx` (`data-raqeem-route-loading`)
 *   is already mounted so two overlays never stack.
 * - Handles offline drops, bfcache (`pageshow`), rapid consecutive clicks, and
 *   browser Back/Forward cleanly.
 */
export function PublicNavigationLoader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();
  const locale = useLocale();
  const isAr = locale === "ar";

  const currentRouteKey = `${pathname}?${searchParams.toString()}`;
  const [pending, setPending] = useState<PendingNavigationState | null>(null);

  const graceTimerRef = useRef<number | null>(null);
  const timeoutTimerRef = useRef<number | null>(null);
  const currentRouteKeyRef = useRef(currentRouteKey);

  useEffect(() => {
    currentRouteKeyRef.current = currentRouteKey;
  }, [currentRouteKey]);

  const clearTimers = useCallback(() => {
    if (graceTimerRef.current !== null) {
      window.clearTimeout(graceTimerRef.current);
      graceTimerRef.current = null;
    }
    if (timeoutTimerRef.current !== null) {
      window.clearTimeout(timeoutTimerRef.current);
      timeoutTimerRef.current = null;
    }
  }, []);

  // Clear timers immediately whenever the committed route changes or on unmount
  useEffect(() => {
    clearTimers();
    return clearTimers;
  }, [currentRouteKey, clearTimers]);

  const startTrackingNavigation = useCallback(
    (targetPath: string) => {
      clearTimers();
      const fromRouteKey = currentRouteKeyRef.current;

      // Immediately surface offline message instead of spinning forever
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setPending({
          fromRouteKey,
          targetPath,
          showOverlay: true,
          error: isAr
            ? "يبدو أنك غير متصل بالإنترنت حاليًا. تحقق من الاتصال ثم حاول مرة أخرى."
            : "You appear to be offline. Please check your internet connection and try again.",
        });
        return;
      }

      setPending({
        fromRouteKey,
        targetPath,
        showOverlay: false,
        error: null,
      });

      graceTimerRef.current = window.setTimeout(() => {
        // Yield if Next.js route loading.tsx is already visible
        const routeBoundaryActive = Boolean(
          document.querySelector('[data-raqeem-route-loading="true"]'),
        );
        if (routeBoundaryActive) return;

        setPending((prev) =>
          prev && prev.fromRouteKey === currentRouteKeyRef.current
            ? { ...prev, showOverlay: true }
            : prev,
        );
      }, OVERLAY_GRACE_MS);

      timeoutTimerRef.current = window.setTimeout(() => {
        setPending((prev) =>
          prev && prev.fromRouteKey === currentRouteKeyRef.current
            ? {
                ...prev,
                showOverlay: true,
                error: isAr
                  ? "استغرق تحميل الصفحة وقتًا أطول من المعتاد. تحقق من اتصالك بالإنترنت وحاول مجددًا."
                  : "Loading this page took longer than expected. Please check your connection and try again.",
              }
            : prev,
        );
      }, NAVIGATION_TIMEOUT_MS);
    },
    [clearTimers, isAr],
  );

  // Capture internal public link clicks + handle offline / bfcache events
  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const shouldTrigger = shouldTriggerPublicNavigationLoading({
        href: anchor.getAttribute("href"),
        currentHref: window.location.href,
        target: anchor.getAttribute("target"),
        download: anchor.hasAttribute("download"),
        noLoader: anchor.getAttribute("data-no-nav-loader") === "true",
        defaultPrevented: event.defaultPrevented,
        button: event.button,
        metaKey: event.metaKey,
        ctrlKey: event.ctrlKey,
        shiftKey: event.shiftKey,
        altKey: event.altKey,
      });

      if (!shouldTrigger) return;

      const resolved = new URL(
        anchor.getAttribute("href") ?? "/",
        window.location.href,
      );
      startTrackingNavigation(`${resolved.pathname}${resolved.search}${resolved.hash}`);
    }

    function handleOffline() {
      setPending((prev) => {
        if (!prev || prev.fromRouteKey !== currentRouteKeyRef.current) {
          return prev;
        }
        clearTimers();
        return {
          ...prev,
          showOverlay: true,
          error: isAr
            ? "انقطع الاتصال بالإنترنت أثناء تحميل الصفحة. تحقق من الاتصال ثم أعد المحاولة."
            : "Your internet connection dropped while loading this page. Please reconnect and try again.",
        };
      });
    }

    function handlePageShow() {
      clearTimers();
      setPending(null);
    }

    document.addEventListener("click", handleDocumentClick, true);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [startTrackingNavigation, clearTimers, isAr]);

  // Derived active state: automatically false the instant Next.js commits the new route!
  const isActive =
    pending !== null && pending.fromRouteKey === currentRouteKey;

  if (!isActive) {
    return null;
  }

  return (
    <>
      {/* 0ms instant top progress bar while waiting for the grace threshold */}
      {!pending.error && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[195] h-[3px] overflow-hidden bg-[#E9DCF9]/80"
        >
          <div className="raqeem-nav-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#6324C5] via-[#9B51E0] to-[#FFC928]" />
        </div>
      )}

      {/* Unified full-screen Raqeem Loading Screen */}
      {pending.showOverlay && (
        <RaqeemLoadingScreen
          isAr={isAr}
          source="navigation"
          error={pending.error}
          onRetry={() => {
            const target = pending.targetPath;
            startTrackingNavigation(target);
            router.push(target);
          }}
          onClose={() => {
            clearTimers();
            setPending(null);
          }}
        />
      )}
    </>
  );
}
