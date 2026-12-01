"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, BookOpen, Loader2, Plus, Save } from "lucide-react";
import type { PromotionRow } from "@/lib/supabase/types";
import { upsertPromotionTierAction } from "@/features/admin/actions";
import { DiscountTierCard } from "@/features/admin/discount-tier-card";
import { useToast } from "@/components/shared/toast-provider";

interface PromotionsManagerClientProps {
  initialPromotions: PromotionRow[];
}

function sortPromotions(list: PromotionRow[]): PromotionRow[] {
  return [...list].sort((a, b) => a.min_quantity - b.min_quantity);
}

function normalizeDigits(raw: string): string {
  return raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim();
}

export function PromotionsManagerClient({
  initialPromotions,
}: PromotionsManagerClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [promotions, setPromotions] = useState<PromotionRow[]>(() =>
    sortPromotions(initialPromotions),
  );

  // Add / Update Tier Form state
  const [bookCountInput, setBookCountInput] = useState("");
  const [percentInput, setPercentInput] = useState("");
  const [titleArInput, setTitleArInput] = useState("");
  const [titleEnInput, setTitleEnInput] = useState("");
  const [submittingNew, setSubmittingNew] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [pendingOverwrite, setPendingOverwrite] = useState<{
    existing: PromotionRow;
    nextPercent: number;
    nextTitleAr: string;
    nextTitleEn: string;
  } | null>(null);

  const normalizedCountStr = normalizeDigits(bookCountInput);
  const parsedCount = Number(normalizedCountStr);
  const existingMatch =
    normalizedCountStr !== "" && Number.isInteger(parsedCount)
      ? promotions.find((p) => p.min_quantity === parsedCount) ?? null
      : null;

  function handleTierSaved(updated: PromotionRow) {
    setPromotions((prev) => {
      const exists = prev.some((p) => p.min_quantity === updated.min_quantity);
      const next = exists
        ? prev.map((p) =>
            p.min_quantity === updated.min_quantity ? updated : p,
          )
        : [...prev, updated];
      return sortPromotions(next);
    });
  }

  async function executeAddOrUpdate(params: {
    bookCount: number;
    percent: number;
    titleAr: string;
    titleEn: string;
    isOverwrite: boolean;
  }) {
    setSubmittingNew(true);
    setAddError(null);

    try {
      const formData = new FormData();
      formData.set("bookCount", String(params.bookCount));
      formData.set("percent", String(params.percent));
      formData.set("titleAr", params.titleAr);
      formData.set("titleEn", params.titleEn);
      if (params.isOverwrite) {
        formData.set("preserveActive", "true");
      } else {
        formData.set("active", "true");
      }

      const res = await upsertPromotionTierAction(formData);
      if (res.ok && res.promotion) {
        handleTierSaved(res.promotion);
        setBookCountInput("");
        setPercentInput("");
        setTitleArInput("");
        setTitleEnInput("");
        setPendingOverwrite(null);
        showToast({
          title: params.isOverwrite
            ? "تم تحديث شريحة الخصم بنجاح"
            : "تمت إضافة شريحة الخصم الجديدة بنجاح",
          variant: "success",
        });
        router.refresh();
      } else {
        const msg = res.error ?? "تعذّر حفظ الشريحة. يرجى المحاولة مرة أخرى.";
        setAddError(msg);
        showToast({ title: msg, variant: "error" });
        if (res.requiresLogin) {
          router.push("/admin/login");
        }
      }
    } catch {
      const msg = "حدث خطأ غير متوقع أثناء حفظ الشريحة.";
      setAddError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setSubmittingNew(false);
    }
  }

  function handleAddFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingNew) return;
    setAddError(null);

    const countStr = normalizeDigits(bookCountInput);
    const percentStr = normalizeDigits(percentInput);
    const count = Number(countStr);
    const percent = Number(percentStr);

    if (
      countStr === "" ||
      !Number.isInteger(count) ||
      count < 2 ||
      count > 50
    ) {
      const msg = "يرجى إدخال حد أدنى صحيح لعدد الكتب (عدد صحيح بين 2 و50).";
      setAddError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    if (
      percentStr === "" ||
      !Number.isInteger(percent) ||
      percent < 0 ||
      percent > 100
    ) {
      const msg = "يرجى إدخال نسبة خصم صحيحة بين 0% و100%.";
      setAddError(msg);
      showToast({ title: msg, variant: "error" });
      return;
    }

    const existing = promotions.find((p) => p.min_quantity === count) ?? null;
    if (existing) {
      // Never silently overwrite an existing tier — ask explicit confirmation first
      setPendingOverwrite({
        existing,
        nextPercent: percent,
        nextTitleAr: titleArInput.trim(),
        nextTitleEn: titleEnInput.trim(),
      });
      return;
    }

    void executeAddOrUpdate({
      bookCount: count,
      percent,
      titleAr: titleArInput.trim(),
      titleEn: titleEnInput.trim(),
      isOverwrite: false,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Dynamic Responsive Grid of Discount Tier Cards (2 per row on Desktop, sorted ascending) */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-2">
        {promotions.map((promo) => (
          <DiscountTierCard
            key={promo.min_quantity}
            promotion={promo}
            onSaved={handleTierSaved}
          />
        ))}
      </div>

      {/* Add / Update Additional Discount Tier Card */}
      <section
        aria-labelledby="add-discount-tier-heading"
        className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-6"
      >
        {/* Header */}
        <div className="mb-5 flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
            <Plus className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="add-discount-tier-heading"
              className="text-lg font-black text-[#241747] sm:text-xl"
            >
              إضافة أو تحديث شريحة خصم إضافية
            </h2>
            <p className="mt-1 text-xs font-medium text-[#625B75] sm:text-sm">
              أضف شريحة خصم جديدة لعدد أكبر من الكتب، أو عدّل شريحة موجودة.
            </p>
          </div>
        </div>

        {/* Inline Notice when entered min_quantity already exists */}
        {existingMatch && (
          <div className="mb-4 flex items-center gap-2 rounded-2xl border border-[#F6D58E] bg-[#FFFBEB] px-4 py-2.5 text-xs font-extrabold text-[#925400]">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B76B00]" aria-hidden="true" />
            <span>
              توجد بالفعل شريحة لـ {existingMatch.min_quantity} كتب بنسبة{" "}
              {existingMatch.percent}% — سيُطلب منك التأكيد قبل تحديثها.
            </span>
          </div>
        )}

        {/* Form + Shopping Cart Illustration */}
        <form
          onSubmit={handleAddFormSubmit}
          noValidate
          className="grid grid-cols-1 items-end gap-4 lg:grid-cols-[minmax(0,1fr)_128px]"
        >
          <div className="grid grid-cols-1 items-end gap-3.5 sm:grid-cols-2 xl:grid-cols-[135px_125px_minmax(0,1fr)_minmax(0,1fr)_145px]">
            {/* Min Book Count */}
            <div className="space-y-1.5">
              <label
                htmlFor="new-bookCount"
                className="block text-xs font-extrabold text-[#241747]"
              >
                الحد الأدنى لعدد الكتب
              </label>
              <div className="relative flex items-center">
                <span className="pointer-events-none absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3EAFF] text-[#6324C5]">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <input
                  id="new-bookCount"
                  name="bookCount"
                  type="text"
                  inputMode="numeric"
                  required
                  dir="ltr"
                  placeholder="مثال: 4"
                  value={bookCountInput}
                  onChange={(e) => {
                    setBookCountInput(normalizeDigits(e.target.value));
                    if (addError) setAddError(null);
                  }}
                  className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-11 ps-3 text-right text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                />
              </div>
            </div>

            {/* Discount Percent */}
            <div className="space-y-1.5">
              <label
                htmlFor="new-percent"
                className="block text-xs font-extrabold text-[#241747]"
              >
                نسبة الخصم (%)
              </label>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3EAFF] text-xs font-black text-[#6324C5]"
                >
                  %
                </span>
                <input
                  id="new-percent"
                  name="percent"
                  type="text"
                  inputMode="numeric"
                  required
                  dir="ltr"
                  placeholder="مثال: 25"
                  value={percentInput}
                  onChange={(e) => {
                    setPercentInput(normalizeDigits(e.target.value));
                    if (addError) setAddError(null);
                  }}
                  className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-11 ps-3 text-right text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                />
              </div>
            </div>

            {/* Arabic Title */}
            <div className="space-y-1.5">
              <label
                htmlFor="new-titleAr"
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
                  id="new-titleAr"
                  name="titleAr"
                  type="text"
                  dir="rtl"
                  placeholder="خصم 25% عند طلب 4 كتب فأكثر"
                  value={titleArInput}
                  onChange={(e) => setTitleArInput(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-11 ps-3 text-sm font-medium text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                />
              </div>
            </div>

            {/* English Title */}
            <div className="space-y-1.5">
              <label
                htmlFor="new-titleEn"
                className="block text-xs font-extrabold text-[#241747]"
              >
                العنوان بالإنجليزية
              </label>
              <div className="relative flex items-center">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute end-3 flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3EAFF] text-xs font-black text-[#6324C5]"
                >
                  A
                </span>
                <input
                  id="new-titleEn"
                  name="titleEn"
                  type="text"
                  dir="ltr"
                  placeholder="25% off for 4+ books"
                  value={titleEnInput}
                  onChange={(e) => setTitleEnInput(e.target.value)}
                  className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pe-11 ps-3 text-left text-sm font-medium text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                />
              </div>
            </div>

            {/* Save Tier Button */}
            <button
              type="submit"
              disabled={submittingNew}
              className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-4 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(99,36,197,0.22)] transition duration-200 hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submittingNew ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>حفظ الشريحة</span>
            </button>
          </div>

          {/* Left Shopping Cart Illustration */}
          <div className="hidden items-center justify-center lg:flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/promotions/add-tier-cart.png"
              alt=""
              aria-hidden="true"
              className="h-24 w-auto object-contain drop-shadow-[0_6px_14px_rgba(99,36,197,0.14)]"
            />
          </div>
        </form>

        {addError && (
          <p
            role="alert"
            className="mt-4 rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-4 py-2.5 text-xs font-extrabold text-[#D92D4B]"
          >
            {addError}
          </p>
        )}
      </section>

      {/* Confirmation Dialog before Overwriting an Existing Tier */}
      {pendingOverwrite && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="overwrite-tier-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180E30]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E8E1F2] bg-white p-6 shadow-2xl">
            <h3
              id="overwrite-tier-dialog-title"
              className="text-lg font-black text-[#241747]"
            >
              تحديث شريحة خصم موجودة؟
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#625B75]">
              توجد بالفعل شريحة تبدأ من{" "}
              <strong className="text-[#241747]">
                {pendingOverwrite.existing.min_quantity} كتب
              </strong>{" "}
              بنسبة خصم{" "}
              <strong className="text-[#241747]">
                {pendingOverwrite.existing.percent}%
              </strong>
              . هل تريد تحديثها إلى{" "}
              <strong className="text-[#6324C5]">
                {pendingOverwrite.nextPercent}%
              </strong>{" "}
              مع الحفاظ على حالة تفعيلها الحالية؟
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingOverwrite(null)}
                disabled={submittingNew}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-2xl border border-[#E8E1F2] bg-white px-4 py-2 text-sm font-bold text-[#625B75] hover:bg-[#FAF7FF]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={submittingNew}
                onClick={() =>
                  void executeAddOrUpdate({
                    bookCount: pendingOverwrite.existing.min_quantity,
                    percent: pendingOverwrite.nextPercent,
                    titleAr:
                      pendingOverwrite.nextTitleAr ||
                      pendingOverwrite.existing.title_ar,
                    titleEn:
                      pendingOverwrite.nextTitleEn ||
                      pendingOverwrite.existing.title_en,
                    isOverwrite: true,
                  })
                }
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2 text-sm font-extrabold text-white hover:bg-[#541CA9] disabled:opacity-60"
              >
                {submittingNew && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                تأكيد التحديث
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
