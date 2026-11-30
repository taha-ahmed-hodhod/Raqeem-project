"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageCircle,
  Phone,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import type {
  GovernorateRow,
  OrderLifecycleStage,
  OrderRow,
} from "@/lib/supabase/types";
import { updateOrderStageInlineAction } from "@/features/admin/actions";
import {
  buildOrderWhatsAppDraft,
  toArabicDigits,
} from "@/features/admin/whatsapp-draft";
import { useToast } from "@/components/shared/toast-provider";
import { cn } from "@/lib/utils";
import {
  getStageMeta,
  ORDER_STAGE_META,
  OrderStatusDropdown,
} from "./order-status-dropdown";

interface AdminOrdersManagerProps {
  orders: OrderRow[];
  governorates: GovernorateRow[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  activeQuery: string;
  activeStage: string;
  activeGov: string;
  onUpdateStage?: (
    orderId: string,
    nextStage: OrderLifecycleStage,
  ) => Promise<{ ok: boolean; error?: string }>;
}

const FILTER_STAGE_CHIPS: Array<{ value: string; label: string }> = [
  { value: "all", label: "الكل" },
  ...ORDER_STAGE_META.map((m) => ({ value: m.value, label: m.label })),
];

function buildOrdersHref(params: {
  q?: string;
  stage?: string;
  gov?: string;
  page?: number;
}): string {
  const sp = new URLSearchParams();
  if (params.q && params.q.trim()) sp.set("q", params.q.trim());
  if (params.gov && params.gov !== "all") sp.set("gov", params.gov);
  if (params.stage && params.stage !== "all") sp.set("stage", params.stage);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return `/admin/orders${qs ? `?${qs}` : ""}`;
}

function buildVisiblePages(current: number, total: number): number[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const start = Math.max(1, Math.min(current - 2, total - 4));
  const end = Math.min(total, start + 4);
  const pages: number[] = [];
  for (let p = start; p <= end; p++) pages.push(p);
  return pages;
}

function computeOrderTotalEgp(ord: OrderRow): number {
  const booksTotalPiastres =
    ord.books_total_piastres && ord.books_total_piastres > 0
      ? ord.books_total_piastres
      : (ord.subtotal_piastres ?? 0) - (ord.discount_piastres ?? 0);
  return Math.round(
    (ord.final_quote_piastres ??
      booksTotalPiastres + (ord.shipping_piastres ?? 0)) / 100,
  );
}

export function AdminOrdersManager({
  orders: serverOrders,
  governorates,
  totalCount: serverTotalCount,
  page,
  pageSize,
  totalPages,
  activeQuery,
  activeStage,
  activeGov,
  onUpdateStage,
}: AdminOrdersManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [stageOverrides, setStageOverrides] = useState<
    Record<string, OrderLifecycleStage>
  >({});
  const [evictedIds, setEvictedIds] = useState<Record<string, boolean>>({});
  const [savingOrderIds, setSavingOrderIds] = useState<Record<string, boolean>>(
    {},
  );
  const [failedRetry, setFailedRetry] = useState<{
    orderId: string;
    orderRef: string;
    targetStage: OrderLifecycleStage;
    message: string;
  } | null>(null);

  const [searchInput, setSearchInput] = useState(activeQuery);
  const [govInput, setGovInput] = useState(activeGov);

  const orders = serverOrders
    .filter((o) => !evictedIds[o.id])
    .map((o) =>
      stageOverrides[o.id]
        ? { ...o, lifecycle_stage: stageOverrides[o.id]! }
        : o,
    );
  const evictedCountOnPage = serverOrders.filter((o) => evictedIds[o.id]).length;
  const totalCount = Math.max(0, serverTotalCount - evictedCountOnPage);

  const govNameMap = new Map(governorates.map((g) => [g.code, g.name_ar]));

  const currentListUrl = buildOrdersHref({
    q: activeQuery,
    stage: activeStage,
    gov: activeGov,
    page,
  });

  const hasActiveFilters =
    Boolean(activeQuery.trim()) || activeStage !== "all" || activeGov !== "all";

  function handleApplySearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    router.push(
      buildOrdersHref({
        q: searchInput,
        gov: govInput,
        stage: activeStage,
        page: 1,
      }),
    );
  }

