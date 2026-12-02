"use client";

import { useLocale } from "next-intl";
import { RaqeemLoadingScreen } from "@/components/shared/raqeem-loading-screen";

/**
 * Unified Next.js App Router loading boundary for all public `/[locale]/**` routes.
 * Renders the exact same Raqeem pencil loading design used in the Admin Dashboard.
 */
export default function PublicLocaleLoading() {
  const locale = useLocale();
  const isAr = locale === "ar";

  return (
    <RaqeemLoadingScreen
      isAr={isAr}
      source="route-boundary"
      message={isAr ? "جارٍ تحميل الصفحة…" : "Loading page…"}
    />
  );
}
