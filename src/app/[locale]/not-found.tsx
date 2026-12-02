import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { RaqeemNotFoundScene } from "@/components/shared/raqeem-not-found-scene";
import type { Locale } from "@/lib/i18n/routing";

export const metadata: Metadata = {
  title: "404 | الصفحة غير موجودة — رقيم | Raqeem",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function LocaleNotFoundPage() {
  let locale: Locale = "ar";
  try {
    const resolved = await getLocale();
    if (resolved === "en" || resolved === "ar") {
      locale = resolved;
    }
  } catch {
    locale = "ar";
  }

  return <RaqeemNotFoundScene locale={locale} standaloneOverlay={true} />;
}
