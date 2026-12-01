"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Percent, Save } from "lucide-react";
import type { PromotionRow } from "@/lib/supabase/types";
import { upsertPromotionTierAction } from "@/features/admin/actions";
import { useToast } from "@/components/shared/toast-provider";

export interface DiscountTierCardProps {
  promotion: PromotionRow;
  onSaved?: (updated: PromotionRow) => void;
}

export function formatTierHeadingParts(minQuantity: number): {
  highlight: string;
} {
  if (minQuantity === 2) {
    return { highlight: "كتابين" };
  }
  return { highlight: `${minQuantity} كتب` };
}

/**
 * Reusable card for editing a single quantity discount tier.
 * - Dynamic scalloped golden badge renders ONLY the saved percentage (never unsaved drafts).
 * - Single Toggle switch (no checkbox) saved explicitly with the card's Save button.
 * - Independent state per card so saving one card never affects unsaved edits in others.
 */
export function DiscountTierCard({ promotion, onSaved }: DiscountTierCardProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [saved, setSaved] = useState({
    percent: promotion.percent,
    titleAr: promotion.title_ar,
    titleEn: promotion.title_en,
    active: promotion.active,
  });

  const [percentInput, setPercentInput] = useState(String(promotion.percent));
  const [titleAr, setTitleAr] = useState(promotion.title_ar);
  const [titleEn, setTitleEn] = useState(promotion.title_en);
  const [active, setActive] = useState(promotion.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync if the Add/Update bottom form explicitly updated this same tier after confirmation
  const [prevUpdatedAt, setPrevUpdatedAt] = useState(promotion.updated_at);
  if (promotion.updated_at !== prevUpdatedAt) {
    setPrevUpdatedAt(promotion.updated_at);
    setSaved({
      percent: promotion.percent,
      titleAr: promotion.title_ar,
      titleEn: promotion.title_en,
      active: promotion.active,
    });
    setPercentInput(String(promotion.percent));
    setTitleAr(promotion.title_ar);
    setTitleEn(promotion.title_en);
    setActive(promotion.active);
  }

  const parsedPercent = Number(percentInput.trim());
  const isPercentValid =
    percentInput.trim() !== "" &&
    Number.isInteger(parsedPercent) &&
    parsedPercent >= 0 &&
    parsedPercent <= 100;

  const isDirty =
    parsedPercent !== saved.percent ||
    titleAr.trim() !== saved.titleAr.trim() ||
    titleEn.trim() !== saved.titleEn.trim() ||
    active !== saved.active;

  const { highlight } = formatTierHeadingParts(promotion.min_quantity);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (!isPercentValid) {
      const msg = "يرجى إدخال نسبة خصم صحيحة بين 0% و100%.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    if (!titleAr.trim() || !titleEn.trim()) {
      const msg = "يرجى إدخال عنوان العرض باللغتين العربية والإنجليزية.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.set("bookCount", String(promotion.min_quantity));
      formData.set("percent", String(parsedPercent));
      formData.set("titleAr", titleAr.trim());
      formData.set("titleEn", titleEn.trim());
      formData.set("active", active ? "true" : "false");

      const res = await upsertPromotionTierAction(formData);
      if (res.ok) {
        const nextPromo: PromotionRow = res.promotion ?? {
          ...promotion,
          percent: parsedPercent,
          title_ar: titleAr.trim(),
          title_en: titleEn.trim(),
          active,
          updated_at: new Date().toISOString(),
        };

        setSaved({
          percent: nextPromo.percent,
          titleAr: nextPromo.title_ar,
          titleEn: nextPromo.title_en,
          active: nextPromo.active,
        });
        setPercentInput(String(nextPromo.percent));
        setTitleAr(nextPromo.title_ar);
        setTitleEn(nextPromo.title_en);
        setActive(nextPromo.active);
        setPrevUpdatedAt(nextPromo.updated_at);
        onSaved?.(nextPromo);
        showToast({ title: "تم حفظ تعديلات العرض بنجاح", variant: "success" });
      } else {
        const msg =
          res.error ?? "تعذّر حفظ تعديلات العرض. يرجى المحاولة مرة أخرى.";
        setError(msg);
        showToast({ title: msg, variant: "error" });
        if (res.requiresLogin) {
          router.push("/admin/login");
        }
      }
    } catch {
      const msg = "حدث خطأ غير متوقع أثناء الحفظ. حاول مرة أخرى.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby={`promo-card-heading-${promotion.min_quantity}`}
      className="flex h-full flex-col rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] transition-shadow duration-200 hover:shadow-[0_12px_32px_rgba(99,36,197,0.09)] motion-reduce:transition-none sm:p-6"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2ECF9] pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF0F6] text-[#D92D6B]">
            <Percent className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2
            id={`promo-card-heading-${promotion.min_quantity}`}
            className="text-lg font-black text-[#241747] sm:text-xl"
          >
            عرض{" "}
            <span className="relative inline-block">
              <span>{highlight}</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 110 14"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -bottom-1.5 left-0 h-2.5 w-full"
              >
                <path
                  d="M 3,9 C 30,4 78,4 107,8"
                  fill="none"
                  stroke="#FFC928"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
              </svg>
            </span>{" "}
            أو أكثر
          </h2>
        </div>

        {/* Status Badge + Single Toggle */}
        <div className="flex flex-wrap items-center gap-2.5">
          {isDirty && (
            <span className="inline-flex items-center rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-extrabold text-[#B76B00]">
              تعديلات غير محفوظة
            </span>
          )}

          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold transition-colors duration-200 ${
              active
                ? "border border-[#CBEAD9] bg-[#EEFBF3] text-[#16875D]"
                : "border border-[#E2DCEB] bg-[#F3F0F8] text-[#625B75]"
            }`}
          >
            {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{active ? "مفعّل" : "غير مفعّل"}</span>
          </span>

          <button
            type="button"
            role="switch"
            aria-checked={active}
            aria-label={
              active
                ? `إيقاف عرض ${highlight} أو أكثر`
                : `تفعيل عرض ${highlight} أو أكثر`
            }
            onClick={() => setActive((prev) => !prev)}
            dir="ltr"
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#6324C5]/30 motion-reduce:transition-none ${
              active ? "bg-[#6324C5]" : "bg-[#D4CCE3]"
            }`}
          >
            <span
              className={`inline-block h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 motion-reduce:transition-none ${
                active ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Body: Right Fields + Vertical Divider + Left Dynamic Discount Illustration */}
      <div className="mt-5 grid flex-1 grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_172px]">
        {/* Fields Column (RTL Right) */}
        <div className="flex flex-col gap-4">
          {/* Discount Percentage */}
          <div className="space-y-1.5">
            <label
              htmlFor={`percent-${promotion.min_quantity}`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              نسبة الخصم المئوية (%)
            </label>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute end-3 flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3EAFF] text-sm font-black text-[#6324C5]"
              >
                %
              </span>
              <input
                id={`percent-${promotion.min_quantity}`}
                name="percent"
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                step={1}
                required
                dir="ltr"
                value={percentInput}
                onChange={(e) => {
                  setPercentInput(e.target.value);
                  if (error) setError(null);
                }}
                className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-13 ps-4 text-right text-base font-black text-[#241747] tabular-nums transition duration-200 focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            </div>
          </div>

          {/* Arabic Title */}
          <div className="space-y-1.5">
            <label
              htmlFor={`promo-ar-${promotion.min_quantity}`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              عنوان العرض بالعربية
            </label>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3EAFF] text-xs font-black text-[#6324C5]"
              >
                ض
              </span>
              <input
                id={`promo-ar-${promotion.min_quantity}`}
                name="titleAr"
                type="text"
                dir="rtl"
                required
                value={titleAr}
                onChange={(e) => {
                  setTitleAr(e.target.value);
                  if (error) setError(null);
                }}
                className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-12 ps-4 text-sm font-bold text-[#241747] transition duration-200 focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            </div>
          </div>

          {/* English Title */}
          <div className="space-y-1.5">
            <label
              htmlFor={`promo-en-${promotion.min_quantity}`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              عنوان العرض بالإنجليزية
            </label>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3EAFF] text-xs font-black text-[#6324C5]"
              >
                A
              </span>
              <input
                id={`promo-en-${promotion.min_quantity}`}
                name="titleEn"
                type="text"
                dir="ltr"
                required
                value={titleEn}
                onChange={(e) => {
                  setTitleEn(e.target.value);
                  if (error) setError(null);
                }}
                className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-12 ps-4 text-left text-sm font-bold text-[#241747] transition duration-200 focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            </div>
          </div>
        </div>

        {/* Left Dynamic Discount Illustration (books + live HTML/SVG golden starburst badge) */}
        <div className="flex flex-col items-center justify-center sm:border-s sm:border-[#F0E9FA] sm:ps-5">
          <div
            className={`relative flex w-full max-w-[164px] flex-col items-center justify-center rounded-[24px] bg-gradient-to-b from-[#F8F3FF] to-[#F1E6FF]/75 px-3 py-4 transition-opacity duration-200 ${
              active ? "opacity-100" : "opacity-55 grayscale-[40%]"
            }`}
          >
            {/* Dynamic Golden Scalloped Badge (renders saved.percent ONLY) */}
            <div
              data-testid={`dynamic-discount-badge-${promotion.min_quantity}`}
              className="relative z-10 -mb-5 flex h-24 w-24 items-center justify-center"
            >
              {/* Hand-drawn yellow rays on top-left */}
              <svg
                aria-hidden="true"
                viewBox="0 0 36 36"
                className="pointer-events-none absolute -left-4 top-2 h-7 w-7 text-[#FFC928]"
                fill="none"
                stroke="currentColor"
                strokeWidth="4.5"
                strokeLinecap="round"
              >
                <line x1="20" y1="6" x2="26" y2="16" />
                <line x1="8" y1="14" x2="18" y2="21" />
                <line x1="6" y1="27" x2="17" y2="28" />
              </svg>

              {/* Scalloped Golden Seal SVG */}
              <svg
                aria-hidden="true"
                viewBox="0 0 120 120"
                className="absolute inset-0 h-full w-full drop-shadow-[0_6px_12px_rgba(245,180,0,0.3)]"
              >
                <defs>
                  <linearGradient
                    id={`seal-grad-${promotion.min_quantity}`}
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#FFF099" />
                    <stop offset="55%" stopColor="#FFD84D" />
                    <stop offset="100%" stopColor="#FFC11E" />
                  </linearGradient>
                </defs>
                <path
                  d="M60 5 C65 5 68 11 73 12 C78 13 84 9 88 12 C92 15 92 22 96 25 C100 28 107 28 109 33 C111 38 108 44 110 49 C112 54 117 57 117 62 C117 67 112 71 110 76 C108 81 111 87 109 92 C107 97 100 97 96 100 C92 103 92 110 88 113 C84 116 78 112 73 113 C68 114 65 119 60 119 C55 119 52 114 47 113 C42 112 36 116 32 113 C28 110 28 103 24 100 C20 97 13 97 11 92 C9 87 12 81 10 76 C8 71 3 67 3 62 C3 57 8 54 10 49 C12 44 9 38 11 33 C13 28 20 28 24 25 C28 22 28 15 32 12 C36 9 42 13 47 12 C52 11 55 5 60 5 Z"
                  fill={`url(#seal-grad-${promotion.min_quantity})`}
                  stroke="#F5B400"
                  strokeWidth="2.5"
                />
              </svg>

              {/* Dynamic HTML Text inside Golden Seal */}
              <div className="relative z-10 flex flex-col items-center justify-center leading-none">
                <span className="text-xs font-black text-[#43158C]">خصم</span>
                <span
                  dir="ltr"
                  className="mt-0.5 text-[24px] font-black tracking-tight text-[#D92D4B] tabular-nums"
                >
                  {saved.percent}%
                </span>
              </div>
            </div>

            {/* 3D Stacked Books Asset */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/promotions/tier-books-stack.png"
              alt={`رسمة كتب عرض ${highlight} أو أكثر`}
              className="relative z-0 h-24 w-auto object-contain drop-shadow-[0_8px_14px_rgba(99,36,197,0.16)]"
            />
          </div>
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-4 py-2.5 text-xs font-extrabold text-[#D92D4B]"
        >
          {error}
        </p>
      )}

      {/* Full-Width Save Button */}
      <div className="mt-5 pt-1">
        <button
          type="submit"
          disabled={saving || !isDirty}
          className="inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-3 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(99,36,197,0.24)] transition duration-200 hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>حفظ تعديلات العرض</span>
        </button>
      </div>
    </form>
  );
}
