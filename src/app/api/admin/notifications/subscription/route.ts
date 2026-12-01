import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const upsertSchema = z.object({
  endpoint: z.string().url().max(2048),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(10).max(512),
  }),
  userAgent: z.string().max(400).optional(),
  oldEndpoint: z.string().url().max(2048).optional(),
});

/**
 * Verifies whether the current browser's PushSubscription endpoint is actually
 * registered in `public.push_subscriptions` and returns the total device count.
 */
export async function GET(request: NextRequest) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const endpoint = (request.nextUrl.searchParams.get("endpoint") ?? "").trim();
  const supabase = await createSupabaseServerClient();

  const [countRes, matchRes] = await Promise.all([
    supabase
      .from("push_subscriptions")
      .select("endpoint", { count: "exact", head: true }),
    endpoint
      ? supabase
          .from("push_subscriptions")
          .select("endpoint")
          .eq("endpoint", endpoint)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return NextResponse.json(
    {
      ok: true,
      registered: Boolean(matchRes.data?.endpoint),
      totalDevices: countRes.count ?? 0,
    },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}

/**
 * Registers or refreshes a device push subscription (also called by SW `pushsubscriptionchange`).
 */
export async function POST(request: NextRequest) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_json" },
      { status: 400, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const parsed = upsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "invalid_subscription" },
      { status: 400, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const supabase = await createSupabaseServerClient();
  const { endpoint, expirationTime, keys, userAgent, oldEndpoint } = parsed.data;

  if (oldEndpoint && oldEndpoint !== endpoint) {
    await supabase
      .from("push_subscriptions")
      .delete()
      .eq("endpoint", oldEndpoint);
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      endpoint,
      subscription: {
        endpoint,
        expirationTime: expirationTime ?? null,
        keys,
      },
      user_agent: userAgent ?? null,
    },
    { onConflict: "endpoint" },
  );

  if (error) {
    return NextResponse.json(
      { ok: false, error: "save_failed" },
      { status: 500, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const { count } = await supabase
    .from("push_subscriptions")
    .select("endpoint", { count: "exact", head: true });

  return NextResponse.json(
    { ok: true, registered: true, totalDevices: count ?? 1 },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}

export async function DELETE(request: NextRequest) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  let endpoint = "";
  try {
    const body = (await request.json()) as { endpoint?: string };
    endpoint = typeof body.endpoint === "string" ? body.endpoint.trim() : "";
  } catch {
    endpoint = "";
  }

  if (!endpoint || endpoint.length > 2048) {
    return NextResponse.json(
      { ok: false, error: "invalid_endpoint" },
      { status: 400, headers: { "Cache-Control": "no-store, private" } },
    );
  }

  const supabase = await createSupabaseServerClient();
  await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);

  const { count } = await supabase
    .from("push_subscriptions")
    .select("endpoint", { count: "exact", head: true });

  return NextResponse.json(
    { ok: true, registered: false, totalDevices: count ?? 0 },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}
