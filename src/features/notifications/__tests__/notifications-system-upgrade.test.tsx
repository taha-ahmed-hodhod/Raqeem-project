// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockPush = vi.fn();
const mockShowToast = vi.fn();
const mockToggleEmail = vi.fn();
const mockSendTest = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: vi.fn(),
  }),
}));

vi.mock("@/components/shared/toast-provider", () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => {
    throw new Error("no browser supabase in unit test");
  },
}));

vi.mock("@/features/notifications/actions", () => ({
  toggleEmailNotificationsAction: (...args: unknown[]) =>
    mockToggleEmail(...args),
  sendTestNotificationAction: (...args: unknown[]) => mockSendTest(...args),
}));

import {
  OFFICIAL_PRODUCTION_URL,
  buildAdminOrderUrl,
  resolveCanonicalAppUrl,
  sanitizeAdminNextPath,
} from "@/lib/url";
import { buildAdminOrderEmailPayload } from "@/features/notifications/payload";
import { dispatchNotificationOutboxWithDeps } from "@/features/notifications/dispatcher";
import { NotificationsCenterClient } from "@/features/notifications/notifications-center-client";
import type { EnrichedAdminNotification } from "@/app/api/admin/notifications/route";

const SAMPLE_ORDER_ID = "11111111-2222-3333-4444-555555555555";

function makeSampleNotifications(count: number): EnrichedAdminNotification[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `notif-${idx + 1}`,
    order_id: SAMPLE_ORDER_ID,
    type: "new_order",
    title_ar: "طلب كتاب جديد",
    body_ar: `تم استلام طلب جديد رقم ${idx + 1}`,
    read_at: idx === 0 ? null : "2026-12-01T08:00:00Z",
    created_at: `2026-12-01T09:${String(59 - (idx % 50)).padStart(2, "0")}:00Z`,
    order_reference: `RQM-000000${String(idx + 1).padStart(2, "0")}`,
    customer_name: `عميل ${idx + 1}`,
  }));
}

describe("Production Canonical URLs & Safe Auth Redirects", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("never emits localhost or preview URLs in Production emails", () => {
    process.env.VERCEL_ENV = "production";
    process.env.APP_URL = "";
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";

    expect(resolveCanonicalAppUrl("http://localhost:3000")).toBe(
      OFFICIAL_PRODUCTION_URL,
    );
    expect(
      resolveCanonicalAppUrl("https://raqeem-project-git-feat-abc.vercel.app"),
    ).toBe(OFFICIAL_PRODUCTION_URL);

    const url = buildAdminOrderUrl(SAMPLE_ORDER_ID, "http://localhost:3000");
    expect(url).toBe(
      `https://raqeem-project.vercel.app/admin/orders/${SAMPLE_ORDER_ID}`,
    );

    const email = buildAdminOrderEmailPayload(
      {
        orderId: SAMPLE_ORDER_ID,
        reference: "RQM-12345678",
        createdAt: "2026-12-01T09:00:00Z",
        customerName: "أحمد محمد",
        phone: "01012345678",
        whatsappPhone: null,
        governorateNameAr: "القاهرة",
        address: "مدينة نصر",
        notes: null,
        subtotalPiastres: 25000,
        discountPercent: 0,
        discountPiastres: 0,
        booksTotalPiastres: 25000,
        shippingPiastres: 6000,
        items: [],
      },
      "http://localhost:3000",
    );

    expect(email.adminOrderUrl).toBe(
      `https://raqeem-project.vercel.app/admin/orders/${SAMPLE_ORDER_ID}`,
    );
    expect(email.html).not.toContain("localhost");
    expect(email.text).not.toContain("localhost");
  });

  it("sanitizes admin next redirects and blocks Open Redirects", () => {
    expect(sanitizeAdminNextPath(`/admin/orders/${SAMPLE_ORDER_ID}`)).toBe(
      `/admin/orders/${SAMPLE_ORDER_ID}`,
    );
    expect(sanitizeAdminNextPath("https://evil.com/phish")).toBe("/admin");
    expect(sanitizeAdminNextPath("//evil.com/phish")).toBe("/admin");
    expect(sanitizeAdminNextPath("/admin/login")).toBe("/admin");
  });
});

