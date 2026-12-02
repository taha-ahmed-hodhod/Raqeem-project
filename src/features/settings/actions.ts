"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import {
  DEFAULT_ADMIN_AVATAR_URL,
  DEFAULT_ADMIN_DISPLAY_NAME,
  verifyAdminAccess,
} from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getServerEnv } from "@/lib/env";
import {
  normalizeHomeSectionVisibility,
  type ControllableSectionKey,
  type HomeSectionVisibility,
} from "./section-visibility";

function normalizeWhatsappToWaMeUrl(rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;
  const intl = digits.startsWith("0")
    ? `20${digits.slice(1)}`
    : digits.startsWith("20")
      ? digits
      : `20${digits}`;
  return `https://wa.me/${intl}`;
}

/**
 * Updates the single admin's display name and/or avatar URL inside private Supabase Auth
 * user_metadata (NEVER exposed in public site_settings).
 */
export async function updateAdminProfileAction(input: {
  displayName?: string;
  avatarUrl?: string;
}): Promise<{
  ok: boolean;
  displayName?: string;
  avatarUrl?: string;
  error?: string;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتعديل بيانات الحساب." };
  }

  const nextName =
    typeof input.displayName === "string"
      ? input.displayName.trim()
      : access.displayName;
  const nextAvatar =
    typeof input.avatarUrl === "string"
      ? input.avatarUrl.trim()
      : access.avatarUrl;

  if (!nextName || nextName.length < 2 || nextName.length > 60) {
    return {
      ok: false,
      error: "يرجى إدخال اسم صحيح بين حرفين و60 حرفًا.",
    };
  }

  if (
    nextAvatar &&
    !nextAvatar.startsWith("https://") &&
    !nextAvatar.startsWith("/images/")
  ) {
    return { ok: false, error: "رابط الصورة الشخصية غير صالح." };
  }

  const resolvedAvatar = nextAvatar || DEFAULT_ADMIN_AVATAR_URL;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase.auth.updateUser({
    data: {
      display_name: nextName || DEFAULT_ADMIN_DISPLAY_NAME,
      avatar_url: resolvedAvatar,
    },
  });

  if (error) {
    return {
      ok: false,
      error: "تعذر حفظ بيانات الحساب، حاول مرة أخرى.",
    };
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/admin/settings");

  return {
    ok: true,
    displayName: nextName,
    avatarUrl: resolvedAvatar,
  };
}

/**
 * Securely changes the single admin's password using official Supabase Auth:
 * 1. Verifies admin authorization.
 * 2. Enforces password strength & confirmation match.
 * 3. Re-authenticates with `currentPassword` using an ephemeral Supabase client.
 * 4. Updates password via `supabase.auth.updateUser({ password })` and revokes other sessions.
 * Never logs, stores, or exposes passwords anywhere.
 */
export async function changeAdminPasswordAction(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized || !access.email) {
    return { ok: false, error: "غير مصرح لك بتغيير كلمة المرور." };
  }

  const currentPassword = input.currentPassword ?? "";
  const newPassword = input.newPassword ?? "";
  const confirmPassword = input.confirmPassword ?? "";

  if (!currentPassword) {
    return { ok: false, error: "يرجى إدخال كلمة المرور الحالية." };
  }
  if (newPassword.length < 8) {
    return {
      ok: false,
      error: "يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.",
    };
  }
  if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
    return {
      ok: false,
      error: "يجب أن تحتوي كلمة المرور الجديدة على حروف وأرقام.",
    };
  }
  if (newPassword !== confirmPassword) {
    return {
      ok: false,
      error: "تأكيد كلمة المرور الجديدة غير مطابق.",
    };
  }
  if (newPassword === currentPassword) {
    return {
      ok: false,
      error: "يجب أن تختلف كلمة المرور الجديدة عن كلمة المرور الحالية.",
    };
  }

  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { ok: false, error: "تعذر التحقق من كلمة المرور حاليًا." };
  }

  // Re-authenticate with an isolated ephemeral client (never touches current cookies)
  const verifierClient = createClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { error: signInErr } = await verifierClient.auth.signInWithPassword({
    email: access.email,
    password: currentPassword,
  });

  if (signInErr) {
    return {
      ok: false,
      error: "كلمة المرور الحالية غير صحيحة.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error: updateErr } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateErr) {
    return {
      ok: false,
      error: "تعذر تحديث كلمة المرور حاليًا. حاول مرة أخرى.",
    };
  }

  // Revoke other active sessions while keeping the current session signed in
  try {
    await supabase.auth.signOut({ scope: "others" });
  } catch {
    // Non-fatal if session revocation is unsupported
  }

  return { ok: true };
}

/**
 * Saves public contact details & bilingual working hours, and keeps the official
 * WhatsApp link in `social_links` synchronized so there is never a conflicting number.
 * Never alters admin login email or admin notification email.
 */
