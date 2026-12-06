"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { useLocale } from "next-intl";
import {
  CONSENT_UPDATED_EVENT,
  DEFAULT_CONSENT_STATE,
  readCookieConsent,
  type CookieConsentState,
} from "@/features/analytics/consent";
import {
  captureAttributionFromLocation,
  clearStoredAttribution,
} from "@/features/analytics/utm-store";
import { trackRaqeemEvent } from "@/features/analytics/tracker";

const GA_MEASUREMENT_ID = (
  process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || ""
).trim();
const META_PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID || "").trim();
const ALLOW_TRACKING_IN_ENV =
  process.env.NODE_ENV === "production" ||
  process.env.NEXT_PUBLIC_ANALYTICS_DEBUG === "true";

export function MarketingScripts() {
  const locale = useLocale();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [consent, setConsent] = useState<CookieConsentState>(
    DEFAULT_CONSENT_STATE,
  );
  const lastTrackedRouteRef = useRef<string | null>(null);

  const searchString = searchParams.toString();
  const routeKey = searchString ? `${pathname}?${searchString}` : pathname;

  useEffect(() => {
    const syncConsent = () => {
      const current = readCookieConsent();
      setConsent(current);
      if (current.decided && !current.analytics && !current.marketing) {
        clearStoredAttribution();
      } else {
        captureAttributionFromLocation();
      }
    };

    syncConsent();
    window.addEventListener(CONSENT_UPDATED_EVENT, syncConsent);
    return () => {
      window.removeEventListener(CONSENT_UPDATED_EVENT, syncConsent);
    };
  }, []);

  // Capture UTM parameters on landing/navigation
  useEffect(() => {
    captureAttributionFromLocation();
  }, [routeKey]);

  // Fire single deduplicated page_view per public route transition
  useEffect(() => {
    if (!ALLOW_TRACKING_IN_ENV) return;
    if (!consent.analytics && !consent.marketing) return;
    if (pathname.startsWith("/admin")) return;

    const dedupeKey = `${routeKey}|${consent.analytics ? 1 : 0}|${consent.marketing ? 1 : 0}`;
    if (lastTrackedRouteRef.current === dedupeKey) return;
    lastTrackedRouteRef.current = dedupeKey;

    trackRaqeemEvent("page_view", {
      page_path: pathname,
      page_locale: locale,
    });

    if (pathname.endsWith("/works") || pathname.endsWith("/portfolio")) {
      trackRaqeemEvent("view_gallery", { page_locale: locale });
    }
  }, [consent.analytics, consent.marketing, locale, pathname, routeKey]);

  // Delegated lightweight tracking for WhatsApp, Phone, and Social links
  useEffect(() => {
    function handleOutboundClick(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      const href = (anchor.getAttribute("href") || "").trim();
      if (!href) return;

      if (href.startsWith("tel:")) {
        trackRaqeemEvent("click_phone", { page_locale: locale });
        return;
      }

      if (
        href.includes("/order") ||
        href === "#order-form-section" ||
        href.endsWith("#order-form-section")
      ) {
        try {
          const parsed = new URL(href, window.location.origin);
          const pagesParam = parsed.searchParams.get("pages");
          if (pagesParam === "12" || pagesParam === "24") {
            trackRaqeemEvent("select_package", {
              package_pages: Number(pagesParam),
              page_locale: locale,
            });
          }
        } catch {
          // Ignore malformed href
        }
        trackRaqeemEvent("click_order_cta", { page_locale: locale });
        return;
      }

      const lower = href.toLowerCase();
      if (lower.includes("wa.me") || lower.includes("whatsapp.com")) {
        trackRaqeemEvent("click_whatsapp", { page_locale: locale });
        return;
      }

      const socialPlatforms = [
        "instagram.com",
        "facebook.com",
        "fb.com",
        "tiktok.com",
        "youtube.com",
        "youtu.be",
      ];
      const matched = socialPlatforms.find((domain) => lower.includes(domain));
      if (matched) {
        trackRaqeemEvent("click_social_link", {
          platform: matched.split(".")[0] || "social",
          page_locale: locale,
        });
      }
    }

    document.addEventListener("click", handleOutboundClick, true);
    return () => {
      document.removeEventListener("click", handleOutboundClick, true);
    };
  }, [locale]);

  const shouldLoadGa4 =
    ALLOW_TRACKING_IN_ENV && Boolean(GA_MEASUREMENT_ID) && consent.analytics;
  const shouldLoadMetaPixel =
    ALLOW_TRACKING_IN_ENV && Boolean(META_PIXEL_ID) && consent.marketing;

  return (
    <>
      {shouldLoadGa4 && (
        <>
          <Script
            id="raqeem-ga4-loader"
            src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`}
            strategy="afterInteractive"
          />
          <Script id="raqeem-ga4-config" strategy="afterInteractive">
            {`
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              window.gtag = gtag;
              gtag('js', new Date());
              gtag('config', ${JSON.stringify(GA_MEASUREMENT_ID)}, {
                send_page_view: false,
                allow_google_signals: false,
                anonymize_ip: true
              });
            `}
          </Script>
        </>
      )}

      {shouldLoadMetaPixel && (
        <Script id="raqeem-meta-pixel" strategy="afterInteractive">
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window, document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', ${JSON.stringify(META_PIXEL_ID)});
          `}
        </Script>
      )}
    </>
  );
}