describe("Reliable Outbox Dispatcher (Idempotency, Expired Push Cleanup, Email Toggle)", () => {
  it("dispatches email with idempotencyKey, removes 410 expired push sub, and keeps valid device working", async () => {
    const deletedEndpoints: string[] = [];
    const sentEmails: Array<{ idempotencyKey?: string }> = [];
    const updatedRows: Array<{ id: string; status: string }> = [];

    const summary = await dispatchNotificationOutboxWithDeps({
      fetchDueOutbox: async () => [
        {
          id: "outbox-email",
          event_key: "order-1:email",
          order_id: SAMPLE_ORDER_ID,
          channel: "email",
          status: "pending",
          attempts: 0,
          last_error: null,
          next_retry_at: "2026-12-01T00:00:00Z",
          sent_at: null,
          created_at: "2026-12-01T09:00:00Z",
        },
        {
          id: "outbox-push",
          event_key: "order-1:push",
          order_id: SAMPLE_ORDER_ID,
          channel: "web_push",
          status: "pending",
          attempts: 0,
          last_error: null,
          next_retry_at: "2026-12-01T00:00:00Z",
          sent_at: null,
          created_at: "2026-12-01T09:00:00Z",
        },
      ],
      fetchOrderDetails: async () => ({
        orderId: SAMPLE_ORDER_ID,
        reference: "RQM-99999999",
        createdAt: "2026-12-01T09:00:00Z",
        customerName: "سارة محمد",
        phone: "01012345678",
        whatsappPhone: null,
        governorateNameAr: "الجيزة",
        address: "المهندسين",
        notes: null,
        subtotalPiastres: 35000,
        discountPercent: 0,
        discountPiastres: 0,
        booksTotalPiastres: 35000,
        shippingPiastres: null,
        items: [],
      }),
      fetchPushSubscriptions: async () => [
        {
          endpoint: "https://push.example/expired",
          subscription: {
            endpoint: "https://push.example/expired",
            keys: { p256dh: "k1", auth: "a1" },
          },
        },
        {
          endpoint: "https://push.example/valid",
          subscription: {
            endpoint: "https://push.example/valid",
            keys: { p256dh: "k2", auth: "a2" },
          },
        },
      ],
      deletePushSubscription: async (endpoint) => {
        deletedEndpoints.push(endpoint);
      },
      updateOutboxRow: async (id, patch) => {
        updatedRows.push({ id, status: patch.status });
      },
      sendWebPush: async (sub) => {
        if (sub.endpoint.includes("expired")) {
          const err = new Error("Gone") as Error & { statusCode: number };
          err.statusCode = 410;
          throw err;
        }
      },
      sendEmail: async (params) => {
        sentEmails.push({ idempotencyKey: params.idempotencyKey });
      },
      isEmailEnabled: async () => true,
      config: {
        appUrl: OFFICIAL_PRODUCTION_URL,
        vapidPublicKey: "pub",
        vapidPrivateKey: "priv",
        vapidSubject: "mailto:admin@raqeem.app",
        resendApiKey: "re_test",
        resendFromEmail: "orders@raqeem.app",
        adminNotificationEmail: "admin@raqeem.app",
      },
    });

    expect(summary.sent).toBe(2);
    expect(summary.expiredSubscriptionsRemoved).toBe(1);
    expect(deletedEndpoints).toEqual(["https://push.example/expired"]);
    expect(sentEmails[0]?.idempotencyKey).toBe("raqeem-email-order-1:email");
    expect(updatedRows).toEqual(
      expect.arrayContaining([
        { id: "outbox-email", status: "sent" },
        { id: "outbox-push", status: "sent" },
      ]),
    );
  });
});

describe("NotificationsCenterClient (Clean Non-Technical UI, Auto-Read & Pagination)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("hides technical jargon & manual retry/outbox, auto-marks read on click, and paginates 35 items (10 per page)", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.includes("/api/admin/notifications/read")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ ok: true, unreadCount: 0 }),
        });
      }
      if (url.includes("/api/admin/notifications?")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            ok: true,
            items: makeSampleNotifications(10),
            totalCount: 35,
            unreadCount: 1,
            page: 2,
            pageSize: 10,
            totalPages: 4,
          }),
        });
      }
      return Promise.resolve({ ok: true, json: async () => ({ ok: true }) });
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <NotificationsCenterClient
        initialItems={makeSampleNotifications(10)}
        initialTotalCount={35}
        initialUnreadCount={1}
        initialPage={1}
        initialPageSize={10}
        initialFilter="all"
        initialQuery=""
        vapidPublicKey="pub-key"
        vapidConfigured={true}
        emailConfigured={true}
        initialEmailEnabled={true}
        adminEmail="athar.dev23@gmail.com"
        initialDevicesCount={2}
        hasRecentDeliveryIssue={false}
      />,
    );

    // Zero technical jargon or removed legacy sections
    expect(screen.queryByText(/VAPID/i)).toBeNull();
    expect(screen.queryByText(/Resend/i)).toBeNull();
    expect(screen.queryByText(/سجل الإرسال التلقائي/)).toBeNull();
    expect(screen.queryByText(/إعادة محاولة القناة الفاشلة/)).toBeNull();
    expect(screen.queryByRole("button", { name: "كمقروء" })).toBeNull();

    // Pagination summary for 35 total items at 10 per page
    expect(
      screen.getByTestId("notifications-pagination-summary").textContent,
    ).toContain("عرض 1–10 من 35 إشعارًا");

    // Clicking page 2 fetches server-side page 2
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/admin/notifications?page=2&pageSize=10"),
        expect.any(Object),
      );
    });

    // Clicking an unread notification auto-marks it read & navigates to order detail
    const firstRowBtn = screen.getAllByRole("button", {
      name: /طلب كتاب جديد/,
    })[0]!;
    fireEvent.click(firstRowBtn);

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/notifications/read",
      expect.objectContaining({ method: "POST" }),
    );
    expect(mockPush).toHaveBeenCalledWith(
      expect.stringContaining(`/admin/orders/${SAMPLE_ORDER_ID}?notif=notif-1`),
    );

    vi.unstubAllGlobals();
  });
});
