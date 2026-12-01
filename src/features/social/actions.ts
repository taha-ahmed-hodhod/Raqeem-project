"use server";

import { revalidatePath } from "next/cache";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SocialLinkRow } from "@/lib/supabase/types";

const ALLOWED_ICONS = [
  "whatsapp",
  "facebook",
  "instagram",
  "tiktok",
  "youtube",
  "globe",
] as const;

function isSafeExternalOrInternalUrl(
  raw: string,
  allowInternal = false,
): boolean {
  const clean = raw.trim();
  if (!clean || clean.length > 500) return false;
  if (allowInternal && clean.startsWith("/") && !clean.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(clean);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function saveSocialLinkAction(formData: FormData): Promise<{
  ok: boolean;
  error?: string;
  requiresLogin?: boolean;
  link?: SocialLinkRow;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return {
      ok: false,
      requiresLogin: true,
      error: "غير مصرح لك بتعديل روابط السوشيال ميديا.",
    };
  }

  const id = String(formData.get("id") ?? "").trim();
  const platform = String(formData.get("platform") ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "");
  const labelAr = String(formData.get("labelAr") ?? "").trim();
  const labelEn = String(formData.get("labelEn") ?? "").trim() || labelAr;
  const iconKeyRaw = String(formData.get("iconKey") ?? "globe").trim();
  const iconKey = ALLOWED_ICONS.includes(
    iconKeyRaw as (typeof ALLOWED_ICONS)[number],
  )
    ? iconKeyRaw
    : "globe";
  const urlRaw = String(formData.get("url") ?? "").trim();
  const activeRequested = formData.get("active") === "true";

  if (!labelAr || labelAr.length < 2) {
    return { ok: false, error: "يرجى إدخال اسم المنصة بالعربية." };
  }

  if (urlRaw && !isSafeExternalOrInternalUrl(urlRaw, false)) {
    return {
      ok: false,
      error: "رابط المنصة غير صالح. يجب أن يبدأ بـ https:// أو http://",
    };
  }

  if (activeRequested && !urlRaw) {
    return {
      ok: false,
      error: "يرجى إضافة رابط صالح أولًا قبل تفعيل ظهور المنصة للزوار.",
    };
  }

  const finalActive = Boolean(activeRequested && urlRaw);

  const supabase = await createSupabaseServerClient();

  if (id) {
    const { data, error } = await supabase
      .from("social_links")
      .update({
        label_ar: labelAr,
        label_en: labelEn,
        icon_key: iconKey,
        url: urlRaw || null,
        active: finalActive,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return { ok: false, error: "تعذّر حفظ تعديلات المنصة. حاول مرة أخرى." };
    }

    revalidatePath("/", "layout");
    revalidatePath("/ar");
    revalidatePath("/en");
    revalidatePath("/admin/social");
    return { ok: true, link: data as SocialLinkRow };
  } else {
    const slugPlatform = platform || `social-${Date.now().toString(36)}`;
    const { data, error } = await supabase
      .from("social_links")
      .insert({
        platform: slugPlatform,
        label_ar: labelAr,
        label_en: labelEn,
        icon_key: iconKey,
        url: urlRaw || null,
        active: finalActive,
        sort_order: 10,
      })
      .select("*")
      .single();

    if (error) {
      return { ok: false, error: "تعذّر إضافة المنصة الجديدة. حاول مرة أخرى." };
    }

    revalidatePath("/", "layout");
    revalidatePath("/ar");
    revalidatePath("/en");
    revalidatePath("/admin/social");
    return { ok: true, link: data as SocialLinkRow };
  }
}

export async function deleteSocialLinkAction(formData: FormData): Promise<{
  ok: boolean;
  error?: string;
  requiresLogin?: boolean;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return {
      ok: false,
      requiresLogin: true,
      error: "غير مصرح لك بحذف روابط السوشيال ميديا.",
    };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "معرّف المنصة غير صالح." };

  const supabase = await createSupabaseServerClient();

  // Protect primary WhatsApp platform from deletion server-side as well
  const { data: existing } = await supabase
    .from("social_links")
    .select("platform")
    .eq("id", id)
    .maybeSingle();

  if (existing?.platform === "whatsapp") {
    return {
      ok: false,
      error: "لا يمكن حذف رابط واتساب الأساسي؛ يمكنك تعديله أو إخفاؤه فقط.",
    };
  }

  const { error } = await supabase.from("social_links").delete().eq("id", id);
  if (error) return { ok: false, error: "تعذّر حذف المنصة. حاول مرة أخرى." };

  revalidatePath("/ar");
  revalidatePath("/en");
  revalidatePath("/admin/social");
  return { ok: true };
}

export async function savePosterPopupSettingsAction(input: {
  enabled: boolean;
  imageUrl: string | null;
  buttonTextAr: string;
  buttonTextEn: string;
  buttonUrl: string;
}): Promise<{ ok: boolean; error?: string; requiresLogin?: boolean }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return {
      ok: false,
      requiresLogin: true,
      error: "غير مصرح لك بتعديل إعدادات البوستر الترويجي.",
    };
  }

  const cleanImage = input.imageUrl?.trim() || null;
  const cleanButtonUrl = input.buttonUrl.trim() || "/ar/order";

  if (cleanImage && !isSafeExternalOrInternalUrl(cleanImage, true)) {
    return { ok: false, error: "رابط صورة البوستر غير صالح." };
  }
  if (!isSafeExternalOrInternalUrl(cleanButtonUrl, true)) {
    return {
      ok: false,
      error:
        "رابط التوجيه غير صالح. استخدم رابطًا داخليًا مثل /ar/order أو رابطًا يبدأ بـ https://",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("site_settings").upsert(
    {
      key: "poster_popup",
      value: {
        enabled: Boolean(input.enabled && cleanImage),
        imageUrl: cleanImage,
        buttonTextAr: input.buttonTextAr.trim() || "اطلب كتابك الآن",
        buttonTextEn: input.buttonTextEn.trim() || "Order Your Book Now",
        buttonUrl: cleanButtonUrl,
      },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );

  if (error) {
    return { ok: false, error: "تعذّر حفظ إعدادات البوستر الترويجي." };
  }

  revalidatePath("/ar");
  revalidatePath("/en");
  revalidatePath("/admin/social");
  return { ok: true };
}
