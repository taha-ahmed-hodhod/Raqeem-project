import { Suspense, type ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { isRtlLocale, routing, type Locale } from "@/lib/i18n/routing";
import { AnnouncementBar } from "@/components/shared/announcement-bar";
import { SiteHeader } from "@/components/shared/site-header";
import { SiteFooter } from "@/components/shared/site-footer";
import { ToastProvider } from "@/components/shared/toast-provider";
import { PublicLiveSync } from "@/components/shared/public-live-sync";
import { PublicNavigationLoader } from "@/components/shared/public-navigation-loader";
import {
  getAnnouncementBarContent,
  getSeoDescriptionContent,
} from "@/features/content/cms-data";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: "#6324C5",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    return {};
  }

  const [t, seoDescription] = await Promise.all([
    getTranslations({ locale, namespace: "metadata" }),
    getSeoDescriptionContent(),
  ]);

  const resolvedDescription =
    (locale === "ar" ? seoDescription.ar : seoDescription.en) || t("description");

  return {
    title: t("title"),
    description: resolvedDescription,
    manifest: "/manifest.webmanifest",
    icons: {
      icon: "/icons/admin-icon-192.png",
      apple: "/icons/admin-icon-192.png",
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: "default",
      title: locale === "ar" ? "رقيم" : "Raqeem",
    },
    alternates: {
      canonical: `/${locale}`,
      languages: {
        ar: "/ar",
        en: "/en",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const [messages, announcementBar] = await Promise.all([
    getMessages(),
    getAnnouncementBarContent(),
  ]);
  const dir = isRtlLocale(locale as Locale) ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={dir}
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <body
        suppressHydrationWarning
        className="flex min-h-dvh flex-col bg-[#F8F5FF] text-[#1e182e] antialiased"
      >
        <NextIntlClientProvider messages={messages}>
          <ToastProvider>
            <PublicLiveSync />
            <Suspense fallback={null}>
              <PublicNavigationLoader />
            </Suspense>
            <div className="sticky top-0 z-50 w-full">
              <AnnouncementBar
                initialEnabled={announcementBar.enabled}
                customTextAr={announcementBar.ar}
                customTextEn={announcementBar.en}
              />
              <SiteHeader />
            </div>
            <main className="min-h-screen w-full flex-1 bg-[#F8F5FF]">
              {children}
            </main>
            <SiteFooter />
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
