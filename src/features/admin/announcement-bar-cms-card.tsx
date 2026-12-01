"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Megaphone,
  Save,
} from "lucide-react";
import {
  toggleAnnouncementBarAction,
  updateSiteContentAction,
} from "@/features/admin/actions";
import { useToast } from "@/components/shared/toast-provider";

export interface AnnouncementBarCmsCardProps {
  initialEnabled: boolean;
  initialAr: string;
  initialEn: string;
}

/**
 * Dedicated CMS card for the Announcement Bar:
 * 1. Instant real-time visibility Toggle (`announcement_bar_enabled`) saved immediately
 *    to DB without touching unsaved text drafts or reloading the page.
 * 2. Bilingual Arabic/English editors with explicit Save button.
 * 3. Live icon-free preview matching the exact public AnnouncementBar rendering.
 */
export function AnnouncementBarCmsCard({
  initialEnabled,
  initialAr,
  initialEn,
}: AnnouncementBarCmsCardProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [enabled, setEnabled] = useState(initialEnabled);
  const [toggling, setToggling] = useState(false);

  const [savedAr, setSavedAr] = useState(initialAr);
  const [savedEn, setSavedEn] = useState(initialEn);
  const [valueAr, setValueAr] = useState(initialAr);
  const [valueEn, setValueEn] = useState(initialEn);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewLocale, setPreviewLocale] = useState<"ar" | "en">("ar");

  const isDirty = valueAr !== savedAr || valueEn !== savedEn;
  const previewText =
    previewLocale === "ar" ? valueAr.trim() : valueEn.trim();

  async function handleToggleVisibility() {
    if (toggling) return;
    const prev = enabled;
    const next = !prev;
    setEnabled(next);
    setToggling(true);
    setError(null);

    try {
      const res = await toggleAnnouncementBarAction(next);
      if (res.ok) {
        showToast({
          title: next
            ? "تم تفعيل شريط الإعلان على الموقع"
            : "تم إخفاء شريط الإعلان من الموقع",
          variant: "success",
        });
      } else {
        setEnabled(prev);
        const msg = res.error ?? "تعذّر تحديث حالة شريط الإعلان.";
        setError(msg);
        showToast({ title: msg, variant: "error" });
        if (res.requiresLogin) {
          router.push("/admin/login");
        }
      }
    } catch {
      setEnabled(prev);
      const msg = "حدث خطأ أثناء تحديث حالة شريط الإعلان.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setToggling(false);
    }
  }

  async function handleSaveText(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (!valueAr.trim()) {
      const msg = "يرجى إدخال نص شريط الإعلان بالعربية على الأقل.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.set("key", "announcement_bar");
      formData.set("valueAr", valueAr);
      formData.set("valueEn", valueEn);

      const res = await updateSiteContentAction(formData);
      if (res.ok) {
        const cleanAr = valueAr.trim();
        const cleanEn = valueEn.trim();
        setSavedAr(cleanAr);
        setSavedEn(cleanEn);
        setValueAr(cleanAr);
        setValueEn(cleanEn);
        showToast({ title: "تم حفظ ونشر نص شريط الإعلان بنجاح", variant: "success" });
        router.refresh();
      } else {
        const msg = res.error ?? "تعذّر حفظ نص شريط الإعلان.";
        setError(msg);
        showToast({ title: msg, variant: "error" });
        if (res.requiresLogin) {
          router.push("/admin/login");
        }
      }
    } catch {
      const msg = "حدث خطأ غير متوقع أثناء الحفظ.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="cms-announcement-bar-heading"
      className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-7"
    >
      {/* Card Header + Instant Real-Time Toggle */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <h2
              id="cms-announcement-bar-heading"
              className="text-lg font-black text-[#241747] sm:text-xl"
            >
              شريط الإعلان العلوي (Announcement Bar)
            </h2>
            <p className="mt-1 text-xs font-medium text-[#625B75] sm:text-sm">
              رسالة قصيرة تظهر أعلى الموقع لجذب الانتباه (مثل العروض أو التوصيل).
            </p>
          </div>
        </div>

        {/* Instant Visibility Toggle Control */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#ECE4F8] bg-[#FAF7FF] px-3.5 py-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
              enabled
                ? "border border-[#CBEAD9] bg-[#EEFBF3] text-[#16875D]"
                : "border border-[#E2DCEB] bg-[#F3F0F8] text-[#625B75]"
            }`}
          >
            {enabled ? (
              <Eye className="h-3.5 w-3.5" />
            ) : (
              <EyeOff className="h-3.5 w-3.5" />
            )}
            {enabled ? "شريط الإعلان مفعّل" : "شريط الإعلان مخفي"}
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            aria-label={
              enabled ? "إخفاء شريط الإعلان من الموقع" : "تفعيل شريط الإعلان على الموقع"
            }
            disabled={toggling}
            onClick={handleToggleVisibility}
            dir="ltr"
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#6324C5]/30 disabled:cursor-wait disabled:opacity-70 ${
              enabled ? "bg-[#6324C5]" : "bg-[#D4CCE3]"
            }`}
          >
            <span
              className={`inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
                enabled ? "translate-x-5" : "translate-x-0"
              }`}
            >
              {toggling && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6324C5]" />
              )}
            </span>
          </button>
        </div>
      </div>

      {/* Form Body */}
      <form onSubmit={handleSaveText}>
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(0,1fr)_110px]">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Arabic */}
            <div className="space-y-1.5">
              <label
                htmlFor="cms-announcement-ar"
                className="block text-xs font-extrabold text-[#241747]"
              >
                النص باللغة العربية (RTL)
              </label>
              <textarea
                id="cms-announcement-ar"
                name="valueAr"
                dir="rtl"
                rows={2}
                value={valueAr}
                onChange={(e) => setValueAr(e.target.value)}
                required
                placeholder="اكتب نص الإعلان بالعربية..."
                className="w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/70 px-4 py-3 text-sm font-medium text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            </div>

            {/* English */}
            <div className="space-y-1.5">
              <label
                htmlFor="cms-announcement-en"
                className="block text-xs font-extrabold text-[#241747]"
              >
                النص باللغة الإنجليزية (English LTR)
              </label>
              <textarea
                id="cms-announcement-en"
                name="valueEn"
                dir="ltr"
                rows={2}
                value={valueEn}
                onChange={(e) => setValueEn(e.target.value)}
                placeholder="Write the announcement text in English..."
                className="w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/70 px-4 py-3 text-left text-sm font-medium text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            </div>
          </div>

          {/* Left megaphone illustration */}
          <div className="hidden items-center justify-center lg:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/cms/cms-megaphone.png"
              alt="شريط الإعلان العلوي"
              className="h-24 w-24 object-contain drop-shadow-[0_6px_14px_rgba(99,36,197,0.12)]"
            />
          </div>
        </div>

        {/* Live Preview Box */}
        <div className="mt-5 rounded-2xl border border-[#EAE1F7] bg-[#FAF7FF] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-[#241747]">
                معاينة شريط الإعلان
              </span>
              {!enabled && (
                <span className="rounded-full border border-[#E2DCEB] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#625B75]">
                  غير ظاهر للزوار حاليًا
                </span>
              )}
              {isDirty && (
                <span className="rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-2.5 py-0.5 text-[11px] font-extrabold text-[#B76B00]">
                  معاينة للمسودة (تعديلات غير محفوظة)
                </span>
              )}
            </div>

            <div
              role="group"
              aria-label="تبديل لغة معاينة شريط الإعلان"
              className="inline-flex rounded-xl border border-[#E2D8F2] bg-white p-0.5 text-xs font-extrabold"
            >
              <button
                type="button"
                onClick={() => setPreviewLocale("ar")}
                className={`rounded-lg px-3 py-1 transition ${
                  previewLocale === "ar"
                    ? "bg-[#6324C5] text-white"
                    : "text-[#625B75] hover:text-[#241747]"
                }`}
              >
                عربي
              </button>
              <button
                type="button"
                onClick={() => setPreviewLocale("en")}
                className={`rounded-lg px-3 py-1 transition ${
                  previewLocale === "en"
                    ? "bg-[#6324C5] text-white"
                    : "text-[#625B75] hover:text-[#241747]"
                }`}
              >
                English
              </button>
            </div>
          </div>

          {/* Exact mirror of public AnnouncementBar — zero static icons */}
          <div
            data-testid="cms-announcement-live-preview"
            className={`overflow-hidden rounded-xl bg-gradient-to-l from-[#6324C5] via-[#6D28D9] to-[#4F1D9E] px-4 py-2.5 text-center text-white transition-opacity ${
              enabled ? "opacity-100" : "opacity-50"
            }`}
          >
            <p
              dir={previewLocale === "ar" ? "rtl" : "ltr"}
              className="text-xs font-bold leading-snug text-white/95 sm:text-[13px]"
            >
              {previewText ||
                (previewLocale === "ar"
                  ? "اكتب نص الإعلان لتظهر معاينته هنا..."
                  : "Type announcement text to preview it here...")}
            </p>
          </div>
          <p className="mt-2 text-[11px] font-medium text-[#625B75]">
            يُعرض النص تمامًا كما تكتبه دون أي أيقونات تلقائية.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-4 py-2.5 text-xs font-extrabold text-[#D92D4B]"
          >
            {error}
          </p>
        )}

        {/* Footer */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F2ECF9] pt-4">
          <div className="flex items-center gap-2">
            {isDirty ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-3 py-1 text-xs font-extrabold text-[#B76B00]">
                تعديلات غير محفوظة
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#CBEAD9] bg-[#EEFBF3] px-3 py-1 text-xs font-bold text-[#16875D]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                النص محفوظ
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={saving || !isDirty}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(99,36,197,0.22)] transition hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            حفظ ونشر النص
          </button>
        </div>
      </form>
    </section>
  );
}
