// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type { BookVariantRow } from "@/lib/supabase/types";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockShowToast = vi.fn();
const mockUpdateBookVariantPriceAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/lib/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

vi.mock("next-intl", () => ({
  useLocale: () => "ar",
}));

vi.mock("@/components/shared/toast-provider", () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

vi.mock("@/features/admin/actions", () => ({
  updateBookVariantPriceAction: (...args: unknown[]) =>
    mockUpdateBookVariantPriceAction(...args),
}));

import { BookPackagePricingCard } from "@/features/admin/book-package-pricing-card";
import { HeroInteractiveSection } from "@/components/shared/hero-interactive-section";
import { PackagesGrid } from "@/components/shared/packages-grid";
import { OrderRequestForm } from "@/features/orders/order-request-form";
import {
  calculateOrderPricing,
  createOrderPricingSnapshot,
} from "@/features/pricing/pricing-engine";

const VARIANT_12: BookVariantRow = {
  page_count: 12,
  price_piastres: 20000,
  price_egp: 200,
  active: true,
  title_ar: "كتاب تلوين 12 صفحة",
  title_en: "12-Page Coloring Book",
  updated_at: "2026-12-01T00:00:00Z",
};

const VARIANT_24: BookVariantRow = {
  page_count: 24,
  price_piastres: 35000,
  price_egp: 350,
  active: true,
  title_ar: "كتاب تلوين 24 صفحة",
  title_en: "24-Page Coloring Book",
  updated_at: "2026-12-01T00:00:00Z",
};

describe("BookPackagePricingCard (Admin Pricing Redesign)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("keeps saved price badge unchanged while typing, updates after save, and uses single Toggle (no checkbox)", async () => {
    mockUpdateBookVariantPriceAction.mockResolvedValue({
      ok: true,
      variant: {
        page_count: 12,
        price_egp: 250,
        price_piastres: 25000,
        title_ar: "كتاب تلوين 12 صفحة",
        title_en: "12-Page Coloring Book",
        active: true,
      },
    });

    const { container } = render(<BookPackagePricingCard variant={VARIANT_12} />);

    // Must have ZERO checkboxes (Toggle only)
    expect(container.querySelectorAll('input[type="checkbox"]').length).toBe(0);
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("true");

    const badge = screen.getByTestId("saved-price-badge-12");
    expect(badge.textContent).toContain("السعر الحالي: 200 ج.م");

    const priceInput = screen.getByLabelText("السعر بالجنيه المصري (EGP)");
    fireEvent.change(priceInput, { target: { value: "250" } });

    // Badge MUST stay at 200 until Save succeeds, and dirty badge appears
    expect(badge.textContent).toContain("السعر الحالي: 200 ج.م");
    expect(screen.getByText("تعديلات غير محفوظة")).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: "حفظ تعديلات باقة 12 صفحة" }),
    );

    await waitFor(() => {
      expect(mockUpdateBookVariantPriceAction).toHaveBeenCalledTimes(1);
    });

    expect(badge.textContent).toContain("السعر الحالي: 250 ج.م");
    expect(screen.queryByText("تعديلات غير محفوظة")).toBeNull();
    expect(mockShowToast).toHaveBeenCalledWith({
      title: "تم حفظ تعديلات الباقة بنجاح",
      variant: "success",
    });
  });

  it("keeps 24-page unsaved edits intact when saving 12-page card", async () => {
    mockUpdateBookVariantPriceAction.mockResolvedValue({
      ok: true,
      variant: {
        page_count: 12,
        price_egp: 220,
        price_piastres: 22000,
        title_ar: "كتاب تلوين 12 صفحة",
        title_en: "12-Page Coloring Book",
        active: true,
      },
    });

    render(
      <div>
        <BookPackagePricingCard variant={VARIANT_12} />
        <BookPackagePricingCard variant={VARIANT_24} />
      </div>,
    );

    const priceInputs = screen.getAllByLabelText("السعر بالجنيه المصري (EGP)");
    const input12 = priceInputs[0]!;
    const input24 = priceInputs[1]!;
    fireEvent.change(input24, { target: { value: "390" } });
    fireEvent.change(input12, { target: { value: "220" } });

    fireEvent.click(
      screen.getByRole("button", { name: "حفظ تعديلات باقة 12 صفحة" }),
    );

    await waitFor(() => {
      expect(screen.getByTestId("saved-price-badge-12").textContent).toContain(
        "220",
      );
    });

    // 24-page unsaved input and dirty state must remain untouched
    expect((input24 as HTMLInputElement).value).toBe("390");
    expect(screen.getByTestId("saved-price-badge-24").textContent).toContain(
      "350",
    );
    expect(screen.getByText("تعديلات غير محفوظة")).toBeTruthy();
  });

  it("rejects negative price without calling server action", () => {
    render(<BookPackagePricingCard variant={VARIANT_12} />);

    const priceInput = screen.getByLabelText("السعر بالجنيه المصري (EGP)");
    fireEvent.change(priceInput, { target: { value: "-50" } });
    fireEvent.click(
      screen.getByRole("button", { name: "حفظ تعديلات باقة 12 صفحة" }),
    );

    expect(mockUpdateBookVariantPriceAction).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("أكبر من صفر");
  });

  it("preserves edits on save failure and toggles unavailable label cleanly", async () => {
    mockUpdateBookVariantPriceAction.mockResolvedValue({
      ok: false,
      error: "تعذّر حفظ تعديلات الباقة. يرجى المحاولة مرة أخرى.",
    });

    render(<BookPackagePricingCard variant={VARIANT_12} />);

    fireEvent.click(screen.getByRole("switch"));
    expect(screen.getByText("الباقة غير متاحة للطلب حاليًا")).toBeTruthy();

    const priceInput = screen.getByLabelText("السعر بالجنيه المصري (EGP)");
    fireEvent.change(priceInput, { target: { value: "275" } });
    fireEvent.click(
      screen.getByRole("button", { name: "حفظ تعديلات باقة 12 صفحة" }),
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeTruthy();
    });

    // Edits remain intact after failure
    expect((priceInput as HTMLInputElement).value).toBe("275");
    expect(screen.getByRole("switch").getAttribute("aria-checked")).toBe("false");
  });
});

