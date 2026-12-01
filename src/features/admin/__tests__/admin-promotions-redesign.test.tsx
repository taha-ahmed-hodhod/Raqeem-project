// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import type {
  BookVariantRow,
  GovernorateRow,
  PromotionRow,
} from "@/lib/supabase/types";

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockShowToast = vi.fn();
const mockUpsertPromotionTierAction = vi.fn();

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
  upsertPromotionTierAction: (...args: unknown[]) =>
    mockUpsertPromotionTierAction(...args),
}));

import { PromotionsManagerClient } from "@/features/admin/promotions-manager-client";
import { PackagesGrid } from "@/components/shared/packages-grid";
import { OrderRequestForm } from "@/features/orders/order-request-form";
import {
  calculateOrderPricing,
  createOrderPricingSnapshot,
} from "@/features/pricing/pricing-engine";

const PROMO_2: PromotionRow = {
  min_quantity: 2,
  percent: 10,
  active: true,
  title_ar: "خصم 10% عند طلب كتابين",
  title_en: "10% off when ordering 2 books",
  starts_at: null,
  ends_at: null,
  updated_at: "2026-12-01T00:00:00Z",
};

const PROMO_3: PromotionRow = {
  min_quantity: 3,
  percent: 20,
  active: true,
  title_ar: "خصم 20% عند طلب 3 كتب أو أكثر",
  title_en: "20% off when ordering 3 or more books",
  starts_at: null,
  ends_at: null,
  updated_at: "2026-12-01T00:00:00Z",
};

const BOOK_12_200: BookVariantRow = {
  page_count: 12,
  price_piastres: 20000,
  price_egp: 200,
  active: true,
  title_ar: "كتاب تلوين 12 صفحة",
  title_en: "12-Page Coloring Book",
  updated_at: "2026-12-01T00:00:00Z",
};

const BOOK_24_350: BookVariantRow = {
  page_count: 24,
  price_piastres: 35000,
  price_egp: 350,
  active: true,
  title_ar: "كتاب تلوين 24 صفحة",
  title_en: "24-Page Coloring Book",
  updated_at: "2026-12-01T00:00:00Z",
};

const CAIRO_60: GovernorateRow = {
  code: "cairo",
  name_ar: "القاهرة",
  name_en: "Cairo",
  fee_piastres: 6000,
  active: true,
  sort_order: 1,
  updated_at: "2026-12-01T00:00:00Z",
};

