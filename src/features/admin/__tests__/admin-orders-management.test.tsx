import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { buildOrderWhatsAppDraft } from "../whatsapp-draft";
import { AdminOrdersManager } from "@/components/admin/admin-orders-manager";
import { ToastProvider } from "@/components/shared/toast-provider";
import type { GovernorateRow, OrderRow } from "@/lib/supabase/types";

const pushMock = vi.fn();
const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
    refresh: refreshMock,
  }),
}));

vi.mock("@/features/admin/actions", () => ({
  updateOrderStageInlineAction: vi.fn(async () => ({ ok: true })),
}));

function makeOrder(idx: number, overrides: Partial<OrderRow> = {}): OrderRow {
  return {
    id: `ord-${idx}`,
    reference: `RQM-1234${String(idx).padStart(2, "0")}`,
    created_at: `2026-11-${String(28 - Math.min(idx, 27)).padStart(2, "0")}T10:00:00Z`,
    updated_at: `2026-11-${String(28 - Math.min(idx, 27)).padStart(2, "0")}T10:00:00Z`,
    customer_name: `ولي أمر ${idx}`,
    phone: `010123456${String(idx).padStart(2, "0")}`,
    whatsapp_phone: null,
    address: "القاهرة",
    governorate: "cairo",
    notes: null,
    count_12: 1,
    count_24: 1,
    total_count_12: 1,
    total_count_24: 1,
    price_12: 250,
    price_24: 350,
    discount_percent: 10,
    shipping_piastres: null,
    subtotal_piastres: 60000,
    discount_piastres: 6000,
    books_subtotal_piastres: 60000,
    books_discount_piastres: 6000,
    books_total_piastres: 54000,
    deposit_selected_piastres: 20000,
    deposit_status: "pending",
    deposit_received_at: null,
    final_quote_piastres: null,
    photo_path: null,
    status: "new",
    lifecycle_stage: "new",
    consent_accepted: true,
    consent_at: "2026-11-20T10:00:00Z",
    admin_notes: null,
    idempotency_key: null,
    ...overrides,
  };
}

const GOVS: GovernorateRow[] = [
  {
    code: "cairo",
    name_ar: "القاهرة",
    name_en: "Cairo",
    fee_piastres: 6000,
    active: true,
    sort_order: 1,
    updated_at: "2026-01-01T00:00:00Z",
  },
  {
    code: "alex",
    name_ar: "الإسكندرية",
    name_en: "Alexandria",
    fee_piastres: 7000,
    active: true,
    sort_order: 2,
    updated_at: "2026-01-01T00:00:00Z",
  },
];

describe("WhatsApp Order Draft Builder", () => {
  it("matches exact Arabic wording for unknown shipping + selected (unconfirmed) deposit", () => {
    const order = makeOrder(56, { reference: "RQM-123456" });
    const draft = buildOrderWhatsAppDraft(order);

    expect(draft.ok).toBe(true);
    expect(draft.normalizedPhone).toBe("201012345656");
    expect(draft.url).toContain("https://wa.me/201012345656?text=");
    expect(draft.message).toContain(
      "أهلاً بحضرتك من فريق رقيم 🎨 بخصوص طلب حضرتك رقم RQM-123456.",
    );
    expect(draft.message).toContain("• كتاب تلوين ١٢ صفحة × ١ — ٢٥٠ جنيه");
    expect(draft.message).toContain("• كتاب تلوين ٢٤ صفحة × ١ — ٣٥٠ جنيه");
    expect(draft.message).toContain("إجمالي الكتب: ٦٠٠ جنيه");
    expect(draft.message).toContain("خصم الكتابين (١٠٪): ٦٠ جنيه");
    expect(draft.message).toContain("الإجمالي بعد الخصم: ٥٤٠ جنيه قبل الشحن");
    expect(draft.message).toContain("الديبوزت اللي حضرتك اخترته: ٢٠٠ جنيه");
    expect(draft.message).toContain("المتبقي بعد دفع الديبوزت: ٣٤٠ جنيه قبل الشحن");
    expect(draft.message).toContain("مصاريف الشحن هتتحدد عند تأكيد الطلب.");
    expect(draft.message).toContain("هل التفاصيل دي مظبوطة ونأكد الطلب؟ 🎨");
  });

  it("handles defined shipping + confirmed received deposit, free shipping, legacy order, and invalid phone", () => {
    // 1. Defined shipping (60 EGP) + confirmed received deposit (200 EGP)
    const confirmed = buildOrderWhatsAppDraft(
      makeOrder(1, {
        shipping_piastres: 6000,
        deposit_selected_piastres: 20000,
        deposit_status: "received",
      }),
    );
    expect(confirmed.message).toContain("مصاريف الشحن: ٦٠ جنيه");
    expect(confirmed.message).toContain("الإجمالي شامل الشحن: ٦٠٠ جنيه");
    expect(confirmed.message).toContain("تم استلام ديبوزت ٢٠٠ جنيه");
    expect(confirmed.message).toContain("المتبقي للسداد: ٤٠٠ جنيه");
    expect(confirmed.message).not.toContain("قبل الشحن");

    // 2. Free shipping (0 EGP)
    const freeShip = buildOrderWhatsAppDraft(
      makeOrder(2, { shipping_piastres: 0 }),
    );
    expect(freeShip.message).toContain("الشحن مجاني");
    expect(freeShip.message).toContain("الإجمالي: ٥٤٠ جنيه");

    // 3. Legacy order (no deposit recorded)
    const legacy = buildOrderWhatsAppDraft(
      makeOrder(3, {
        deposit_selected_piastres: null,
        deposit_status: "not_specified",
      }),
    );
    expect(legacy.message).toContain("قيمة الديبوزت غير مسجّلة لهذا الطلب");
    expect(legacy.message).not.toContain("المتبقي");

    // 4. Invalid phone number
    const badPhone = buildOrderWhatsAppDraft(
      makeOrder(4, { phone: "123", whatsapp_phone: null }),
    );
    expect(badPhone.ok).toBe(false);
    expect(badPhone.url).toBeNull();
    expect(badPhone.error).toBeTruthy();
  });
});

