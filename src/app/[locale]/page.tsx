import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "@/lib/i18n/routing";
import { getPublicCatalogAndCmsData } from "@/features/content/cms-data";
import {
  getPublishedPortfolioItems,
  selectHomePortfolioItems,
} from "@/features/portfolio/portfolio-data";
import { HeroInteractiveSection } from "@/components/shared/hero-interactive-section";
import { WhyRaqeemBookSection } from "@/components/shared/why-raqeem-book-section";
import { PortfolioBookshelfSection } from "@/components/shared/portfolio-bookshelf-section";
import { PackagesGrid } from "@/components/shared/packages-grid";
import { ReviewsCarouselSection } from "@/components/shared/reviews-carousel-section";
import { SocialFollowSection } from "@/components/shared/social-follow-section";
import { PromotionalPosterPopup } from "@/components/shared/promotional-poster-popup";
import { ScrollReveal } from "@/components/shared/scroll-reveal";
import { SectionHeading } from "@/components/shared/section-heading";
import { OrderRequestForm } from "@/features/orders/order-request-form";
import {
  computeVisibleSectionBackgrounds,
  getSectionSurfaceClass,
} from "@/lib/section-alternation";
import { buildBookProductsJsonLd } from "@/lib/seo";
import { JsonLdScript } from "@/components/shared/json-ld";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const typedLocale = locale as Locale;
  const isAr = typedLocale === "ar";

  const [t, cmsData, portfolioItems] = await Promise.all([
    getTranslations("home"),
    getPublicCatalogAndCmsData(),
    getPublishedPortfolioItems(),
  ]);

  const titleOverride = isAr
    ? cmsData.heroOverrides.titleAr
    : cmsData.heroOverrides.titleEn;
  const subtitleOverride = isAr
    ? cmsData.heroOverrides.subtitleAr
    : cmsData.heroOverrides.subtitleEn;

  const whyRaqeemCopy = {
    title: t("whyRaqeem.title"),
    subtitle: t("whyRaqeem.subtitle"),
    cards: {
      hero: {
        title: t("whyRaqeem.cards.hero.title"),
        description: t("whyRaqeem.cards.hero.description"),
        alt: t("whyRaqeem.cards.hero.alt"),
      },
      customArt: {
        title: t("whyRaqeem.cards.customArt.title"),
        description: t("whyRaqeem.cards.customArt.description"),
        alt: t("whyRaqeem.cards.customArt.alt"),
      },
      pageOptions: {
        title: t("whyRaqeem.cards.pageOptions.title"),
        description: t("whyRaqeem.cards.pageOptions.description"),
        alt: t("whyRaqeem.cards.pageOptions.alt"),
      },
      printQuality: {
        title: t("whyRaqeem.cards.printQuality.title"),
        description: t("whyRaqeem.cards.printQuality.description"),
        alt: t("whyRaqeem.cards.printQuality.alt"),
      },
      egyptDelivery: {
        title: t("whyRaqeem.cards.egyptDelivery.title"),
        description: t("whyRaqeem.cards.egyptDelivery.description"),
        alt: t("whyRaqeem.cards.egyptDelivery.alt"),
      },
      familyOffers: {
        title: t("whyRaqeem.cards.familyOffers.title"),
        fallbackDescription: t("whyRaqeem.cards.familyOffers.description"),
        alt: t("whyRaqeem.cards.familyOffers.alt"),
      },
    },
  };

  const vis = cmsData.sectionVisibility;
  const hasSocialLinks = cmsData.socialLinks.some(
    (item) => item.active && item.url && item.url.trim().length > 0,
  );
  const sectionTones = computeVisibleSectionBackgrounds(vis, {
    hasSocialLinks,
  });

  return (
    <div className="flex w-full flex-col">
      <JsonLdScript
        data={buildBookProductsJsonLd(typedLocale, cmsData.bookVariants)}
      />
      {/* Promotional Poster Popup (shown once per session when enabled in Admin) */}
      <PromotionalPosterPopup poster={cmsData.posterPopup} />

      {/* 1. Hero Section (Live Admin-editable Hero Text & Image) */}
      {vis.hero && (
        <HeroInteractiveSection
          bookVariants={cmsData.bookVariants}
          titleOverride={titleOverride}
          subtitleOverride={subtitleOverride}
          heroImageUrl={cmsData.heroOverrides.imageUrl}
          surfaceClassName={getSectionSurfaceClass(sectionTones.hero, "light")}
        />
      )}

      {/* 2. Why Raqeem? Open Coloring Book Spread (live Admin promotions synced) */}
      {vis.benefits && (
        <WhyRaqeemBookSection
          locale={typedLocale}
          promotions={cmsData.promotions}
          copy={whyRaqeemCopy}
          surfaceClassName={getSectionSurfaceClass(
            sectionTones.benefits,
            "lavender",
          )}
        />
      )}

      {/* 3. Transformation Portfolio / Wooden Bookshelf ("أبطال من عالم رقيم") */}
      {vis.featuredWorks && (
        <section
          id="portfolio-section"
          className={cn(
            "w-full py-11 sm:py-14 lg:py-[72px]",
            getSectionSurfaceClass(sectionTones.featuredWorks, "light"),
          )}
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <PortfolioBookshelfSection
              items={selectHomePortfolioItems(portfolioItems)}
            />
          </div>
        </section>
      )}

      {/* 4. Pricing & Special Offers (باقات كتب التلوين المخصصة) */}
      {vis.packages && (
        <section
          id="pricing-section"
          className={cn(
            "w-full py-11 sm:py-14 lg:py-[72px]",
            getSectionSurfaceClass(sectionTones.packages, "lavender"),
          )}
        >
          <div className="mx-auto flex max-w-7xl flex-col px-4 sm:px-6 lg:px-10">
            <SectionHeading
              title={
                isAr ? "باقات كتب التلوين المخصصة" : t("pricingSection.title")
              }
            />

            {/* 3 Storybook-Series Packages + Unified Shared Details Bar */}
            <ScrollReveal>
              <PackagesGrid
                locale={typedLocale}
                bookVariants={cmsData.bookVariants}
                promotions={cmsData.promotions}
              />
            </ScrollReveal>
          </div>
        </section>
      )}

      {/* 5. Customer Reviews Carousel & Submission Popup */}
      {vis.reviews && (
        <ScrollReveal>
          <ReviewsCarouselSection
            reviews={cmsData.reviews}
            surfaceClassName={getSectionSurfaceClass(
              sectionTones.reviews,
              "light",
            )}
          />
        </ScrollReveal>
      )}

      {/* 6. Embedded Order Form Section ("اطلب كتابك الآن") */}
      {vis.orderForm && (
        <section
          id="order-form-section"
          className={cn(
            "w-full py-11 sm:py-14 lg:py-[72px]",
            getSectionSurfaceClass(sectionTones.orderForm, "lavender"),
          )}
        >
          <ScrollReveal className="mx-auto flex max-w-7xl flex-col px-4 sm:px-6 lg:px-10">
            <SectionHeading
              title={isAr ? "اطلب كتابك الآن" : "Order Your Book Now"}
              subtitle={
                isAr
                  ? "املأ البيانات التالية لنفسك أو لمن تحب وسيتواصل معك فريق رقيم لتأكيد التفاصيل والشحن."
                  : "Fill in the details below for yourself or a loved one and the Raqeem team will confirm everything."
              }
            />

            <div className="mx-auto w-full max-w-6xl">
              <OrderRequestForm
                initialPageCount={12}
                bookVariants={cmsData.bookVariants}
                promotions={cmsData.promotions}
                governorates={cmsData.governorates}
              />
            </div>
          </ScrollReveal>
        </section>
      )}

      {/* 7. Social Media Follow Section (Admin-Managed Links) */}
      {vis.socialFollow && hasSocialLinks && (
        <ScrollReveal>
          <SocialFollowSection
            locale={typedLocale}
            links={cmsData.socialLinks}
            surfaceClassName={getSectionSurfaceClass(
              sectionTones.socialFollow,
              "light",
            )}
          />
        </ScrollReveal>
      )}
    </div>
  );
}
