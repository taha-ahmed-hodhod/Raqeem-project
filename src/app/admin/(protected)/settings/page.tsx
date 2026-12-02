import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminCommercialAndCmsData } from "@/features/admin/queries";
import { normalizeHomeSectionVisibility } from "@/features/settings/section-visibility";
import { SettingsWorkspaceClient } from "@/features/settings/settings-workspace-client";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const supabase = await createSupabaseServerClient();

  const [access, { contactSettings }, settingsRes, announcementRes] =
    await Promise.all([
      verifyAdminAccess(),
      getAdminCommercialAndCmsData(),
      supabase
        .from("site_settings")
        .select("key, value")
        .in("key", ["section_visibility", "poster_popup"]),
      supabase
        .from("site_content")
        .select("value")
        .eq("key", "announcement_bar_enabled")
        .maybeSingle(),
    ]);

  let rawVisibility: unknown = null;
  let posterPopupEnabled = false;
  for (const row of settingsRes.data ?? []) {
    if (row.key === "section_visibility") {
      rawVisibility = row.value;
    }
    if (row.key === "poster_popup" && row.value && typeof row.value === "object") {
      posterPopupEnabled = Boolean(
        (row.value as Record<string, unknown>).enabled,
      );
    }
  }

  const announcementBarEnabled =
    String(announcementRes.data?.value ?? "true")
      .trim()
      .toLowerCase() !== "false";

  const homeVisibility = normalizeHomeSectionVisibility(rawVisibility);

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
                إعدادات النظام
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
            <p className="max-w-2xl text-xs leading-relaxed font-semibold text-[#625B75] sm:text-sm">
              إدارة بيانات حسابك، ومعلومات التواصل، وساعات العمل، والتحكم في
              ظهور أقسام الموقع.
            </p>
          </div>

          <div className="hidden shrink-0 sm:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/settings/header-settings-laptop.png"
              alt=""
              aria-hidden="true"
              className="h-20 w-auto object-contain drop-shadow-[0_6px_14px_rgba(99,36,197,0.14)]"
            />
          </div>
        </div>
      </header>

      <SettingsWorkspaceClient
        initialProfile={{
          displayName: access.displayName,
          avatarUrl: access.avatarUrl,
          loginEmail: access.email ?? "",
        }}
        initialContact={{
          whatsappNumber: contactSettings.whatsappNumber ?? "",
          phoneNumber: contactSettings.phoneNumber ?? "",
          email: contactSettings.email ?? "",
          workingHoursAr: contactSettings.workingHoursAr,
          workingHoursEn: contactSettings.workingHoursEn,
        }}
        initialSections={{
          ...homeVisibility,
          announcementBar: announcementBarEnabled,
          posterPopup: posterPopupEnabled,
        }}
      />
    </div>
  );
}