describe("AdminOrdersManager (26 orders pagination, inline status, filter eviction, error retry)", () => {
  it("renders 26-order range counter, preserves filters in links & detail returnTo, and handles page 6 (single order)", () => {
    const page1Orders = [1, 2, 3, 4, 5].map((i) => makeOrder(i));
    const { rerender } = render(
      <ToastProvider>
        <AdminOrdersManager
          orders={page1Orders}
          governorates={GOVS}
          totalCount={26}
          page={1}
          pageSize={5}
          totalPages={6}
          activeQuery=""
          activeStage="new"
          activeGov="cairo"
        />
      </ToastProvider>,
    );

    expect(screen.getByText("عرض ١–٥ من ٢٦ طلبًا")).toBeInTheDocument();
    // Detail link includes returnTo preserving active filters
    const detailLinks = screen.getAllByRole("link", { name: "تفاصيل" });
    expect(detailLinks[0]!.getAttribute("href")).toContain(
      "returnTo=%2Fadmin%2Forders%3Fgov%3Dcairo%26stage%3Dnew",
    );

    // Page 6 has only the 26th order
    rerender(
      <ToastProvider>
        <AdminOrdersManager
          orders={[makeOrder(26)]}
          governorates={GOVS}
          totalCount={26}
          page={6}
          pageSize={5}
          totalPages={6}
          activeQuery=""
          activeStage="all"
          activeGov="all"
        />
      </ToastProvider>,
    );
    expect(screen.getByText("عرض ٢٦–٢٦ من ٢٦ طلبًا")).toBeInTheDocument();
  });

  it("evicts last order on page 2 when stage filter no longer matches and navigates to last valid page, plus shows retry on failure", async () => {
    replaceMock.mockReset();

    // 1. Failure -> keeps saved status and shows retry banner
    const failUpdater = vi.fn(async () => ({
      ok: false,
      error: "فشل الحفظ مؤقتاً",
    }));
    const { unmount } = render(
      <ToastProvider>
        <AdminOrdersManager
          orders={[makeOrder(10, { lifecycle_stage: "new" })]}
          governorates={GOVS}
          totalCount={6}
          page={2}
          pageSize={5}
          totalPages={2}
          activeQuery=""
          activeStage="new"
          activeGov="cairo"
          onUpdateStage={failUpdater}
        />
      </ToastProvider>,
    );

    const statusBtns = screen.getAllByRole("button", {
      name: /تغيير حالة الطلب RQM-123410/,
    });
    fireEvent.click(statusBtns[0]!);
    fireEvent.click(screen.getByRole("option", { name: "تم التواصل" }));

    await waitFor(() => {
      const alerts = screen.getAllByRole("alert");
      expect(
        alerts.some((el) => el.textContent?.includes("فشل الحفظ مؤقتاً")),
      ).toBe(true);
    });
    expect(
      screen.getByRole("button", { name: "إعادة المحاولة" }),
    ).toBeInTheDocument();
    unmount();

    // 2. Success on last item of page 2 under stage="new" -> navigates to page 1 preserving gov=cairo&stage=new
    const okUpdater = vi.fn(async () => ({ ok: true }));
    render(
      <ToastProvider>
        <AdminOrdersManager
          orders={[makeOrder(10, { lifecycle_stage: "new" })]}
          governorates={GOVS}
          totalCount={6}
          page={2}
          pageSize={5}
          totalPages={2}
          activeQuery=""
          activeStage="new"
          activeGov="cairo"
          onUpdateStage={okUpdater}
        />
      </ToastProvider>,
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: /تغيير حالة الطلب RQM-123410/ })[0]!,
    );
    fireEvent.click(screen.getByRole("option", { name: "تم التواصل" }));

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith(
        "/admin/orders?gov=cairo&stage=new",
      );
    });
  });
});
