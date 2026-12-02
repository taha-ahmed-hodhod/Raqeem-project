import type { Metadata } from "next";
import { headers } from "next/headers";
import { RaqeemNotFoundScene } from "@/components/shared/raqeem-not-found-scene";
import type { Locale } from "@/lib/i18n/routing";

export const metadata: Metadata = {
  title: "404 | الصفحة غير موجودة — رقيم",
  description:
    "عذرًا، لا يمكننا العثور على الصفحة التي تبحث عنها في موقع رقيم.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function RootNotFoundPage() {
  const hdrs = await headers();
  const intlLocale = hdrs.get("x-next-intl-locale");
  const referer = hdrs.get("referer") ?? "";
  const locale: Locale =
    intlLocale === "en" || /\/en(\/|$)/.test(referer) ? "en" : "ar";
  const dir = locale === "ar" ? "rtl" : "ltr";

  return (
    <html lang={locale} dir={dir}>
      <body className="m-0 min-h-dvh bg-[#F8F5FF] text-[#241747] antialiased">
        <RaqeemNotFoundScene locale={locale} standaloneOverlay={false} />
      </body>
    </html>
  );
}