describe("Admin PromotionsManagerClient & DiscountTierCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("updates dynamic golden discount badge ONLY after save, uses Toggle (no checkbox), and preserves other cards' drafts", async () => {
    mockUpsertPromotionTierAction.mockResolvedValue({
      ok: true,
      promotion: {
        ...PROMO_2,
        percent: 15,
        title_ar: "خصم 15% عند طلب كتابين",
        updated_at: "2026-12-01T01:00:00Z",
      },
    });

    const { container } = render(
      <PromotionsManagerClient initialPromotions={[PROMO_2, PROMO_3]} />,
    );

    // Zero checkboxes (Toggle switches only)
    expect(container.querySelectorAll('input[type="checkbox"]').length).toBe(0);

    const badge2 = screen.getByTestId("dynamic-discount-badge-2");
    expect(badge2.textContent).toContain("10%");

    const percentInputs = screen.getAllByLabelText("نسبة الخصم المئوية (%)");
    const percent2Input = percentInputs[0]!;
    const percent3Input = percentInputs[1]!;

    // Edit card 3 (unsaved draft) AND card 2
    fireEvent.change(percent3Input, { target: { value: "25" } });
    fireEvent.change(percent2Input, { target: { value: "15" } });

    // Golden badge MUST still display 10% before saving!
    expect(badge2.textContent).toContain("10%");

    const saveButtons = screen.getAllByRole("button", {
      name: "حفظ تعديلات العرض",
    });
    fireEvent.click(saveButtons[0]!);

    await waitFor(() => {
      expect(badge2.textContent).toContain("15%");
    });

    // Card 3 unsaved draft must remain untouched
    expect((percent3Input as HTMLInputElement).value).toBe("25");
    expect(mockShowToast).toHaveBeenCalledWith({
      title: "تم حفظ تعديلات العرض بنجاح",
      variant: "success",
    });
  });

  it("adds a new 4-book 25% tier dynamically into the grid without reload", async () => {
    mockUpsertPromotionTierAction.mockResolvedValue({
      ok: true,
      promotion: {
        min_quantity: 4,
        percent: 25,
        active: true,
        title_ar: "خصم 25% عند طلب 4 كتب فأكثر",
        title_en: "25% off for 4+ books",
        starts_at: null,
        ends_at: null,
        updated_at: "2026-12-01T02:00:00Z",
      },
    });

    render(<PromotionsManagerClient initialPromotions={[PROMO_2, PROMO_3]} />);

    fireEvent.change(screen.getByLabelText("الحد الأدنى لعدد الكتب"), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText("نسبة الخصم (%)"), {
      target: { value: "25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ الشريحة" }));

    await waitFor(() => {
      expect(
        screen.getByTestId("dynamic-discount-badge-4").textContent,
      ).toContain("25%");
    });
  });

  it("requires explicit confirmation before overwriting an existing tier (3 books: 20% -> 25%)", async () => {
    mockUpsertPromotionTierAction.mockResolvedValue({
      ok: true,
      promotion: {
        ...PROMO_3,
        percent: 25,
        updated_at: "2026-12-01T03:00:00Z",
      },
    });

    render(<PromotionsManagerClient initialPromotions={[PROMO_2, PROMO_3]} />);

    fireEvent.change(screen.getByLabelText("الحد الأدنى لعدد الكتب"), {
      target: { value: "3" },
    });
    fireEvent.change(screen.getByLabelText("نسبة الخصم (%)"), {
      target: { value: "25" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ الشريحة" }));

    // Must NOT call server action before confirmation
    expect(mockUpsertPromotionTierAction).not.toHaveBeenCalled();
    expect(screen.getByText("تحديث شريحة خصم موجودة؟")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "تأكيد التحديث" }));

    await waitFor(() => {
      expect(
        screen.getByTestId("dynamic-discount-badge-3").textContent,
      ).toContain("25%");
    });
    // Still only 2 tier cards (no duplicates)
    expect(screen.getAllByRole("button", { name: "حفظ تعديلات العرض" }).length).toBe(2);
  });

  it("rejects invalid negative or >100% discounts and invalid book counts", () => {
    render(<PromotionsManagerClient initialPromotions={[PROMO_2, PROMO_3]} />);

    fireEvent.change(screen.getByLabelText("الحد الأدنى لعدد الكتب"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText("نسبة الخصم (%)"), {
      target: { value: "120" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ الشريحة" }));

    expect(mockUpsertPromotionTierAction).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});

describe("Discount Financial Rules, Snapshot Immutability & Storefront Sync", () => {
  it("matches Section 13 mandatory example: 2x200 EGP + 60 shipping = 420 at 10% (immutable) vs 400 at 15% for new orders", () => {
    // Old order at 10% discount
    const oldEstimate = calculateOrderPricing({
      items: [{ pageCount: 12, quantity: 2 }],
      bookVariants: [BOOK_12_200, BOOK_24_350],
      promotions: [PROMO_2, PROMO_3],
      governorate: CAIRO_60,
    });
    expect(oldEstimate.booksSubtotalEgp).toBe(400);
    expect(oldEstimate.appliedDiscountPercent).toBe(10);
    expect(oldEstimate.discountEgp).toBe(40);
    expect(oldEstimate.booksTotalEgp).toBe(360);
    expect(oldEstimate.shippingEgp).toBe(60);
    expect(oldEstimate.estimatedTotalEgp).toBe(420);

    const oldSnapshot = createOrderPricingSnapshot(oldEstimate);

    // Admin changes 2-book tier from 10% -> 15%
    const updatedPromo2: PromotionRow = { ...PROMO_2, percent: 15 };
    const newEstimate = calculateOrderPricing({
      items: [{ pageCount: 12, quantity: 2 }],
      bookVariants: [BOOK_12_200, BOOK_24_350],
      promotions: [updatedPromo2, PROMO_3],
      governorate: CAIRO_60,
    });

    // Previous snapshot stays immutable at 420 EGP (42000 piastres)
    expect(oldSnapshot.estimatedTotalPiastres).toBe(42000);
    // New order becomes 400 - 60 + 60 = 400 EGP (40000 piastres)
    expect(newEstimate.discountEgp).toBe(60);
    expect(newEstimate.booksTotalEgp).toBe(340);
    expect(newEstimate.estimatedTotalEgp).toBe(400);
  });

  it("applies highest qualifying active tier only (no stacking), supports 4-book 25% tier, and excludes disabled tiers", () => {
    const promo4: PromotionRow = {
      ...PROMO_3,
      min_quantity: 4,
      percent: 25,
      title_ar: "خصم 25% عند طلب 4 كتب",
    };

    // 1 book -> 0%
    const oneBook = calculateOrderPricing({
      items: [{ pageCount: 12, quantity: 1 }],
      bookVariants: [BOOK_12_200, BOOK_24_350],
      promotions: [PROMO_2, PROMO_3, promo4],
    });
    expect(oneBook.appliedDiscountPercent).toBe(0);

    // 4 books -> 25% ONLY (no stacking 10+20+25)
    const fourBooks = calculateOrderPricing({
      items: [{ pageCount: 12, quantity: 4 }],
      bookVariants: [BOOK_12_200, BOOK_24_350],
      promotions: [PROMO_2, PROMO_3, promo4],
    });
    expect(fourBooks.appliedDiscountPercent).toBe(25);
    expect(fourBooks.booksTotalEgp).toBe(600);

    // If 4-book tier is disabled, 4 books falls back to 20% (3-book active tier)
    const fourBooksDisabledTop = calculateOrderPricing({
      items: [{ pageCount: 12, quantity: 4 }],
      bookVariants: [BOOK_12_200, BOOK_24_350],
      promotions: [PROMO_2, PROMO_3, { ...promo4, active: false }],
    });
    expect(fourBooksDisabledTop.appliedDiscountPercent).toBe(20);
  });

  it("renders dynamic active tiers in PackagesGrid and alerts mid-form in OrderRequestForm when discounts change", () => {
    const promo4: PromotionRow = {
      ...PROMO_3,
      min_quantity: 4,
      percent: 25,
      title_ar: "خصم 25% لـ 4 كتب",
    };

    render(
      <PackagesGrid
        locale="ar"
        bookVariants={[BOOK_12_200, BOOK_24_350]}
        promotions={[{ ...PROMO_2, percent: 15 }, { ...PROMO_3, active: false }, promo4]}
      />,
    );

    expect(screen.getByText("كتابان: خصم 15%")).toBeTruthy();
    expect(screen.getByText("4 كتب فأكثر: خصم 25%")).toBeTruthy();
    expect(screen.queryByText(/3 كتب فأكثر/)).toBeNull();

    const { rerender } = render(
      <OrderRequestForm
        bookVariants={[BOOK_12_200, BOOK_24_350]}
        promotions={[PROMO_2, PROMO_3]}
        governorates={[CAIRO_60]}
      />,
    );

    const nameInput = screen.getByLabelText("الاسم على الغلاف *");
    fireEvent.change(nameInput, { target: { value: "آلاء" } });

    rerender(
      <OrderRequestForm
        bookVariants={[BOOK_12_200, BOOK_24_350]}
        promotions={[{ ...PROMO_2, percent: 15 }, PROMO_3]}
        governorates={[CAIRO_60]}
      />,
    );

    expect(screen.getByTestId("live-pricing-change-banner")).toBeTruthy();
    expect((nameInput as HTMLInputElement).value).toBe("آلاء");
  });
});
