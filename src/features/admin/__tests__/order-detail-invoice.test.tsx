import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import {
  computeOrderFinancials,
  validateOrderForShippingInvoice,
} from "../order-financials";
import { OrderDetailWorkspace } from "@/components/admin/order-detail-workspace";
import { OrderStatusEventsCard } from "@/components/admin/order-status-events-card";
import { ToastProvider } from "@/components/shared/toast-provider";
import type {
  GovernorateRow,
  OrderItemRow,
  OrderRow,
  OrderStatusEventRow,
} from "@/lib/supabase/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("@/features/admin/actions", () => ({
  confirmOrderDepositAction: vi.fn(async () => ({ ok: true })),
  updateOrderStatusAndNotesAction: vi.fn(async () => ({ ok: true })),
}));

const BASE_ORDER: OrderRow = {
  id: "order-abc",
  reference: "RQM-123456",
  created_at: "2026-11-29T10:00:00Z",
  updated_at: "2026-11-29T10:00:00Z",
  customer_name: "منى السيد محمود",
  phone: "01038639918",
  whatsapp_phone: null,
  address: "شارع جامعة الدول العربية، المهندسين، الجيزة",
  governorate: "giza",
  notes: "الاتصال قبل الوصول بنصف ساعة",
  count_12: 2,
  count_24: 0,
  total_count_12: 2,
  total_count_24: 0,
  price_12: 25000,
  price_24: 35000,
  discount_percent: 10,
  shipping_piastres: 6000,
  subtotal_piastres: 50000,
  discount_piastres: 5000,
  books_subtotal_piastres: 50000,
  books_discount_piastres: 5000,
  books_total_piastres: 45000,
  deposit_selected_piastres: 10000,
  deposit_status: "pending",
  deposit_received_at: null,
  final_quote_piastres: null,
  photo_path: null,
  status: "new",
  lifecycle_stage: "new",
  consent_accepted: true,
  consent_at: "2026-11-29T10:00:00Z",
  admin_notes: "ملاحظة داخلية سرية لا تطبع للمندوب",
  idempotency_key: null,
};

const TWO_BOOKS: OrderItemRow[] = [
  {
    id: "item-1",
    order_id: "order-abc",
    item_index: 0,
    page_count: 12,
    quantity: 1,
    child_name: "أحمد",
    child_age: 7,
    age_label: "7 سنوات",
    interests: "الفضاء والصواريخ السرية",
    notes: "كتابة اسم أحمد كبير",
    photo_path: "orders/order-abc/ahmed.jpg",
    unit_price_piastres: 25000,
    created_at: "2026-11-29T10:00:00Z",
  },
  {
    id: "item-2",
    order_id: "order-abc",
    item_index: 1,
    page_count: 12,
    quantity: 1,
    child_name: "سلمى",
    child_age: 5,
    age_label: "5 سنوات",
    interests: "القطط والأميرات",
    notes: null,
    photo_path: "orders/order-abc/salma.png",
    unit_price_piastres: 25000,
    created_at: "2026-11-29T10:00:00Z",
  },
];

const GIZA: GovernorateRow = {
  code: "giza",
  name_ar: "الجيزة",
  name_en: "Giza",
  fee_piastres: 6000,
  active: true,
  sort_order: 2,
  updated_at: "2026-01-01T00:00:00Z",
};

