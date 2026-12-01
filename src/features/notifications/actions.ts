"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  dispatchNotificationOutbox,
  sendAdminTestEmail,
  sendAdminTestPush,
  type OutboxDispatchSummary,
} from "./dispatcher";

const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(2048),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({
    p256dh: z.string().min(10).max(512),
    auth: z.string().min(10).max(512),
  }),
  userAgent: z.string().max(400).optional(),
});

export type PushSubscriptionInput = z.infer<typeof pushSubscriptionSchema>;

export async function savePushSubscriptionAction(
  input: PushSubscriptionInput,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتعديل اشتراكات الإشعارات." };
  }

  const parsed = pushSubscriptionSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: "بيانات اشتراك الإشعارات غير صالحة.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { endpoint, expirationTime, keys, userAgent } = parsed.data;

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
    return {
      ok: false,
      error: "تعذر حفظ اشتراك الإشعارات في قاعدة البيانات.",
    };
  }

  revalidatePath("/admin/notifications");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function removePushSubscriptionAction(
  endpoint: string,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بإلغاء اشتراك الإشعارات." };
  }

  if (!endpoint || endpoint.length > 2048) {
    return { ok: false, error: "معرف الاشتراك غير صالح." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint);

  if (error) {
    return {
      ok: false,
      error: "تعذر إلغاء اشتراك الإشعارات.",
    };
  }

  revalidatePath("/admin/notifications");
  revalidatePath("/admin/settings");
  return { ok: true };
}

export async function dispatchOutboxNowAction(): Promise<{
  ok: boolean;
  summary: OutboxDispatchSummary;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return {
      ok: false,
      summary: {
        processed: 0,
        sent: 0,
        failed: 0,
        skipped: 0,
        expiredSubscriptionsRemoved: 0,
        errors: [],
      },
    };
  }
  const supabase = await createSupabaseServerClient();
  const summary = await dispatchNotificationOutbox({
    supabaseClient: supabase,
    limit: 25,
    forceRetry: true,
  });

  revalidatePath("/admin/notifications");
  return {
    ok: summary.errors.length === 0 || summary.sent > 0,
    summary,
  };
}

export async function sendTestPushAction(): Promise<{
  ok: boolean;
  delivered: number;
  expiredRemoved: number;
  error?: string;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, delivered: 0, expiredRemoved: 0, error: "unauthorized" };
  }
  const supabase = await createSupabaseServerClient();
  const result = await sendAdminTestPush(supabase);

  revalidatePath("/admin/notifications");
  return result;
}

/**
 * Toggles automated admin email notifications (`site_settings.notification_preferences`).
 */
export async function toggleEmailNotificationsAction(
  enabled: boolean,
): Promise<{ ok: boolean; enabled: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return {
      ok: false,
      enabled: !enabled,
      error: "غير مصرح لك بتعديل إعدادات البريد الإلكتروني.",
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("site_settings").upsert(
    {
      key: "notification_preferences",
      value: { emailEnabled: enabled },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );

  if (error) {
    return {
      ok: false,
      enabled: !enabled,
      error: "تعذّر حفظ إعدادات البريد الإلكتروني. حاول مرة أخرى.",
    };
  }

  revalidatePath("/admin/notifications");
  return { ok: true, enabled };
}

/**
 * Tests the real notification delivery channels (device push, email, or both)
 * without creating any fake order or modifying real counters.
 */
export async function sendTestNotificationAction(
  channel: "push" | "email" | "both",
): Promise<{
  ok: boolean;
  pushResult?: { ok: boolean; message: string };
  emailResult?: { ok: boolean; message: string };
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false };
  }

  const supabase = await createSupabaseServerClient();
  let pushResult: { ok: boolean; message: string } | undefined;
  let emailResult: { ok: boolean; message: string } | undefined;

  if (channel === "push" || channel === "both") {
    const res = await sendAdminTestPush(supabase);
    pushResult = res.ok
      ? {
          ok: true,
          message:
            res.delivered > 1
              ? `تم إرسال الإشعار التجريبي إلى ${res.delivered} أجهزة مسجلة.`
              : "تم إرسال الإشعار إلى جهازك.",
        }
      : {
          ok: false,
          message:
            res.error === "no_push_subscriptions"
              ? "لا يوجد جهاز مفعّل لاستقبال الإشعارات الفورية حاليًا."
              : "تعذّر إرسال الإشعار الفوري في الوقت الحالي.",
        };
  }

  if (channel === "email" || channel === "both") {
    const res = await sendAdminTestEmail();
    emailResult = res.ok
      ? {
          ok: true,
          message: "تم قبول البريد الإلكتروني للإرسال بنجاح.",
        }
      : {
          ok: false,
          message: "تعذّر قبول البريد الإلكتروني للإرسال حاليًا. راجع إعدادات البريد.",
        };
  }

  const ok =
    (pushResult ? pushResult.ok : true) && (emailResult ? emailResult.ok : true);

  return { ok, pushResult, emailResult };
}