describe("Storefront Sync, Mid-Form Price Update & Historical Snapshots", () => {
  it("reflects updated live prices in Hero and PackagesGrid and hides disabled packages", () => {
    const updated12: BookVariantRow = {
      ...VARIANT_12,
      price_egp: 260,
      price_piastres: 26000,
      title_ar: "كتاب تلوين مميز 12 صفحة",
    };
    const disabled24: BookVariantRow = {
      ...VARIANT_24,
      active: false,
    };

    render(
      <div>
        <HeroInteractiveSection bookVariants={[updated12, disabled24]} />
        <PackagesGrid
          locale="ar"
          bookVariants={[updated12, disabled24]}
          promotions={[]}
        />
      </div>,
    );

    expect(screen.getByText("كتاب تلوين مميز 12 صفحة")).toBeTruthy();
    expect(screen.getAllByText(/260/).length).toBeGreaterThanOrEqual(2);
    // Disabled 24-page package is hidden from both Hero and PackagesGrid
    expect(screen.queryByText("اطلب باقة 24 صفحة")).toBeNull();
  });

  it("shows unavailable state in OrderRequestForm when all packages are disabled", () => {
    render(
      <OrderRequestForm
        bookVariants={[
          { ...VARIANT_12, active: false },
          { ...VARIANT_24, active: false },
        ]}
        promotions={[]}
        governorates={[]}
      />,
    );

    expect(screen.getByText("لا توجد باقات متاحة للطلب حاليًا")).toBeTruthy();
  });

  it("alerts customer when package price changes mid-form without losing entered data", () => {
    const { rerender } = render(
      <OrderRequestForm
        bookVariants={[VARIANT_12, VARIANT_24]}
        promotions={[]}
        governorates={[]}
      />,
    );

    const coverNameInput = screen.getByLabelText("الاسم على الغلاف *");
    fireEvent.change(coverNameInput, { target: { value: "ياسين" } });

    // Simulate live admin price update via PublicLiveSync router.refresh()
    rerender(
      <OrderRequestForm
        bookVariants={[
          { ...VARIANT_12, price_egp: 250, price_piastres: 25000 },
          VARIANT_24,
        ]}
        promotions={[]}
        governorates={[]}
      />,
    );

    expect(screen.getByTestId("live-pricing-change-banner")).toBeTruthy();
    expect((coverNameInput as HTMLInputElement).value).toBe("ياسين");
  });

  it("keeps previous order price snapshot immutable when package price changes for new orders", () => {
    // 1. Order created when 12-page book is 200 EGP
    const oldEstimate = calculateOrderPricing({
      items: [{ pageCount: 12, quantity: 1 }],
      bookVariants: [VARIANT_12, VARIANT_24],
      promotions: [],
      governorate: null,
    });
    const oldOrderSnapshot = createOrderPricingSnapshot(oldEstimate);

    // 2. Admin changes 12-page price to 250 EGP
    const updated12: BookVariantRow = {
      ...VARIANT_12,
      price_egp: 250,
      price_piastres: 25000,
    };
    const newEstimate = calculateOrderPricing({
      items: [{ pageCount: 12, quantity: 2 }],
      bookVariants: [updated12, VARIANT_24],
      promotions: [
        {
          min_quantity: 2,
          percent: 10,
          active: true,
          title_ar: "خصم 10%",
          title_en: "10% off",
          starts_at: null,
          ends_at: null,
          updated_at: "2026-12-01T00:00:00Z",
        },
      ],
      governorate: null,
    });

    // Previous order snapshot stays at 200 EGP (20000 piastres)
    expect(oldOrderSnapshot.booksTotalPiastres).toBe(20000);
    // New order of 2 x 250 EGP with 10% discount = 500 - 50 = 450 EGP (45000 piastres)
    expect(newEstimate.booksTotalPiastres).toBe(45000);
    expect(newEstimate.discountPiastres).toBe(5000);
  });
});
