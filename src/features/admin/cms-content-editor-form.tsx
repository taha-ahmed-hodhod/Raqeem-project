"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  AlignRight,
  CheckCircle2,
  Loader2,
  Save,
  Search,
  Type,
} from "lucide-react";
import { updateSiteContentAction } from "@/features/admin/actions";
import { useToast } from "@/components/shared/toast-provider";

const SEO_RECOMMENDED_MAX = 160;

export interface CmsContentEditorFormProps {
  contentKey: string;
  label: string;
  description?: string;
  icon?: "type" | "subtitle" | "seo";
  illustrationSrc?: string;
  illustrationAlt?: string;
  initialAr: string;
  initialEn: string;
  multiline?: boolean;
  showCharCount?: boolean;
  saveButtonLabel?: string;
}

export function CmsContentEditorForm({
  contentKey,
  label,
  description,
  icon = "type",
  illustrationSrc,
  illustrationAlt = "",
  initialAr,
  initialEn,
  multiline = false,
  showCharCount = false,
  saveButtonLabel = "حفظ ونشر النص",
}: CmsContentEditorFormProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [savedAr, setSavedAr] = useState(initialAr);
  const [savedEn, setSavedEn] = useState(initialEn);
  const [valueAr, setValueAr] = useState(initialAr);
  const [valueEn, setValueEn] = useState(initialEn);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = valueAr !== savedAr || valueEn !== savedEn;
  const arLen = valueAr.trim().length;
  const enLen = valueEn.trim().length;
  const arTooLong = showCharCount && arLen > SEO_RECOMMENDED_MAX;
  const enTooLong = showCharCount && enLen > SEO_RECOMMENDED_MAX;

  const IconComponent =
    icon === "seo" ? Search : icon === "subtitle" ? AlignRight : Type;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!valueAr.trim()) {
      const msg = "يرجى إدخال النص العربي على الأقل.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("key", contentKey);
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
        showToast({ title: "تم حفظ ونشر النص بنجاح", variant: "success" });
        router.refresh();
      } else {
        const msg = res.error ?? "تعذّر حفظ النص. يرجى المحاولة مرة أخرى.";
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
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby={`cms-heading-${contentKey}`}
      className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-7"
    >
      {/* Card Header */}
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
            <IconComponent className="h-5 w-5" />
          </div>
          <div>
            <h2
              id={`cms-heading-${contentKey}`}
              className="text-lg font-black text-[#241747] sm:text-xl"
            >
              {label}
            </h2>
            {description && (
              <p className="mt-1 text-xs font-medium text-[#625B75] sm:text-sm">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isDirty ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-3 py-1 text-xs font-extrabold text-[#B76B00]">
              تعديلات غير محفوظة
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#CBEAD9] bg-[#EEFBF3] px-3 py-1 text-xs font-bold text-[#16875D]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              محفوظ
            </span>
          )}
        </div>
      </div>

      {/* Main Content Grid: Bilingual Fields + Left Illustration */}
      <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-[minmax(0,1fr)_110px]">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Arabic (RTL) */}
          <div className="space-y-1.5">
            <label
              htmlFor={`cms-${contentKey}-ar`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              النص باللغة العربية (RTL)
            </label>
            {multiline ? (
              <textarea
                id={`cms-${contentKey}-ar`}
                name="valueAr"
                dir="rtl"
                rows={3}
                value={valueAr}
                onChange={(e) => setValueAr(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/70 px-4 py-3 text-sm font-medium text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            ) : (
              <input
                id={`cms-${contentKey}-ar`}
                name="valueAr"
                dir="rtl"
                type="text"
                value={valueAr}
                onChange={(e) => setValueAr(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/70 px-4 py-3 text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            )}
            {showCharCount && (
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span
                  className={arTooLong ? "text-[#B76B00]" : "text-[#625B75]"}
                >
                  {arLen} / {SEO_RECOMMENDED_MAX} حرف
                </span>
                {arTooLong && (
                  <span className="inline-flex items-center gap-1 text-[#B76B00]">
                    <AlertTriangle className="h-3 w-3" />
                    يفضّل ألا يتجاوز {SEO_RECOMMENDED_MAX} حرفًا لمحركات البحث
                  </span>
                )}
              </div>
            )}
          </div>

          {/* English (LTR) */}
          <div className="space-y-1.5">
            <label
              htmlFor={`cms-${contentKey}-en`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              النص باللغة الإنجليزية (English LTR)
            </label>
            {multiline ? (
              <textarea
                id={`cms-${contentKey}-en`}
                name="valueEn"
                dir="ltr"
                rows={3}
                value={valueEn}
                onChange={(e) => setValueEn(e.target.value)}
                className="w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/70 px-4 py-3 text-left text-sm font-medium text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            ) : (
              <input
                id={`cms-${contentKey}-en`}
                name="valueEn"
                dir="ltr"
                type="text"
                value={valueEn}
                onChange={(e) => setValueEn(e.target.value)}
                className="w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/70 px-4 py-3 text-left text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            )}
            {showCharCount && (
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span
                  className={enTooLong ? "text-[#B76B00]" : "text-[#625B75]"}
                >
                  {enLen} / {SEO_RECOMMENDED_MAX} chars
                </span>
                {enTooLong && (
                  <span className="inline-flex items-center gap-1 text-[#B76B00]">
                    <AlertTriangle className="h-3 w-3" />
                    يُفضّل اختصار الوصف الإنجليزي
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Left decorative illustration on desktop */}
        {illustrationSrc && (
          <div className="hidden items-center justify-center lg:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={illustrationSrc}
              alt={illustrationAlt}
              className="h-24 w-24 object-contain drop-shadow-[0_6px_14px_rgba(99,36,197,0.12)]"
            />
          </div>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-4 py-2.5 text-xs font-extrabold text-[#D92D4B]"
        >
          {error}
        </p>
      )}

      {/* Card Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-[#F2ECF9] pt-4">
        <button
          type="submit"
          disabled={submitting || !isDirty}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(99,36,197,0.22)] transition hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saveButtonLabel}
        </button>
      </div>
    </form>
  );
}
