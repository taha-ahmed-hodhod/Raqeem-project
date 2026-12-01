"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Coins, Loader2, Save, Tag } from "lucide-react";
import type { BookVariantRow } from "@/lib/supabase/types";
import { updateBookVariantPriceAction } from "@/features/admin/actions";
import { useToast } from "@/components/shared/toast-provider";

interface BookPackagePricingCardProps {
  variant: BookVariantRow;
}

function formatPriceDisplay(priceEgp: number): string {
  return Number.isInteger(priceEgp)
    ? String(priceEgp)
    : priceEgp.toFixed(2).replace(/\.?0+$/, "");
}

export function BookPackagePricingCard({ variant }: BookPackagePricingCardProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [saved, setSaved] = useState({
    priceEgp: variant.price_egp,
    titleAr: variant.title_ar,
    titleEn: variant.title_en,
    active: variant.active,
  });

  const [priceInput, setPriceInput] = useState(
    formatPriceDisplay(variant.price_egp),
  );
  const [titleAr, setTitleAr] = useState(variant.title_ar);
  const [titleEn, setTitleEn] = useState(variant.title_en);
  const [active, setActive] = useState(variant.active);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedPrice = Number(priceInput.trim());
  const isPriceValid =
    priceInput.trim() !== "" &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0 &&
    parsedPrice <= 100000;

  const isDirty =
    Math.round((Number.isFinite(parsedPrice) ? parsedPrice : -1) * 100) !==
      Math.round(saved.priceEgp * 100) ||
    titleAr.trim() !== saved.titleAr.trim() ||
    titleEn.trim() !== saved.titleEn.trim() ||
    active !== saved.active;

  const bookImageSrc =
    variant.page_count === 24
      ? "/images/pricing/book-24-pages.png"
      : "/images/pricing/book-12-pages.png";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    setError(null);

    if (!isPriceValid) {
      const msg = "يرجى إدخال سعر صالح أكبر من صفر بالجنيه المصري.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    if (!titleAr.trim() || !titleEn.trim()) {
      const msg = "يرجى إدخال عنوان الباقة باللغتين العربية والإنجليزية.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.set("pages", String(variant.page_count));
      formData.set("priceEgp", String(parsedPrice));
      formData.set("titleAr", titleAr.trim());
      formData.set("titleEn", titleEn.trim());
      formData.set("active", active ? "true" : "false");

      const res = await updateBookVariantPriceAction(formData);
      if (res.ok) {
        const nextSaved = res.variant
          ? {
              priceEgp: res.variant.price_egp,
              titleAr: res.variant.title_ar,
              titleEn: res.variant.title_en,
              active: res.variant.active,
            }
          : {
              priceEgp: Math.round(parsedPrice * 100) / 100,
              titleAr: titleAr.trim(),
              titleEn: titleEn.trim(),
              active,
            };

        setSaved(nextSaved);
        setPriceInput(formatPriceDisplay(nextSaved.priceEgp));
        setTitleAr(nextSaved.titleAr);
        setTitleEn(nextSaved.titleEn);
        setActive(nextSaved.active);
        showToast({
          title: "تم حفظ تعديلات الباقة بنجاح",
          variant: "success",
        });
      } else {
        const msg =
          res.error ?? "تعذّر حفظ تعديلات الباقة. يرجى المحاولة مرة أخرى.";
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
      aria-labelledby={`pricing-card-heading-${variant.page_count}`}
      className="flex h-full flex-col rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] transition-shadow duration-200 hover:shadow-[0_12px_32px_rgba(99,36,197,0.09)] motion-reduce:transition-none sm:p-6"
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F2ECF9] pb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id={`pricing-card-heading-${variant.page_count}`}
              className="text-lg font-black text-[#241747] sm:text-xl"
            >
              باقة{" "}
              <span className="relative inline-block">
                <span>{variant.page_count} صفحة</span>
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
              تلوين
            </h2>
          </div>
        </div>

        {/* Saved Price Badge (updates ONLY after successful save) */}
        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <span className="inline-flex items-center rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-extrabold text-[#B76B00]">
              تعديلات غير محفوظة
            </span>
          )}
          <span
            data-testid={`saved-price-badge-${variant.page_count}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E4D7FA] bg-[#F3EAFF] px-3.5 py-1.5 text-xs font-extrabold text-[#541CA9]"
          >
            <Tag className="h-3.5 w-3.5 shrink-0 text-[#6324C5]" aria-hidden="true" />
            <span>السعر الحالي: {formatPriceDisplay(saved.priceEgp)} ج.م</span>
          </span>
        </div>
      </div>

      {/* Main Body: Right Fields + Vertical Divider + Left 3D Book Illustration */}
      <div className="mt-5 grid flex-1 grid-cols-1 items-center gap-5 sm:grid-cols-[minmax(0,1fr)_175px]">
        {/* Fields Column (RTL Right) */}
        <div className="flex flex-col gap-4">
          {/* Price Input (EGP) */}
          <div className="space-y-1.5">
            <label
              htmlFor={`price-${variant.page_count}`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              السعر بالجنيه المصري (EGP)
            </label>
            <div className="relative flex items-center">
              <span className="pointer-events-none absolute end-3 flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3EAFF] text-[#6324C5]">
                <Coins className="h-4 w-4" aria-hidden="true" />
              </span>
              <input
                id={`price-${variant.page_count}`}
                name="priceEgp"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                max="100000"
                required
                dir="ltr"
                value={priceInput}
                onChange={(e) => {
                  setPriceInput(e.target.value);
                  if (error) setError(null);
                }}
                className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-13 ps-4 text-right text-base font-black text-[#241747] tabular-nums transition duration-200 focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
              />
            </div>
          </div>

          {/* Arabic Title */}
          <div className="space-y-1.5">
            <label
              htmlFor={`title-ar-${variant.page_count}`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              العنوان باللغة العربية
            </label>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3EAFF] text-xs font-black text-[#6324C5]"
              >
                ض
              </span>
              <input
                id={`title-ar-${variant.page_count}`}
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
              htmlFor={`title-en-${variant.page_count}`}
              className="block text-xs font-extrabold text-[#241747]"
            >
              العنوان باللغة الإنجليزية (English Title)
            </label>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3EAFF] text-xs font-black text-[#6324C5]"
              >
                A
              </span>
              <input
                id={`title-en-${variant.page_count}`}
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

          {/* Single Availability Toggle (replaces checkbox) */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#ECE4F8] bg-[#FAF7FF] px-3.5 py-2.5">
            <span
              className={`text-xs font-extrabold transition-colors duration-200 ${
                active ? "text-[#241747]" : "text-[#625B75]"
              }`}
            >
              {active
                ? "الباقة مفعّلة ومتاحة للطلب في الموقع"
                : "الباقة غير متاحة للطلب حاليًا"}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label={
                active
                  ? `إيقاف باقة ${variant.page_count} صفحة`
                  : `تفعيل باقة ${variant.page_count} صفحة`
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

        {/* 3D Book Illustration Column (RTL Left on Desktop, Bottom/Compact on Mobile) */}
        <div className="flex flex-col items-center justify-center sm:border-s sm:border-[#F0E9FA] sm:ps-5">
          <div
            className={`relative flex h-44 w-full max-w-[180px] items-center justify-center rounded-[24px] bg-gradient-to-b from-[#F8F3FF] to-[#F1E6FF]/70 p-3 transition-opacity duration-200 sm:h-52 ${
              active ? "opacity-100" : "opacity-60 grayscale-[35%]"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={bookImageSrc}
              alt={`كتاب تلوين ${variant.page_count} صفحة`}
              className="h-full w-auto max-w-full object-contain drop-shadow-[0_10px_18px_rgba(99,36,197,0.16)]"
            />
          </div>
          {!active && (
            <span className="mt-2 rounded-full border border-[#E2DCEB] bg-[#F3F0F8] px-2.5 py-0.5 text-[11px] font-bold text-[#625B75]">
              متوقفة حاليًا
            </span>
          )}
        </div>
      </div>

      {/* Inline Validation / Server Error */}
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
          <span>حفظ تعديلات باقة {variant.page_count} صفحة</span>
        </button>
      </div>
    </form>
  );
}