  function handleClearFilters() {
    setSearchInput("");
    setGovInput("all");
    router.push("/admin/orders");
  }

  async function handleInlineStageChange(
    ord: OrderRow,
    nextStage: OrderLifecycleStage,
  ) {
    if (savingOrderIds[ord.id]) return;

    setFailedRetry(null);
    setSavingOrderIds((prev) => ({ ...prev, [ord.id]: true }));

    try {
      const updater = onUpdateStage ?? updateOrderStageInlineAction;
      const res = await updater(ord.id, nextStage);

      if (!res.ok) {
        const msg = res.error ?? "تعذّر حفظ الحالة الجديدة. حاول مرة أخرى.";
        setFailedRetry({
          orderId: ord.id,
          orderRef: ord.reference,
          targetStage: nextStage,
          message: msg,
        });
        showToast({
          variant: "error",
          title: "تعذّر تحديث حالة الطلب",
          description: msg,
        });
        return;
      }

      const stageLabel = getStageMeta(nextStage).label;
      showToast({
        variant: "success",
        title: "تم تحديث حالة الطلب",
        description: `${ord.reference} ← ${stageLabel}`,
      });

      // If a stage filter is active and this order no longer matches it, remove from list
      if (activeStage !== "all" && nextStage !== activeStage) {
        const remainingOnPage = orders.filter((o) => o.id !== ord.id);
        const nextTotal = Math.max(0, totalCount - 1);
        setEvictedIds((prev) => ({ ...prev, [ord.id]: true }));

        if (remainingOnPage.length === 0 && page > 1) {
          const lastValidPage = Math.max(1, Math.ceil(nextTotal / pageSize));
          router.replace(
            buildOrdersHref({
              q: activeQuery,
              gov: activeGov,
              stage: activeStage,
              page: Math.min(page - 1, lastValidPage),
            }),
          );
          return;
        }

        router.refresh();
        return;
      }

      // Otherwise update badge color & label immediately in place
      setStageOverrides((prev) => ({ ...prev, [ord.id]: nextStage }));
      router.refresh();
    } catch {
      const msg = "حدث خطأ في الاتصال أثناء حفظ الحالة. حاول مرة أخرى.";
      setFailedRetry({
        orderId: ord.id,
        orderRef: ord.reference,
        targetStage: nextStage,
        message: msg,
      });
      showToast({
        variant: "error",
        title: "تعذّر تحديث حالة الطلب",
        description: msg,
      });
    } finally {
      setSavingOrderIds((prev) => {
        const copy = { ...prev };
        delete copy[ord.id];
        return copy;
      });
    }
  }

