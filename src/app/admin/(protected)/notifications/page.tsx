import { getPublicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getNotificationChannelsStatus } from "@/features/notifications/dispatcher";
import { NotificationsCenterClient } from "@/features/notifications/notifications-center-client";
import type { EnrichedAdminNotification } from "@/app/api/admin/notifications/route";

export const dynamic = "force-dynamic";

const ALLOWED_PAGE_SIZES = new Set([10, 20, 50]);

function getRecentCutoffIso(): string {
  return new Date(Date.now() - 24 * 60 * 60_000).toISOString();
}

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    filter?: string;
    q?: string;
  }>;
}) {
  const sp = await searchParams;
  const rawPage = Number(sp.page ?? "1");
  const rawPageSize = Number(sp.pageSize ?? "10");
  const filter: "all" | "unread" | "read" =
    sp.filter === "unread" || sp.filter === "read" ? sp.filter : "all";
  const q = (sp.q ?? "").trim();

  const pageSize = ALLOWED_PAGE_SIZES.has(rawPageSize) ? rawPageSize : 10;
  const requestedPage = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const supabase = await createSupabaseServerClient();
  const channels = getNotificationChannelsStatus();
  const publicEnv = getPublicEnv();

  let matchedOrderIds: string[] = [];
  if (q.length > 0) {
    const safeQ = q.replace(/[%_,()]/g, "").trim();
    if (safeQ.length > 0) {
      const { data: matchedOrders } = await supabase
        .from("orders")
        .select("id")
        .or(`reference.ilike.%${safeQ}%,customer_name.ilike.%${safeQ}%`)
        .limit(100);
      matchedOrderIds = (matchedOrders ?? []).map((o) => String(o.id));
    }
  }

  const buildFilteredQuery = (headOnly: boolean) => {
    let query = supabase
      .from("admin_notifications")
      .select("id, order_id, type, title_ar, title_en, read_at, created_at", {
        count: "exact",
        head: headOnly,
      });

    if (filter === "unread") {
      query = query.is("read_at", null);
    } else if (filter === "read") {
      query = query.not("read_at", "is", null);
    }

    if (q.length > 0) {
      const safeQ = q.replace(/[%_,()]/g, "").trim();
      if (safeQ.length > 0) {
        const parts = [`title_ar.ilike.%${safeQ}%`, `title_en.ilike.%${safeQ}%`];
        if (matchedOrderIds.length > 0) {
          parts.push(`order_id.in.(${matchedOrderIds.join(",")})`);
        }
        query = query.or(parts.join(","));
      }
    }

    return query;
  };

  const recentCutoffIso = getRecentCutoffIso();

  const [countRes, unreadRes, subsRes, prefsRes, recentFailRes] =
    await Promise.all([
      buildFilteredQuery(true),
      supabase
        .from("admin_notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null),
      supabase
        .from("push_subscriptions")
        .select("endpoint", { count: "exact", head: true }),
      supabase
        .from("site_settings")
        .select("value")
        .eq("key", "notification_preferences")
        .maybeSingle(),
      supabase
        .from("notification_outbox")
        .select("id", { count: "exact", head: true })
        .eq("status", "failed")
        .gte("created_at", recentCutoffIso),
    ]);

  const totalCount = countRes.count ?? 0;
  const unreadCount = unreadRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data: rows } = await buildFilteredQuery(false)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);

  const rawItems = rows ?? [];
  const orderIds = Array.from(
    new Set(
      rawItems
        .map((r) => r.order_id)
        .filter((id): id is string => typeof id === "string" && id.length > 0),
    ),
  );

  const orderMap = new Map<
    string,
    { reference: string | null; customer_name: string | null }
  >();
  if (orderIds.length > 0) {
    const { data: ordersData } = await supabase
      .from("orders")
      .select("id, reference, customer_name")
      .in("id", orderIds);

    for (const o of ordersData ?? []) {
      orderMap.set(String(o.id), {
        reference: o.reference ?? null,
        customer_name: o.customer_name ?? null,
      });
    }
  }

  const initialItems: EnrichedAdminNotification[] = rawItems.map((r) => {
    const linked = r.order_id ? orderMap.get(String(r.order_id)) : undefined;
    return {
      id: String(r.id),
      order_id: r.order_id ? String(r.order_id) : null,
      type: String(r.type ?? "new_order"),
      title_ar: String(r.title_ar ?? "طلب كتاب جديد"),
      body_ar: null,
      read_at: r.read_at ? String(r.read_at) : null,
      created_at: String(r.created_at),
      order_reference: linked?.reference ?? null,
      customer_name: linked?.customer_name ?? null,
    };
  });

  const prefVal = (prefsRes.data?.value ?? {}) as Record<string, unknown>;
  const initialEmailEnabled = prefVal.emailEnabled !== false;
  const hasRecentDeliveryIssue = (recentFailRes.count ?? 0) > 0;

  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-6 pb-8">
      {/* Decorative Lavender Page Header */}
      <header className="relative overflow-hidden rounded-[28px] border border-[#E8E1F2] bg-gradient-to-b from-[#EFE5FF] via-[#F5EEFF] to-[#FAF7FF] px-5 py-6 shadow-[0_6px_24px_rgba(99,36,197,0.05)] sm:px-8 sm:py-7">
        {/* Soft Paper Clouds */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 -right-6 h-16 w-40 rounded-full bg-white/75 blur-[1px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 -left-6 h-16 w-40 rounded-full bg-white/75 blur-[1px]"
        />

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5 text-start">
            <div className="inline-flex items-center gap-2">
              <h1 className="text-2xl font-black tracking-tight text-[#241747] sm:text-[28px]">
                الإشعارات والتنبيهات
              </h1>
              <svg
                aria-hidden="true"
                viewBox="0 0 28 28"
                className="h-6 w-6 shrink-0 text-[#FFC928]"
                fill="currentColor"
              >
                <path d="M5 12.5c3.5-1.2 7.2-1.8 11-1.9 1.2 0 1.3 1.9.1 2-3.5.3-7 .9-10.3 2-1.2.4-2-1.7-.8-2.1Z" />
                <path d="M10.2 5.2c1.4 2.4 2.6 5 3.4 7.7.4 1.1-1.4 1.8-1.8.6-.8-2.5-1.9-4.9-3.2-7.2-.6-1.1 1-2.1 1.6-1.1Z" />
                <path d="M9.6 18.8c3.1-.3 6.2-.1 9.3.5 1.2.2.8 2.1-.4 1.9-2.9-.5-5.8-.7-8.7-.4-1.2.1-1.4-1.9-.2-2Z" />
              </svg>
            </div>
            <p className="max-w-xl text-xs leading-relaxed font-semibold text-[#625B75] sm:text-sm">
              تابع الطلبات الجديدة واستقبل إشعاراتك على أجهزتك وعبر البريد
              الإلكتروني.
            </p>
          </div>

          {/* Purple Laptop & Phone with Yellow Bells Illustration */}
          <div className="hidden shrink-0 sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/notifications/header-devices-bell.png"
              alt=""
              aria-hidden="true"
              className="h-20 w-auto object-contain drop-shadow-[0_6px_14px_rgba(99,36,197,0.14)]"
            />
          </div>
        </div>
      </header>

      <NotificationsCenterClient
        initialItems={initialItems}
        initialTotalCount={totalCount}
        initialUnreadCount={unreadCount}
        initialPage={safePage}
        initialPageSize={pageSize}
        initialFilter={filter}
        initialQuery={q}
        vapidPublicKey={publicEnv.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null}
        vapidConfigured={channels.vapidConfigured}
        emailConfigured={channels.resendConfigured}
        initialEmailEnabled={initialEmailEnabled}
        adminEmail={channels.adminNotificationEmail}
        initialDevicesCount={subsRes.count ?? 0}
        hasRecentDeliveryIssue={hasRecentDeliveryIssue}
      />
    </div>
  );
}
