import { describe, expect, it } from "vitest";
import {
  extractUtmFromSearchParams,
  sanitizeAnalyticsParams,
  sanitizeUtmValue,
} from "@/features/analytics/privacy-guard";
import {
  buildOrganizationJsonLd,
  buildPublicPageMetadata,
  DEFAULT_SEO_COPY,
} from "@/lib/seo";
import { resolveCairoDateRange } from "@/features/analytics/ga4-data-api";

describe("Zero-PII Analytics & UTM Privacy Guard", () => {
  it("strips child/guardian PII keys and phone/email values from event parameters", () => {
    const cleaned = sanitizeAnalyticsParams({
      currency: "EGP",
      value: 350,
      num_items: 2,
      child_name: "عمر",
      childName: "Omar",
      child_age: 6,
      phone: "01038639918",
      email: "parent@example.com",
      address: "Cairo Nasr City",
      photo_path: "orders/123/abc.jpg",
      custom_note: "01012345678",
      safe_label: "12_pages",
    });

    expect(cleaned).toEqual({
      currency: "EGP",
      value: 350,
      num_items: 2,
      safe_label: "12_pages",
    });
  });

  it("extracts valid UTM campaign parameters and rejects PII inside UTM values", () => {
    const params = new URLSearchParams(
      "utm_source=instagram&utm_medium=dm&utm_campaign=comment_automation&utm_content=reel_01&utm_term=parent@test.com",
    );
    const snap = extractUtmFromSearchParams(
      params,
      "https://l.instagram.com/",
      "/ar",
    );

    expect(snap).toMatchObject({
      utm_source: "instagram",
      utm_medium: "dm",
      utm_campaign: "comment_automation",
      utm_content: "reel_01",
      referrer_host: "l.instagram.com",
      landing_path: "/ar",
    });
    expect(snap?.utm_term).toBeUndefined();
    expect(sanitizeUtmValue("01012345678")).toBeNull();
  });
});

describe("Technical SEO, Open Graph & Structured Data", () => {
  it("builds Arabic & English Open Graph metadata with official domain and 1200x630 images", () => {
    const arMeta = buildPublicPageMetadata({
      locale: "ar",
      path: "",
      titleAr: DEFAULT_SEO_COPY.ar.title,
      titleEn: DEFAULT_SEO_COPY.en.title,
      descriptionAr: DEFAULT_SEO_COPY.ar.description,
      descriptionEn: DEFAULT_SEO_COPY.en.description,
    });

    expect(arMeta.metadataBase?.toString()).toBe(
      "https://raqeem-project.vercel.app/",
    );
    expect(arMeta.alternates?.canonical).toBe(
      "https://raqeem-project.vercel.app/ar",
    );
    expect(arMeta.openGraph?.siteName).toBe("رقيم | Raqeem");
    expect(arMeta.openGraph?.locale).toBe("ar_EG");
    expect(arMeta.openGraph?.images).toEqual([
      expect.objectContaining({
        url: "https://raqeem-project.vercel.app/og/raqeem-social-ar.jpg",
        width: 1200,
        height: 630,
      }),
    ]);

    const enMeta = buildPublicPageMetadata({
      locale: "en",
      path: "/order",
      titleAr: "اطلب كتابك",
      titleEn: "Order Your Book",
      descriptionAr: "وصف",
      descriptionEn: "Order description",
    });
    expect(enMeta.alternates?.canonical).toBe(
      "https://raqeem-project.vercel.app/en/order",
    );
    expect(enMeta.openGraph?.images).toEqual([
      expect.objectContaining({
        url: "https://raqeem-project.vercel.app/og/raqeem-social-en.jpg",
        width: 1200,
        height: 630,
      }),
    ]);

    const orgLd = buildOrganizationJsonLd();
    expect(orgLd["@type"]).toBe("Organization");
    expect(orgLd.url).toBe("https://raqeem-project.vercel.app");
  });

  it("resolves Africa/Cairo business date ranges accurately", () => {
    const fixedNow = new Date("2026-12-06T10:00:00Z");
    const today = resolveCairoDateRange({ preset: "today", now: fixedNow });
    expect(today.startDate).toBe("2026-12-06");
    expect(today.endDate).toBe("2026-12-06");

    const week = resolveCairoDateRange({ preset: "7d", now: fixedNow });
    expect(week.startDate).toBe("2026-11-30");
    expect(week.endDate).toBe("2026-12-06");

    const custom = resolveCairoDateRange({
      preset: "custom",
      from: "2026-12-05",
      to: "2026-12-01",
      now: fixedNow,
    });
    expect(custom.startDate).toBe("2026-12-01");
    expect(custom.endDate).toBe("2026-12-05");
  });
});