  function handleWhatsAppClick(ord: OrderRow) {
    const draft = buildOrderWhatsAppDraft(ord);
    if (!draft.ok || !draft.url) {
      showToast({
        variant: "error",
        title: "تعذّر فتح واتساب",
        description:
          draft.error ?? "رقم الهاتف المسجّل لهذا الطلب غير صالح.",
      });
      return;
    }
    window.open(draft.url, "_blank", "noopener,noreferrer");
  }

  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalCount, (page - 1) * pageSize + orders.length);
  const visiblePages = buildVisiblePages(page, totalPages);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ================= Page Header (Matches Overview Style, No Duplicate CTA) ================= */}
      <header className="flex flex-col items-start gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-[24px] leading-tight font-black text-[#241747] sm:text-[30px]">
            الطلبات وإدارة الإنتاج ({toArabicDigits(totalCount)})
          </h1>
          <svg
            aria-hidden="true"
            viewBox="0 0 22 24"
            className="h-5 w-5 shrink-0"
          >
            <line x1="4" y1="6" x2="16" y2="10" stroke="#F65C96" strokeWidth="3" strokeLinecap="round" />
            <line x1="2" y1="14" x2="15" y2="15" stroke="#FFC928" strokeWidth="3" strokeLinecap="round" />
            <line x1="5" y1="21" x2="16" y2="19" stroke="#F65C96" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>

        <svg
          aria-hidden="true"
          viewBox="0 0 140 12"
          className="h-2.5 w-32 sm:w-36"
        >
          <path
            d="M 4,8 C 40,3.5 98,3 136,7.5"
            fill="none"
            stroke="#FFC928"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </svg>

        <p className="text-xs font-medium text-[#625B75] sm:text-sm">
          البحث والتصفية حسب الحالة أو المحافظة، وتغيير الحالة والتواصل المباشر عبر واتساب أو الهاتف.
        </p>
      </header>

      {/* ================= Search & Filters Card ================= */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)] sm:p-5">
        <form
          onSubmit={handleApplySearch}
          className="grid grid-cols-1 gap-3 md:grid-cols-12"
        >
          <div className="relative flex items-center md:col-span-6">
            <Search
              className="pointer-events-none absolute right-3.5 h-4 w-4 text-[#7D7096]"
              aria-hidden="true"
            />
            <input
              type="search"
              name="q"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث برقم الطلب (RQM-...)، اسم ولي الأمر، أو رقم الهاتف..."
              className="h-11 w-full rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] pr-10 pl-3 text-sm text-[#241747] placeholder:text-[#8E82A6] focus:border-[#6324C5] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-4">
            <select
              name="gov"
              aria-label="تصفية حسب المحافظة"
              value={govInput}
              onChange={(e) => setGovInput(e.target.value)}
              className="h-11 w-full cursor-pointer rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] px-3 text-sm font-semibold text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
            >
              <option value="all">جميع المحافظات ({toArabicDigits(governorates.length)} محافظة)</option>
              {governorates.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.name_ar}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              className="h-11 w-full cursor-pointer rounded-xl bg-[#6324C5] px-4 text-sm font-extrabold text-white shadow-xs transition-colors hover:bg-[#541CA9]"
            >
              تطبيق البحث
            </button>
          </div>
        </form>

        {/* Lifecycle Stage Filter Chips (Each Stage Shown Once, Including "جديد") */}
        <div
          role="navigation"
          aria-label="تصفية حسب حالة الطلب"
          className="flex flex-wrap items-center gap-1.5 border-t border-[#F1EAF9] pt-3"
        >
          {FILTER_STAGE_CHIPS.map((chip) => {
            const isSelected = activeStage === chip.value;
            const href = buildOrdersHref({
              q: activeQuery,
              gov: activeGov,
              stage: chip.value,
              page: 1,
            });
            return (
              <Link
                key={chip.value}
                href={href}
                aria-current={isSelected ? "page" : undefined}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-all",
                  isSelected
                    ? "bg-[#6324C5] text-white shadow-[0_6px_14px_-4px_rgba(99,36,197,0.45)]"
                    : "bg-[#F6F1FC] text-[#5B4D75] hover:bg-[#EAE0FA] hover:text-[#43158C]",
                )}
              >
                {chip.label}
              </Link>
            );
          })}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="ms-auto inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#E6DAF5] bg-white px-3 py-1.5 text-xs font-bold text-[#D92D4B] hover:bg-[#FFF0F3]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>مسح الفلاتر</span>
            </button>
          )}
        </div>
      </section>

      {/* Inline Retry Banner on Status Save Error */}
      {failedRetry && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D92D4B]/35 bg-[#FFF5F7] px-4 py-3 text-xs font-bold text-[#B4233C]"
        >
          <span>
            {failedRetry.message} ({failedRetry.orderRef})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const targetOrd = orders.find(
                  (o) => o.id === failedRetry.orderId,
                );
                if (targetOrd) {
                  void handleInlineStageChange(
                    targetOrd,
                    failedRetry.targetStage,
                  );
                }
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#D92D4B] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#B4233C]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>إعادة المحاولة</span>
            </button>
            <button
              type="button"
              onClick={() => setFailedRetry(null)}
              aria-label="إغلاق التنبيه"
              className="rounded-lg p-1 text-[#B4233C] hover:bg-[#FDE2E7]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* ================= Orders Results Surface ================= */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)] sm:p-5">
        {orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#DFD2F2] bg-[#FAF7FF] px-4 py-12 text-center">
            <p className="text-sm font-extrabold text-[#241747]">
              لا توجد طلبات مطابقة لمعايير البحث أو التصفية الحالية.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#6324C5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#541CA9]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مسح الفلاتر</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* ================= DESKTOP TABLE (>= md) ================= */}
            <div className="hidden w-full overflow-x-auto md:block">
              <table className="w-full border-collapse text-right text-sm">
                <thead>
                  <tr className="border-b border-[#EFE8F8] text-xs font-extrabold text-[#625B75]">
                    <th className="px-3 py-3">رقم الطلب</th>
                    <th className="px-3 py-3">التاريخ</th>
                    <th className="px-3 py-3">ولي الأمر</th>
                    <th className="px-3 py-3">الهاتف والتواصل</th>
                    <th className="px-3 py-3">الكتب المطلوبة</th>
                    <th className="px-3 py-3">المحافظة</th>
                    <th className="px-3 py-3">الإجمالي والخصم</th>
                    <th className="px-3 py-3">الحالة</th>
                    <th className="px-3 py-3 text-center">التفاصيل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3ECFC]">
                  {orders.map((ord) => {
                    const stage = (ord.lifecycle_stage ||
                      ord.status ||
                      "new") as OrderLifecycleStage;
                    const c12 = ord.total_count_12 ?? ord.count_12 ?? 0;
                    const c24 = ord.total_count_24 ?? ord.count_24 ?? 0;
                    const totalEgp = computeOrderTotalEgp(ord);
                    const detailHref = `/admin/orders/${ord.id}?returnTo=${encodeURIComponent(currentListUrl)}`;

                    return (
                      <tr
                        key={ord.id}
                        className="transition-colors hover:bg-[#FAF7FF]"
                      >
                        <td className="px-3 py-3.5">
                          <Link
                            href={detailHref}
                            dir="ltr"
                            className="inline-block font-mono text-xs font-extrabold text-[#43158C] hover:underline"
                          >
                            {ord.reference}
                          </Link>
                        </td>

                        <td className="px-3 py-3.5 text-xs font-medium text-[#625B75]">
                          {new Date(ord.created_at).toLocaleString("ar-EG", {
                            timeZone: "Africa/Cairo",
                            year: "numeric",
                            month: "2-digit",
                            day: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>

                        <td className="px-3 py-3.5 font-extrabold text-[#241747]">
                          {ord.customer_name}
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="flex flex-col gap-1.5">
                            <span
                              dir="ltr"
                              className="w-fit text-xs font-bold text-[#241747]"
                            >
                              {ord.phone}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleWhatsAppClick(ord)}
                                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg bg-[#E7F8F0] px-2.5 text-xs font-extrabold text-[#16875D] transition-colors hover:bg-[#16875D] hover:text-white"
                              >
                                <MessageCircle
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>واتساب</span>
                              </button>
                              <a
                                href={`tel:${ord.phone}`}
                                className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#F3EAFF] px-2.5 text-xs font-extrabold text-[#6324C5] transition-colors hover:bg-[#6324C5] hover:text-white"
                              >
                                <Phone
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>اتصال</span>
                              </a>
                            </div>
                          </div>
                        </td>

                        <td className="max-w-[170px] px-3 py-3.5 text-xs leading-relaxed font-bold text-[#241747]">
                          <div className="flex flex-wrap gap-1">
                            {c12 > 0 && (
                              <span className="rounded-md bg-[#FAF7FF] px-1.5 py-0.5">
                                {toArabicDigits(c12)} × ١٢ صفحة
                              </span>
                            )}
                            {c24 > 0 && (
                              <span className="rounded-md bg-[#FAF7FF] px-1.5 py-0.5">
                                {toArabicDigits(c24)} × ٢٤ صفحة
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5 text-xs font-semibold text-[#4F4368]">
                          {govNameMap.get(ord.governorate) ?? ord.governorate}
                        </td>

                        <td className="px-3 py-3.5">
                          <div className="flex flex-col">
                            <span className="font-black text-[#241747]">
                              {toArabicDigits(totalEgp)} ج.م
                            </span>
                            {ord.discount_percent > 0 && (
                              <span className="text-[11px] font-bold text-[#16875D]">
                                خصم {toArabicDigits(ord.discount_percent)}٪
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-3 py-3.5">
                          <OrderStatusDropdown
                            orderId={ord.id}
                            orderReference={ord.reference}
                            currentStage={stage}
                            isSaving={Boolean(savingOrderIds[ord.id])}
                            onSelectStage={(next) =>
                              void handleInlineStageChange(ord, next)
                            }
                          />
                        </td>

                        <td className="px-3 py-3.5 text-center">
                          <Link
                            href={detailHref}
                            className="inline-flex h-8 items-center gap-1 rounded-xl bg-[#F3EAFF] px-3 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#6324C5] hover:text-white"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>تفاصيل</span>
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* ================= MOBILE ORDER CARDS (< md) ================= */}
            <div className="flex flex-col gap-3 md:hidden">
              {orders.map((ord) => {
                const stage = (ord.lifecycle_stage ||
                  ord.status ||
                  "new") as OrderLifecycleStage;
                const c12 = ord.total_count_12 ?? ord.count_12 ?? 0;
                const c24 = ord.total_count_24 ?? ord.count_24 ?? 0;
                const totalEgp = computeOrderTotalEgp(ord);
                const detailHref = `/admin/orders/${ord.id}?returnTo=${encodeURIComponent(currentListUrl)}`;

                return (
                  <article
                    key={ord.id}
                    className="flex flex-col gap-3 rounded-2xl border border-[#EAE0F6] bg-[#FCFAFF] p-3.5 shadow-2xs"
                  >
                    {/* Top: Order Reference + Date */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1EAF9] pb-2">
                      <Link
                        href={detailHref}
                        dir="ltr"
                        className="font-mono text-xs font-extrabold text-[#43158C] hover:underline"
                      >
                        {ord.reference}
                      </Link>
                      <span className="text-[11px] font-medium text-[#625B75]">
                        {new Date(ord.created_at).toLocaleString("ar-EG", {
                          timeZone: "Africa/Cairo",
                          year: "numeric",
                          month: "2-digit",
                          day: "2-digit",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>

                    {/* Middle: Customer Name + Governorate + Books Summary (wraps cleanly) */}
                    <div className="flex flex-col gap-1">
                      <p className="text-sm font-black text-[#241747]">
                        {ord.customer_name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-[#5B4D75]">
                        <span>
                          {govNameMap.get(ord.governorate) ?? ord.governorate}
                        </span>
                        <span aria-hidden="true">•</span>
                        <span className="break-words">
                          {[
                            c12 > 0
                              ? `${toArabicDigits(c12)} × ١٢ صفحة`
                              : null,
                            c24 > 0
                              ? `${toArabicDigits(c24)} × ٢٤ صفحة`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" ، ")}
                        </span>
                      </div>
                    </div>

                    {/* Total + Inline Status Dropdown */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-col">
                        <span className="text-base font-black text-[#241747]">
                          {toArabicDigits(totalEgp)} ج.م
                        </span>
                        {ord.discount_percent > 0 && (
                          <span className="text-[11px] font-bold text-[#16875D]">
                            خصم {toArabicDigits(ord.discount_percent)}٪
                          </span>
                        )}
                      </div>

                      <OrderStatusDropdown
                        orderId={ord.id}
                        orderReference={ord.reference}
                        currentStage={stage}
                        isSaving={Boolean(savingOrderIds[ord.id])}
                        onSelectStage={(next) =>
                          void handleInlineStageChange(ord, next)
                        }
                      />
                    </div>

                    {/* Bottom Action Row (Crisp at 360px: WhatsApp, Call, Details) */}
                    <div className="grid grid-cols-3 gap-2 border-t border-[#F1EAF9] pt-2.5">
                      <button
                        type="button"
                        onClick={() => handleWhatsAppClick(ord)}
                        className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#16875D] px-2 text-xs font-extrabold text-white transition-colors hover:bg-[#12704D]"
                      >
                        <MessageCircle
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>واتساب</span>
                      </button>

                      <a
                        href={`tel:${ord.phone}`}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-[#F3EAFF] px-2 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#E4D1FC]"
                      >
                        <Phone
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>اتصال</span>
                      </a>

                      <Link
                        href={detailHref}
                        className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-[#DFC9FA] bg-white px-2 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#FAF7FF]"
                      >
                        <Eye
                          className="h-3.5 w-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>تفاصيل</span>
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* ================= Pagination & Range Counter Footer ================= */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-[#EFE8F8] pt-4 sm:flex-row">
              <p className="text-xs font-bold text-[#625B75]">
                عرض {toArabicDigits(startItem)}–{toArabicDigits(endItem)} من{" "}
                {toArabicDigits(totalCount)} طلبًا
              </p>

              {totalPages > 1 && (
                <nav
                  aria-label="ترقيم صفحات الطلبات"
                  className="flex flex-wrap items-center justify-center gap-1.5"
                >
                  {page <= 1 ? (
                    <span
                      aria-disabled="true"
                      className="inline-flex min-h-[38px] cursor-not-allowed items-center gap-1 rounded-xl border border-[#EFE8F8] bg-[#FAF7FF] px-3 text-xs font-extrabold text-[#A396B8]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      <span>السابق</span>
                    </span>
                  ) : (
                    <Link
                      href={buildOrdersHref({
                        q: activeQuery,
                        gov: activeGov,
                        stage: activeStage,
                        page: page - 1,
                      })}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6DAF5] bg-white px-3 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#F3EAFF]"
                    >
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      <span>السابق</span>
                    </Link>
                  )}

                  <div className="flex items-center gap-1">
                    {visiblePages.map((p) => {
                      const isCurrent = p === page;
                      return (
                        <Link
                          key={p}
                          href={buildOrdersHref({
                            q: activeQuery,
                            gov: activeGov,
                            stage: activeStage,
                            page: p,
                          })}
                          aria-current={isCurrent ? "page" : undefined}
                          className={cn(
                            "flex h-[38px] min-w-[38px] items-center justify-center rounded-xl px-2 text-xs font-extrabold transition-all",
                            isCurrent
                              ? "bg-[#6324C5] text-white shadow-[0_6px_16px_-4px_rgba(99,36,197,0.45)]"
                              : "border border-[#E6DAF5] bg-white text-[#43158C] hover:bg-[#F3EAFF]",
                          )}
                        >
                          {toArabicDigits(p)}
                        </Link>
                      );
                    })}
                  </div>

                  {page >= totalPages ? (
                    <span
                      aria-disabled="true"
                      className="inline-flex min-h-[38px] cursor-not-allowed items-center gap-1 rounded-xl border border-[#EFE8F8] bg-[#FAF7FF] px-3 text-xs font-extrabold text-[#A396B8]"
                    >
                      <span>التالي</span>
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </span>
                  ) : (
                    <Link
                      href={buildOrdersHref({
                        q: activeQuery,
                        gov: activeGov,
                        stage: activeStage,
                        page: page + 1,
                      })}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E6DAF5] bg-white px-3 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#F3EAFF]"
                    >
                      <span>التالي</span>
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  )}
                </nav>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
