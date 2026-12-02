import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { shouldTriggerPublicNavigationLoading } from "@/lib/navigation-loading";
import { RaqeemLoadingScreen } from "@/components/shared/raqeem-loading-screen";
import { AdminTransitionScreen } from "@/components/shared/admin-transition-screen";

const ORIGIN = "https://raqeem-project.vercel.app";

describe("shouldTriggerPublicNavigationLoading", () => {
  it("triggers for real internal public route transitions and locale switches", () => {
    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/ar/works",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(true);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/ar/portfolio/hero-story",
        currentHref: `${ORIGIN}/ar/works`,
      }),
    ).toBe(true);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/en",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(true);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/ar/order?pages=24",
        currentHref: `${ORIGIN}/ar/order`,
      }),
    ).toBe(true);
  });

  it("ignores same-page anchors, external links, WhatsApp, modified clicks, and /admin routes", () => {
    // Same-page section anchor links
    expect(
      shouldTriggerPublicNavigationLoading({
        href: "#order-form-section",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(false);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/ar#pricing-section",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(false);

    // External / WhatsApp / tel / mailto
    expect(
      shouldTriggerPublicNavigationLoading({
        href: "https://wa.me/201038639918",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(false);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "tel:01038639918",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(false);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "mailto:hello@raqeem.eg",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(false);

    // Admin routes (handled by AdminTransitionScreen)
    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/admin",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(false);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/admin/login",
        currentHref: `${ORIGIN}/ar`,
      }),
    ).toBe(false);

    // New tab, download, modifier keys, or opt-out attribute
    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/ar/about",
        currentHref: `${ORIGIN}/ar`,
        target: "_blank",
      }),
    ).toBe(false);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/ar/about",
        currentHref: `${ORIGIN}/ar`,
        ctrlKey: true,
      }),
    ).toBe(false);

    expect(
      shouldTriggerPublicNavigationLoading({
        href: "/ar/about",
        currentHref: `${ORIGIN}/ar`,
        noLoader: true,
      }),
    ).toBe(false);
  });
});

describe("Shared RaqeemLoadingScreen & AdminTransitionScreen", () => {
  it("renders the unified lavender pencil loading screen in Arabic RTL & English LTR", () => {
    const { rerender } = render(<RaqeemLoadingScreen isAr />);

    const status = screen.getByRole("status");
    expect(status.getAttribute("dir")).toBe("rtl");
    expect(status.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByText("جارٍ تحميل الصفحة…")).toBeTruthy();
    expect(screen.getByAltText("رقيم")).toBeTruthy();

    rerender(<RaqeemLoadingScreen isAr={false} />);
    expect(screen.getByRole("status").getAttribute("dir")).toBe("ltr");
    expect(screen.getByText("Loading page…")).toBeTruthy();
  });

  it("renders error recovery actions without getting stuck in aria-busy state", () => {
    const onRetry = vi.fn();
    const onClose = vi.fn();

    render(
      <RaqeemLoadingScreen
        isAr
        error="لا يوجد اتصال بالإنترنت"
        onRetry={onRetry}
        onClose={onClose}
      />,
    );

    expect(screen.getByRole("status").getAttribute("aria-busy")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    fireEvent.click(screen.getByRole("button", { name: "إغلاق" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("keeps AdminTransitionScreen delegating to the exact same shared design", () => {
    render(<AdminTransitionScreen isAr />);
    expect(screen.getByText("جارٍ فتح لوحة التحكم…")).toBeTruthy();
    expect(screen.getByRole("status").getAttribute("data-raqeem-loading-source")).toBe(
      "admin",
    );
  });
});
