import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { RecentOrdersPaginated } from "../recent-orders-paginated";
import { AdminShell } from "../admin-shell";
import { AdminTransitionScreen } from "@/components/shared/admin-transition-screen";
import type { AdminNotificationRow, OrderRow } from "@/lib/supabase/types";

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img {...props} />
  ),
}));

vi.mock("@/features/admin/actions", () => ({
  adminSignOutAction: vi.fn(),
  markNotificationReadAction: vi.fn(),
}));

vi.mock("../pwa-install-button", () => ({
  PwaInstallButton: () => null,
}));

vi.mock("../admin-new-order-toast", () => ({
  AdminNewOrderToastWatcher: () => null,
}));

function makeOrder(idx: number): OrderRow {
  return {
    id: `ord-${idx}`,
    reference: `RQM-TEST-${String(idx).padStart(2, "0")}`,
    created_at: `2026-11-${String(29 - idx).padStart(2, "0")}T10:00:00Z`,
    updated_at: `2026-11-${String(29 - idx).padStart(2, "0")}T10:00:00Z`,
    customer_name: `ولي أمر ${idx}`,
    phone: `010000000${String(idx).padStart(2, "0")}`,
    whatsapp_phone: null,
    address: "القاهرة",
    governorate: "cairo",
    notes: null,
    count_12: 1,
    count_24: 0,
    price_12: 250,
    price_24: 350,
    discount_percent: 0,
    shipping_piastres: 5000,
    subtotal_piastres: 25000,
    discount_piastres: 0,
    final_quote_piastres: 30000,
    photo_path: null,
    status: "new",
    lifecycle_stage: "new",
    consent_accepted: true,
    consent_at: "2026-11-20T10:00:00Z",
    admin_notes: null,
    idempotency_key: null,
  };
}

function makeNotifications(count: number): AdminNotificationRow[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `notif-${i + 1}`,
    order_id: `ord-${i + 1}`,
    type: "new_order",
    title_ar: `طلب جديد رقم ${i + 1}`,
    title_en: `New Order #${i + 1}`,
    read_at: i < 3 ? null : "2026-11-28T10:00:00Z",
    created_at: "2026-11-29T10:00:00Z",
  }));
}

describe("Admin Overview Upgrade Acceptance Tests", () => {
  it("paginates 11 orders as 5 -> 5 -> 1 and navigates back without duplicates or missing orders", async () => {
    const allEleven = Array.from({ length: 11 }, (_, i) => makeOrder(i + 1));

    const fetchPage = vi.fn(async (page: number, pageSize: number) => {
      const start = (page - 1) * pageSize;
      return {
        orders: allEleven.slice(start, start + pageSize),
        page,
        pageSize,
        totalCount: allEleven.length,
        totalPages: Math.ceil(allEleven.length / pageSize),
      };
    });

    render(
      <RecentOrdersPaginated
        initialOrders={allEleven.slice(0, 5)}
        totalCount={11}
        pageSize={5}
        govNames={{ cairo: "القاهرة" }}
        fetchPage={fetchPage}
      />,
    );

    // Page 1: 5 orders (01..05), Prev disabled, Next enabled
    expect(screen.getAllByText("RQM-TEST-01").length).toBeGreaterThan(0);
    expect(screen.getAllByText("RQM-TEST-05").length).toBeGreaterThan(0);
    expect(screen.queryByText("RQM-TEST-06")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "السابق" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "التالي" })).toBeEnabled();

    // Go to Page 2: orders 06..10
    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    await waitFor(() => {
      expect(screen.getAllByText("RQM-TEST-06").length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText("RQM-TEST-10").length).toBeGreaterThan(0);
    expect(screen.queryByText("RQM-TEST-05")).not.toBeInTheDocument();

    // Go to Page 3: only order 11 (1 item) & Next disabled
    fireEvent.click(screen.getByRole("button", { name: "التالي" }));
    await waitFor(() => {
      expect(screen.getAllByText("RQM-TEST-11").length).toBeGreaterThan(0);
    });
    expect(screen.queryByText("RQM-TEST-10")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "التالي" })).toBeDisabled();

    // Go back to Page 2 cleanly
    fireEvent.click(screen.getByRole("button", { name: "السابق" }));
    await waitFor(() => {
      expect(screen.getAllByText("RQM-TEST-06").length).toBeGreaterThan(0);
    });
    expect(screen.queryByText("RQM-TEST-11")).not.toBeInTheDocument();
  });

  it("hides pagination controls when total orders <= 5", () => {
    const fiveOrders = Array.from({ length: 5 }, (_, i) => makeOrder(i + 1));
    render(
      <RecentOrdersPaginated
        initialOrders={fiveOrders}
        totalCount={5}
        pageSize={5}
        govNames={{ cairo: "القاهرة" }}
      />,
    );
    expect(
      screen.queryByRole("navigation", { name: "تنقل صفحات الطلبات" }),
    ).not.toBeInTheDocument();
  });

  it("renders Eng. Taha + boy-with-glasses avatar + centered mobile notification modal with scrollable items", () => {
    // Simulate mobile viewport (< 1024px)
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: "(min-width: 1024px)",
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    const notifications = makeNotifications(12);
    render(
      <AdminShell
        adminEmail="athar.dev23@gmail.com"
        newOrdersCount={4}
        unreadNotificationsCount={3}
        recentNotifications={notifications}
      >
        <div>Dashboard Content</div>
      </AdminShell>,
    );

    expect(screen.getByText("Eng. Taha")).toBeInTheDocument();
    expect(screen.getByText("athar.dev23@gmail.com")).toBeInTheDocument();
    expect(screen.getByAltText("Eng. Taha")).toHaveAttribute(
      "src",
      "/images/review-avatar-boy-glasses.png",
    );

    // Open mobile centered notifications modal
    fireEvent.click(screen.getByRole("button", { name: "الإشعارات" }));
    const dialog = screen.getByRole("dialog", { name: "الإشعارات" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(screen.getByText("طلب جديد رقم 1")).toBeInTheDocument();
    expect(screen.getByText("طلب جديد رقم 12")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "عرض كل الإشعارات" }),
    ).toHaveAttribute("href", "/admin/notifications");
    expect(
      screen.getByRole("button", { name: "إغلاق الإشعارات" }),
    ).toBeInTheDocument();
  });

  it("renders AdminTransitionScreen loading state and retry controls on error", () => {
    const onRetry = vi.fn();
    const { rerender } = render(<AdminTransitionScreen />);
    expect(screen.getByText("جارٍ فتح لوحة التحكم…")).toBeInTheDocument();

    rerender(
      <AdminTransitionScreen
        error="تعذّر فتح لوحة التحكم الآن."
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText("تعذّر فتح لوحة التحكم الآن.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "إعادة المحاولة" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
