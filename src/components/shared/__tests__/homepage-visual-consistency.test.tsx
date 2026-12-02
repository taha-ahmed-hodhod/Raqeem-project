import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  computeVisibleSectionBackgrounds,
  getSectionSurfaceClass,
  HOME_SECTION_ORDER,
} from "@/lib/section-alternation";
import { SectionHeading } from "@/components/shared/section-heading";
import { DEFAULT_HOME_SECTION_VISIBILITY } from "@/features/settings/section-visibility";

describe("Homepage dynamic section background alternation", () => {
  it("alternates light -> lavender across all 7 visible sections by default", () => {
    const tones = computeVisibleSectionBackgrounds(
      DEFAULT_HOME_SECTION_VISIBILITY,
      { hasSocialLinks: true },
    );

    expect(tones).toEqual({
      hero: "light",
      benefits: "lavender",
      featuredWorks: "light",
      packages: "lavender",
      reviews: "light",
      orderForm: "lavender",
      socialFollow: "light",
    });

    expect(getSectionSurfaceClass(tones.hero)).toBe("section-light");
    expect(getSectionSurfaceClass(tones.benefits)).toBe("section-lavender");
  });

  it("re-alternates dynamically when Benefits is hidden so no two adjacent sections share a color", () => {
    const tones = computeVisibleSectionBackgrounds(
      {
        ...DEFAULT_HOME_SECTION_VISIBILITY,
        benefits: false,
      },
      { hasSocialLinks: true },
    );

    expect(tones.benefits).toBeUndefined();
    expect(tones).toEqual({
      hero: "light",
      featuredWorks: "lavender",
      packages: "light",
      reviews: "lavender",
      orderForm: "light",
      socialFollow: "lavender",
    });
  });

  it("never produces identical adjacent tones across arbitrary hidden section combinations", () => {
    const scenarios = [
      { ...DEFAULT_HOME_SECTION_VISIBILITY, benefits: false, reviews: false },
      {
        ...DEFAULT_HOME_SECTION_VISIBILITY,
        hero: false,
        packages: false,
        socialFollow: false,
      },
      {
        ...DEFAULT_HOME_SECTION_VISIBILITY,
        featuredWorks: false,
        packages: false,
        reviews: false,
      },
    ];

    for (const vis of scenarios) {
      const tones = computeVisibleSectionBackgrounds(vis, {
        hasSocialLinks: true,
      });
      const visibleKeys = HOME_SECTION_ORDER.filter((k) => tones[k] !== undefined);
      for (let i = 1; i < visibleKeys.length; i++) {
        const prev = tones[visibleKeys[i - 1]!];
        const curr = tones[visibleKeys[i]!];
        expect(curr).not.toBe(prev);
      }
    }
  });
});

describe("Unified SectionHeading component", () => {
  it("renders title with decoration and omits subtitle cleanly when not provided", () => {
    const { container } = render(<SectionHeading title="باقات كتب التلوين المخصصة" />);

    const heading = screen.getByRole("heading", {
      level: 2,
      name: "باقات كتب التلوين المخصصة",
    });
    expect(heading).toBeTruthy();
    expect(container.querySelector("p")).toBeNull();
    expect(container.querySelectorAll("svg").length).toBeGreaterThanOrEqual(1);
  });

  it("renders optional subtitle in Arabic & English when provided", () => {
    render(
      <SectionHeading
        id="order-heading"
        title="اطلب كتابك الآن"
        subtitle="املأ البيانات التالية وسيتواصل معك فريق رقيم."
      />,
    );

    const heading = screen.getByRole("heading", {
      level: 2,
      name: "اطلب كتابك الآن",
    });
    expect(heading.getAttribute("id")).toBe("order-heading");
    expect(
      screen.getByText("املأ البيانات التالية وسيتواصل معك فريق رقيم."),
    ).toBeTruthy();
  });
});
