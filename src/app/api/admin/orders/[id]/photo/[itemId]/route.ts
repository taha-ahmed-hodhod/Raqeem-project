import { NextRequest, NextResponse } from "next/server";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CHILD_PHOTOS_BUCKET } from "@/lib/security/upload-validation";

export const dynamic = "force-dynamic";

function inferExtensionAndMime(path: string, fallbackType?: string): {
  ext: string;
  mime: string;
} {
  const clean = path.split("?")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".png")) return { ext: "png", mime: "image/png" };
  if (clean.endsWith(".webp")) return { ext: "webp", mime: "image/webp" };
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (fallbackType?.includes("png")) return { ext: "png", mime: "image/png" };
  if (fallbackType?.includes("webp")) return { ext: "webp", mime: "image/webp" };
  return { ext: "jpg", mime: "image/jpeg" };
}

/**
 * Admin-only private child photo view & download endpoint.
 * - Verifies admin authorization on the server on every request
 * - Verifies that `itemId` belongs to `orderId` before reading `child-photos`
 * - Supports `?download=1` with a clean filename (`<ORDER_REF>-book-<N>.<ext>`)
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string; itemId: string }> },
) {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id: orderId, itemId } = await context.params;
  if (!orderId || !itemId) {
    return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();

  const [orderRes, itemRes] = await Promise.all([
    supabase
      .from("orders")
      .select("id, reference")
      .eq("id", orderId)
      .single(),
    supabase
      .from("order_items")
      .select("id, order_id, item_index, photo_path")
      .eq("id", itemId)
      .eq("order_id", orderId)
      .single(),
  ]);

  if (orderRes.error || !orderRes.data || itemRes.error || !itemRes.data) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const photoPath = itemRes.data.photo_path;
  if (!photoPath || typeof photoPath !== "string" || photoPath.includes("..")) {
    return NextResponse.json({ error: "Photo not available" }, { status: 404 });
  }

  const { data: fileBlob, error: dlErr } = await supabase.storage
    .from(CHILD_PHOTOS_BUCKET)
    .download(photoPath);

  if (dlErr || !fileBlob) {
    return NextResponse.json(
      { error: "Could not load private photo" },
      { status: 404 },
    );
  }

  const bytes = await fileBlob.arrayBuffer();
  const { ext, mime } = inferExtensionAndMime(photoPath, fileBlob.type);
  const isDownload = request.nextUrl.searchParams.get("download") === "1";
  const safeRef = String(orderRes.data.reference ?? "ORDER").replace(
    /[^A-Za-z0-9_-]/g,
    "",
  );
  const bookNum = Number(itemRes.data.item_index ?? 0) + 1;
  const filename = `${safeRef}-book-${bookNum}.${ext}`;

  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": mime,
      "Content-Disposition": isDownload
        ? `attachment; filename="${filename}"`
        : `inline; filename="${filename}"`,
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