export async function saveContactAndHoursAction(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتعديل بيانات التواصل." };
  }

  const whatsappNumber = String(formData.get("whatsappNumber") ?? "").trim();
  const phoneNumber = String(formData.get("phoneNumber") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const workingHoursAr = String(formData.get("workingHoursAr") ?? "").trim();
  const workingHoursEn = String(formData.get("workingHoursEn") ?? "").trim();

  if (whatsappNumber && whatsappNumber.replace(/\D/g, "").length < 10) {
    return { ok: false, error: "يرجى إدخال رقم واتساب صحيح." };
  }
  if (phoneNumber && phoneNumber.replace(/\D/g, "").length < 10) {
    return { ok: false, error: "يرجى إدخال رقم هاتف صحيح." };
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: "يرجى إدخال بريد إلكتروني رسمي صحيح." };
  }

  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();

  const { error } = await supabase.from("site_settings").upsert(
    {
      key: "contact",
      value: {
        whatsappNumber: whatsappNumber || null,
        phoneNumber: phoneNumber || null,
        email: email || null,
        workingHoursAr:
          workingHoursAr || "يومياً من 10 صباحاً حتى 10 مساءً (بتوقيت القاهرة)",
        workingHoursEn:
          workingHoursEn || "Daily from 10:00 AM to 10:00 PM (Cairo Time)",
      },
      updated_at: nowIso,
    },
    { onConflict: "key" },
  );

  if (error) {
    return { ok: false, error: "تعذر حفظ التعديلات، حاول مرة أخرى." };
  }

  // Keep WhatsApp social link synchronized as single source of truth
  const waUrl = whatsappNumber ? normalizeWhatsappToWaMeUrl(whatsappNumber) : null;
  if (waUrl) {
    await supabase
      .from("social_links")
      .update({ url: waUrl, updated_at: nowIso })
      .eq("platform", "whatsapp");
  }

  revalidatePath("/admin/settings");
  revalidatePath("/admin/social");
  revalidatePath("/", "layout");
  revalidatePath("/ar");
  revalidatePath("/en");
  revalidatePath("/ar/contact");
  revalidatePath("/en/contact");
  return { ok: true };
}

/**
 * Immediately toggles visibility for any real website section or shared promo element.
 * - `announcementBar` -> writes to `site_content.announcement_bar_enabled` (Single Source of Truth with CMS)
 * - `posterPopup` -> writes to `site_settings.poster_popup.enabled` (Single Source of Truth with Social/Poster)
 * - All homepage sections -> writes to `site_settings.section_visibility` (triggers Supabase Realtime!)
 */
export async function toggleSiteSectionVisibilityAction(
  sectionKey: ControllableSectionKey,
  visible: boolean,
): Promise<{
  ok: boolean;
  sectionKey: ControllableSectionKey;
  visible: boolean;
  error?: string;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return {
      ok: false,
      sectionKey,
      visible: !visible,
      error: "غير مصرح لك بتعديل ظهور أقسام الموقع.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const nowIso = new Date().toISOString();

  if (sectionKey === "announcementBar") {
    const val = visible ? "true" : "false";
    const { error } = await supabase.from("site_content").upsert(
      {
        key: "announcement_bar_enabled",
        value: val,
        value_en: val,
        updated_at: nowIso,
      },
      { onConflict: "key" },
    );
    if (error) {
      return {
        ok: false,
        sectionKey,
        visible: !visible,
        error: "تعذر تحديث حالة شريط الإعلان. حاول مرة أخرى.",
      };
    }
    revalidatePath("/admin/settings");
    revalidatePath("/admin/content");
    revalidatePath("/", "layout");
    return { ok: true, sectionKey, visible };
  }

  if (sectionKey === "posterPopup") {
    const { data: existing } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "poster_popup")
      .maybeSingle();

    const currentVal =
      existing?.value && typeof existing.value === "object"
        ? (existing.value as Record<string, unknown>)
        : {};

    const { error } = await supabase.from("site_settings").upsert(
      {
        key: "poster_popup",
        value: { ...currentVal, enabled: visible },
        updated_at: nowIso,
      },
      { onConflict: "key" },
    );
    if (error) {
      return {
        ok: false,
        sectionKey,
        visible: !visible,
        error: "تعذر تحديث حالة البوستر الترويجي. حاول مرة أخرى.",
      };
    }
    revalidatePath("/admin/settings");
    revalidatePath("/admin/social");
    revalidatePath("/", "layout");
    revalidatePath("/ar");
    revalidatePath("/en");
    return { ok: true, sectionKey, visible };
  }

  // Homepage section visibility inside `site_settings.section_visibility`
  const { data: existingRow } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "section_visibility")
    .maybeSingle();

  const currentVisibility: HomeSectionVisibility =
    normalizeHomeSectionVisibility(existingRow?.value);
  const nextVisibility: HomeSectionVisibility = {
    ...currentVisibility,
    [sectionKey]: visible,
  };

  const { error } = await supabase.from("site_settings").upsert(
    {
      key: "section_visibility",
      value: nextVisibility,
      updated_at: nowIso,
    },
    { onConflict: "key" },
  );

  if (error) {
    return {
      ok: false,
      sectionKey,
      visible: !visible,
      error: "تعذر تحديث حالة القسم. حاول مرة أخرى.",
    };
  }

  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
  revalidatePath("/ar");
  revalidatePath("/en");
  return { ok: true, sectionKey, visible };
}
