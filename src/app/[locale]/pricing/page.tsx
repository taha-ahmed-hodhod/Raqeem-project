import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/lib/i18n/routing";
import { getPublicCatalogAndCmsData } from "@/features/content/cms-data";
import { PackagesGrid } from "@/components/shared/packages-grid";
import { buildPublicPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildPublicPageMetadata({
    locale: locale as Locale,
    path: "/pricing",
    titleAr: "الباقات والأسعار | رقيم — كتب تلوين مطبوعة مخصصة",
    titleEn: "Packages & Pricing | Raqeem — Personalized Coloring Books",
    descriptionAr:
      "تعرّف على أسعار باقات كتب التلوين المخصصة (12 و24 صفحة) وخصومات الكميات وباقة المؤسسات في مصر.",
    descriptionEn:
      "Explore Raqeem's personalized 12- and 24-page coloring book packages, multi-book discounts, and corporate bundles in Egypt.",
  });
}

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const typedLocale = locale as Locale;

  const [tPage, cmsData] = await Promise.all([
    getTranslations("pages.pricing"),
    getPublicCatalogAndCmsData(),
  ]);

  return (
      <div className="mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-12 md:px-6 lg:px-10 lg:py-16">
        <header className="flex max-w-2xl flex-col gap-2">
          <h1 className="text-[30px] leading-tight font-extrabold text-foreground lg:text-[42px]">
            {tPage("title")}
          </h1>
          <p className="text-base leading-relaxed text-muted-foreground">
            {tPage("subtitle")}
          </p>
        </header>

        <PackagesGrid
          locale={typedLocale}
          bookVariants={cmsData.bookVariants}
          promotions={cmsData.promotions}
        />
      </div>
      );
}
