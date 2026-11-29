import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  WhyRaqeemBookSection,
  formatFamilyDiscountsDescription,
} from "../why-raqeem-book-section";
import type { PromotionRow } from "@/lib/supabase/types";
import arMessages from "@/messages/ar.json";

const basePromo = (
  minQty: number,
  percent: number,
  active = true,
): PromotionRow => ({
  min_quantity: minQty,
  percent,
  active,
  title_ar: `خصم ${percent}%`,
  title_en: `${percent}% off`,
  starts_at: null,
  ends_at: null,
  updated_at: "2026-01-01T00:00:00Z",
});

describe("WhyRaqeemBookSection", () => {
  it("formats live admin promotions dynamically in Arabic and English", () => {
    const defaultPromos = [basePromo(2, 10), basePromo(3, 20)];
    expect(
      formatFamilyDiscountsDescription(defaultPromos, "ar", "fallback"),
    ).toBe("١٠٪ على كتابين و٢٠٪ على ٣ كتب أو أكتر.");
    expect(
      formatFamilyDiscountsDescription(defaultPromos, "en", "fallback"),
    ).toBe("10% off 2 books & 20% off 3+ books.");

    const updatedPromos = [basePromo(2, 15), basePromo(4, 25)];
    expect(
      formatFamilyDiscountsDescription(updatedPromos, "ar", "fallback"),
    ).toBe("١٥٪ على كتابين و٢٥٪ على ٤ كتب أو أكتر.");

    expect(
      formatFamilyDiscountsDescription(
        [basePromo(2, 10, false)],
        "ar",
        "fallback",
      ),
    ).toBe("fallback");
  });

  it("renders all 6 features paired with their exact extracted illustrations", () => {
    const copy = {
      title: arMessages.home.whyRaqeem.title,
      subtitle: arMessages.home.whyRaqeem.subtitle,
      cards: {
        hero: arMessages.home.whyRaqeem.cards.hero,
        customArt: arMessages.home.whyRaqeem.cards.customArt,
        pageOptions: arMessages.home.whyRaqeem.cards.pageOptions,
        printQuality: arMessages.home.whyRaqeem.cards.printQuality,
        egyptDelivery: arMessages.home.whyRaqeem.cards.egyptDelivery,
        familyOffers: {
          title: arMessages.home.whyRaqeem.cards.familyOffers.title,
          fallbackDescription:
            arMessages.home.whyRaqeem.cards.familyOffers.description,
          alt: arMessages.home.whyRaqeem.cards.familyOffers.alt,
        },
      },
    };

    render(
      <WhyRaqeemBookSection
        locale="ar"
        promotions={[basePromo(2, 10), basePromo(3, 20)]}
        copy={copy}
      />,
    );

    expect(
      screen.getByText("هدية تصنع ابتسامة وتنمّي مهارات حقيقية"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("وقت بعيد عن الشاشة، وحكاية بطلها طفلك."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("١٠٪ على كتابين و٢٠٪ على ٣ كتب أو أكتر."),
    ).toBeInTheDocument();

    const expectedImages = [
      { alt: copy.cards.hero.alt, src: "/images/features/feature-hero-book.png" },
      { alt: copy.cards.customArt.alt, src: "/images/features/feature-custom-art.png" },
      { alt: copy.cards.pageOptions.alt, src: "/images/features/feature-page-options.png" },
      { alt: copy.cards.printQuality.alt, src: "/images/features/feature-print-quality.png" },
      { alt: copy.cards.egyptDelivery.alt, src: "/images/features/feature-egypt-delivery.png" },
      { alt: copy.cards.familyOffers.alt, src: "/images/features/feature-family-offers.png" },
    ];

    for (const img of expectedImages) {
      expect(screen.getByAltText(img.alt)).toHaveAttribute("src", img.src);
    }
  });
});
