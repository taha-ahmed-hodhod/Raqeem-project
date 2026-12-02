import { getTranslations, setRequestLocale } from "next-intl/server";
import { Pencil } from "lucide-react";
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
import { OrderRequestForm } from "@/features/orders/order-request-form";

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

  return (
    <div className="flex w-full flex-col">
      {/* Promotional Poster Popup (shown once per session when enabled in Admin) */}
      <PromotionalPosterPopup poster={cmsData.posterPopup} />

      {/* 1. Hero Section (Live Admin-editable Hero Text & Image) */}
      {vis.hero && (
        <HeroInteractiveSection
          bookVariants={cmsData.bookVariants}
          titleOverride={titleOverride}
          subtitleOverride={subtitleOverride}
          heroImageUrl={cmsData.heroOverrides.imageUrl}
        />
      )}

      {/* 2. Why Raqeem? Open Coloring Book Spread (live Admin promotions synced) */}
      {vis.benefits && (
        <WhyRaqeemBookSection
          locale={typedLocale}
          promotions={cmsData.promotions}
          copy={whyRaqeemCopy}
        />
      )}

      {/* 3. Transformation Portfolio / Wooden Bookshelf ("أبطال من عالم رقيم") */}
      {vis.featuredWorks && (
        <section id="portfolio-section" className="w-full bg-[#F8F5FF] py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
            <PortfolioBookshelfSection
              items={selectHomePortfolioItems(portfolioItems)}
            />
          </div>
        </section>
      )}

      {/* 4. Pricing & Special Offers (باقات كتب التلوين المخصصة) */}
      {vis.packages && (
        <section id="pricing-section" className="w-full bg-white py-16">
          <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 sm:px-6 lg:px-10">
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-2 text-center">
              <h2 className="text-[28px] leading-[1.3] font-extrabold text-[#43158C] sm:text-[36px] lg:text-[42px]">
                {isAr
                  ? "باقات كتب التلوين المخصصة"
                  : t("pricingSection.title")}
              </h2>
              <div
                aria-hidden="true"
                className="flex items-center justify-center gap-2"
              >
                <span className="h-1.5 w-36 rounded-full bg-gradient-to-r from-[#FFC928]/40 via-[#FFC928] to-[#F59E0B] sm:w-44" />
                <Pencil className="h-5 w-5 -rotate-12 text-[#F59E0B]" />
              </div>
            </div>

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
        <div className="w-full bg-[#F8F5FF]">
          <ScrollReveal>
            <ReviewsCarouselSection reviews={cmsData.reviews} />
          </ScrollReveal>
        </div>
      )}

      {/* 6. Embedded Order Form Section ("اطلب كتابك الآن") */}
      {vis.orderForm && (
        <section
          id="order-form-section"
          className="w-full border-y border-[#E7DAF5] bg-gradient-to-b from-[#EFE3FF]/75 via-[#F6F0FF] to-[#EFE3FF]/75 py-16"
        >
          <ScrollReveal className="mx-auto flex max-w-6xl flex-col gap-8 px-4 sm:px-6 lg:px-10">
            <div className="flex flex-col items-center gap-2 text-center">
              <h2 className="text-[30px] leading-[1.3] font-black text-[#4B127A] sm:text-[38px] lg:text-[42px]">
                {isAr ? "اطلب كتابك الآن" : "Order Your Book Now"}
              </h2>
              <div
                aria-hidden="true"
                className="flex items-center justify-center gap-2"
              >
                <span className="h-1.5 w-36 rounded-full bg-gradient-to-r from-[#FFC928]/40 via-[#FFC928] to-[#F59E0B] sm:w-44" />
                <Pencil className="h-5 w-5 -rotate-12 text-[#F59E0B]" />
              </div>
              <p className="mt-1 max-w-lg text-[15px] leading-[1.75] font-bold text-[#523970] sm:text-[16px]">
                {isAr
                  ? "املأ البيانات التالية لنفسك أو لمن تحب وسيتواصل معك فريق رقيم لتأكيد التفاصيل والشحن."
                  : "Fill in the details below for yourself or a loved one and the Raqeem team will confirm everything."}
              </p>
            </div>

            <OrderRequestForm
              initialPageCount={12}
              bookVariants={cmsData.bookVariants}
              promotions={cmsData.promotions}
              governorates={cmsData.governorates}
            />
          </ScrollReveal>
        </section>
      )}

      {/* 7. Social Media Follow Section (Admin-Managed Links) */}
      {vis.socialFollow && (
        <div className="w-full bg-[#F8F5FF]">
          <ScrollReveal>
            <SocialFollowSection
              locale={typedLocale}
              links={cmsData.socialLinks}
            />
          </ScrollReveal>
        </div>
      )}
    </div>
  );
}