describe("Order Financials & A4 Shipping Invoice Acceptance Tests", () => {
  it("computes exact COD collection for 2x250 (-10% = 450) across 60 EGP shipping, free shipping, unknown shipping, and deposit states", () => {
    // 1. Shipping 60 EGP + deposit selected 100 EGP (NOT paid yet) -> 510 EGP to collect
    const unconfirmed = computeOrderFinancials(BASE_ORDER, [
      { ...TWO_BOOKS[0]!, quantity: 2 },
    ]);
    expect(unconfirmed.lines[0]!.lineTotalPiastres).toBe(50000);
    expect(unconfirmed.booksSubtotalPiastres).toBe(50000);
    expect(unconfirmed.discountPiastres).toBe(5000);
    expect(unconfirmed.booksNetPiastres).toBe(45000);
    expect(unconfirmed.finalTotalPiastres).toBe(51000);
    expect(unconfirmed.paidConfirmedPiastres).toBe(0);
    expect(unconfirmed.amountToCollectPiastres).toBe(51000);

    // 2. Shipping 60 EGP + deposit 100 EGP confirmed received -> 410 EGP to collect
    const confirmed = computeOrderFinancials(
      { ...BASE_ORDER, deposit_status: "received" },
      [{ ...TWO_BOOKS[0]!, quantity: 2 }],
    );
    expect(confirmed.paidConfirmedPiastres).toBe(10000);
    expect(confirmed.amountToCollectPiastres).toBe(41000);

    // 3. Free shipping (0) -> 450 unconfirmed / 350 confirmed
    const freeUnpaid = computeOrderFinancials({
      ...BASE_ORDER,
      shipping_piastres: 0,
    });
    expect(freeUnpaid.shippingState).toBe("free");
    expect(freeUnpaid.amountToCollectPiastres).toBe(45000);

    const freePaid = computeOrderFinancials({
      ...BASE_ORDER,
      shipping_piastres: 0,
      deposit_status: "received",
    });
    expect(freePaid.amountToCollectPiastres).toBe(35000);

    // 4. Unknown shipping (null) -> balance before shipping 450 / 350 & flagged incomplete
    const unknownShipOrder = { ...BASE_ORDER, shipping_piastres: null };
    const unknownFin = computeOrderFinancials(unknownShipOrder);
    expect(unknownFin.shippingState).toBe("unknown");
    expect(unknownFin.balanceBeforeShippingPiastres).toBe(45000);
    const validation = validateOrderForShippingInvoice(
      unknownShipOrder,
      "الجيزة",
      unknownFin,
    );
    expect(validation.isShippingIncomplete).toBe(true);
    expect(validation.missingFieldSet.has("shipping")).toBe(true);
  });

  it("opens distinct protected photo dialogs for 2 books and keeps courier invoice free of private child/admin data", () => {
    render(
      <ToastProvider>
        <OrderDetailWorkspace
          order={BASE_ORDER}
          items={TWO_BOOKS}
          initialEvents={[]}
          initialEventsTotal={0}
          governorate={GIZA}
          returnTo="/admin/orders?stage=new&page=2"
        />
      </ToastProvider>,
    );

    // Back link preserves returnTo
    expect(
      screen.getByRole("link", { name: "العودة للطلبات" }),
    ).toHaveAttribute("href", "/admin/orders?stage=new&page=2");

    // Open Book #2 photo dialog and verify its exact protected download URL
    fireEvent.click(
      screen.getByRole("button", { name: /عرض صورة الكتاب #٢ — سلمى/ }),
    );
    const photoDialog = screen.getByRole("dialog");
    expect(photoDialog).toHaveTextContent("صورة الكتاب");
    expect(photoDialog).toHaveTextContent("سلمى");
    const dlLink = photoDialog.querySelector("a[download]");
    expect(dlLink).toHaveAttribute(
      "href",
      "/api/admin/orders/order-abc/photo/item-2?download=1",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "إغلاق نافذة الصورة" }),
    );

    // Open A4 Shipping Invoice preview -> verify private/internal fields are EXCLUDED
    fireEvent.click(screen.getByRole("button", { name: "طباعة الفاتورة" }));
    const invoiceDialog = screen.getByRole("dialog", {
      name: "معاينة فاتورة الطلب للطباعة",
    });
    expect(invoiceDialog).toHaveTextContent("فاتورة الطلب");
    expect(invoiceDialog).toHaveTextContent("المطلوب تحصيله عند التسليم");
    expect(invoiceDialog).toHaveTextContent("٥١٠");
    expect(invoiceDialog).not.toHaveTextContent("ملاحظة داخلية سرية لا تطبع للمندوب");
    expect(invoiceDialog).not.toHaveTextContent("الفضاء والصواريخ السرية");
  });

  it("paginates 12 status events (page 1 -> page 3) and jumps back to page 1 with newest event on refreshNonce", async () => {
    const allEvents: OrderStatusEventRow[] = Array.from({ length: 12 }, (_, i) => ({
      id: `ev-${i + 1}`,
      order_id: "order-abc",
      old_status: i === 11 ? null : "new",
      new_status: "contacted",
      actor_user_id: "admin-1",
      note: null,
      created_at: `2026-11-${String(28 - i).padStart(2, "0")}T10:00:00Z`,
    }));

    const fetchPage = vi.fn(async (page: number, pageSize: number) => {
      const start = (page - 1) * pageSize;
      return {
        events: allEvents.slice(start, start + pageSize),
        page,
        pageSize,
        totalCount: allEvents.length,
        totalPages: Math.ceil(allEvents.length / pageSize),
      };
    });

    const { rerender } = render(
      <OrderStatusEventsCard
        orderId="order-abc"
        initialEvents={allEvents.slice(0, 5)}
        initialTotalCount={12}
        pageSize={5}
        refreshNonce={0}
        fetchEventsPage={fetchPage}
      />,
    );

    expect(screen.getByText("عرض ١–٥ من ١٢ تغييرًا")).toBeInTheDocument();

    // Jump to Page 3 -> shows items 11..12 including initial "تم إنشاء الطلب"
    fireEvent.click(screen.getByRole("button", { name: "٣" }));
    await waitFor(() => {
      expect(screen.getByText("عرض ١١–١٢ من ١٢ تغييرًا")).toBeInTheDocument();
    });
    expect(screen.getByText("تم إنشاء الطلب")).toBeInTheDocument();

    // Add a 13th event & bump refreshNonce -> returns automatically to Page 1
    allEvents.unshift({
      id: "ev-13",
      order_id: "order-abc",
      old_status: "contacted",
      new_status: "confirmed",
      actor_user_id: "admin-1",
      note: null,
      created_at: "2026-11-30T10:00:00Z",
    });

    rerender(
      <OrderStatusEventsCard
        orderId="order-abc"
        initialEvents={allEvents.slice(0, 5)}
        initialTotalCount={12}
        pageSize={5}
        refreshNonce={1}
        fetchEventsPage={fetchPage}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("عرض ١–٥ من ١٣ تغييرًا")).toBeInTheDocument();
    });
    expect(screen.getByText("تم التواصل ← تم التأكيد")).toBeInTheDocument();
  });
});
