import { NextResponse, type NextRequest } from "next/server";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const ALLOWED_PAGE_SIZES = new Set([10, 20, 50]);

export interface EnrichedAdminNotification {
  id: string;
  order_id: string | null;
  type: string;
  title_ar: string;
  body_ar: string | null;
  read_at: string | null;
  created_at: string;
  order_reference: string | null;
  customer_name: string | null;
}

export async function GET(request: NextRequest) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const sp = request.nextUrl.searchParams;
  const rawPage = Number(sp.get("page") ?? "1");
  const rawPageSize = Number(sp.get("pageSize") ?? "10");
  const filterParam = sp.get("filter") ?? "all";
  const filter: "all" | "unread" | "read" =
    filterParam === "unread" || filterParam === "read" ? filterParam : "all";
  const q = (sp.get("q") ?? "").trim();

  const pageSize = ALLOWED_PAGE_SIZES.has(rawPageSize) ? rawPageSize : 10;
  const requestedPage = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const supabase = await createSupabaseServerClient();

  // If searching, also find matching order IDs by reference or customer_name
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

  const [countRes, unreadRes] = await Promise.all([
    buildFilteredQuery(true),
    supabase
      .from("admin_notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
  ]);

  const totalCount = countRes.count ?? 0;
  const unreadCount = unreadRes.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;

  const { data: rows, error } = await buildFilteredQuery(false)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);

  if (error) {
    return NextResponse.json(
      { ok: false, error: "fetch_failed" },
      { status: 500, headers: { "Cache-Control": "no-store, private" } },
    );
  }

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

  const items: EnrichedAdminNotification[] = rawItems.map((r) => {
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

  return NextResponse.json(
    {
      ok: true,
      items,
      totalCount,
      unreadCount,
      page: safePage,
      pageSize,
      totalPages,
    },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}
