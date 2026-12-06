import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n/routing";
import { OFFICIAL_PRODUCTION_URL } from "@/lib/url";
import { RAQEEM_WHATSAPP_INTL } from "@/lib/brand";
import type { BookVariantRow } from "@/lib/supabase/types";

export const SITE_NAME = "رقيم | Raqeem";

export const DEFAULT_SEO_COPY = {
  ar: {
    title: "رقيم — طفلك بطل كتاب التلوين",
    description:
      "حوّل صورة طفلك إلى كتاب تلوين مطبوع مخصص باسمه وشخصيته واهتماماته، مع التوصيل لجميع محافظات مصر.",
    ogImage: "/og/raqeem-social-ar.jpg",
    ogImageAlt: "رقيم — طفلك بطل كتاب التلوين المطبوع المخصص في مصر",
    ogLocale: "ar_EG",
    ogLocaleAlternate: "en_US",
  },
  en: {
    title: "Raqeem — Your Child Is the Hero of Their Coloring Book",
    description:
      "Turn your child's photo into a personalized printed coloring book featuring their name, character, and favorite adventures, delivered across Egypt.",
    ogImage: "/og/raqeem-social-en.jpg",
    ogImageAlt: "Raqeem — Personalized printed children's coloring books in Egypt",
    ogLocale: "en_US",
    ogLocaleAlternate: "ar_EG",
  },
} as const;

export function isNonProductionDeployment(): boolean {
  return (
    process.env.VERCEL_ENV === "preview" ||
    process.env.VERCEL_ENV === "development"
  );
}

export function getCanonicalSiteUrl(): string {
  return OFFICIAL_PRODUCTION_URL;
}

export interface BuildPublicMetadataInput {
  locale: Locale;
  /** Path relative to /[locale], e.g. "" for home, "/works", "/about" */
  path: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  indexable?: boolean;
}

export function buildPublicPageMetadata({
  locale,
  path,
  titleAr,
  titleEn,
  descriptionAr,
  descriptionEn,
  indexable = true,
}: BuildPublicMetadataInput): Metadata {
  const isAr = locale === "ar";
  const normalizedPath = path === "/" ? "" : path.replace(/\/+$/, "");
  const baseUrl = getCanonicalSiteUrl();
  const arUrl = `${baseUrl}/ar${normalizedPath}`;
  const enUrl = `${baseUrl}/en${normalizedPath}`;
  const canonicalUrl = isAr ? arUrl : enUrl;

  const title = isAr ? titleAr : titleEn;
  const description = isAr ? descriptionAr : descriptionEn;
  const ogDefaults = isAr ? DEFAULT_SEO_COPY.ar : DEFAULT_SEO_COPY.en;
  const ogImageUrl = `${baseUrl}${ogDefaults.ogImage}`;

  const allowIndexing = indexable && !isNonProductionDeployment();

  return {
    metadataBase: new URL(baseUrl),
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        ar: arUrl,
        en: enUrl,
        "x-default": arUrl,
      },
    },
    robots: allowIndexing
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        }
      : {
          index: false,
          follow: false,
        },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: canonicalUrl,
      locale: ogDefaults.ogLocale,
      alternateLocale: [ogDefaults.ogLocaleAlternate],
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: ogDefaults.ogImageAlt,
          type: "image/jpeg",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImageUrl],
    },
  };
}

export function buildOrganizationJsonLd(socialUrls: string[] = []) {
  const baseUrl = getCanonicalSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SITE_NAME,
    url: baseUrl,
    logo: `${baseUrl}/images/logo-raqeem.png`,
    contactPoint: [
      {
        "@type": "ContactPoint",
        telephone: `+${RAQEEM_WHATSAPP_INTL}`,
        contactType: "customer service",
        areaServed: "EG",
        availableLanguage: ["Arabic", "English"],
      },
    ],
    ...(socialUrls.length > 0 ? { sameAs: socialUrls } : {}),
  };
}

export function buildWebsiteJsonLd(locale: Locale) {
  const baseUrl = getCanonicalSiteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: `${baseUrl}/${locale}`,
    inLanguage: locale === "ar" ? "ar-EG" : "en",
  };
}

export function buildBookProductsJsonLd(
  locale: Locale,
  variants: BookVariantRow[],
) {
  const baseUrl = getCanonicalSiteUrl();
  const active = variants.filter((v) => v.active && v.price_piastres > 0);
  if (active.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: active.map((variant, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      item: {
        "@type": "Product",
        name:
          locale === "ar"
            ? variant.title_ar || `كتاب تلوين مخصص (${variant.page_count} صفحة)`
            : variant.title_en ||
              `Personalized Coloring Book (${variant.page_count} Pages)`,
        description:
          locale === "ar"
            ? DEFAULT_SEO_COPY.ar.description
            : DEFAULT_SEO_COPY.en.description,
        image: `${baseUrl}${locale === "ar" ? DEFAULT_SEO_COPY.ar.ogImage : DEFAULT_SEO_COPY.en.ogImage}`,
        brand: {
          "@type": "Brand",
          name: SITE_NAME,
        },
        offers: {
          "@type": "Offer",
          priceCurrency: "EGP",
          price: (variant.price_piastres / 100).toFixed(2),
          availability: "https://schema.org/InStock",
          url: `${baseUrl}/${locale}/order?pages=${variant.page_count}`,
        },
      },
    })),
  };
}

export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
