"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  MessageCircle,
  Phone,
  Users,
} from "lucide-react";
import type { OrderLifecycleStage, OrderRow } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

interface RecentOrdersPaginatedProps {
  initialOrders: OrderRow[];
  totalCount: number;
  pageSize?: number;
  govNames: Record<string, string>;
  fetchPage?: (
    page: number,
    pageSize: number,
  ) => Promise<{
    orders: OrderRow[];
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  }>;
}

const STAGE_BADGE_STYLES: Record<OrderLifecycleStage, string> = {
  new: "bg-[#FFF7DC] text-[#B76B00] border-[#FFE49A]",
  contacted: "bg-[#F3EAFF] text-[#6324C5] border-[#DFC9FA]",
  confirmed: "bg-[#E7F8F0] text-[#16875D] border-[#BCEAD5]",
  designing: "bg-[#EEF4FF] text-[#2563EB] border-[#C7DCFF]",
  printing: "bg-[#FFF0F6] text-[#C42B6E] border-[#FBCFE3]",
  shipped: "bg-[#EDF6FF] text-[#1D4ED8] border-[#C6E0FF]",
  delivered: "bg-[#E7F8F0] text-[#16875D] border-[#BCEAD5]",
  on_hold: "bg-[#F4F1FA] text-[#625B75] border-[#E0D8EE]",
  cancelled: "bg-[#FFF0F3] text-[#D92D4B] border-[#FAC7D2]",
};

const SHORT_STAGE_LABELS: Record<OrderLifecycleStage, string> = {
  new: "جديد",
  contacted: "تم التواصل",
  confirmed: "تم التأكيد",
  designing: "رسم وتحويل",
  printing: "طباعة وتجليد",
  shipped: "تم الشحن",
  delivered: "تم التسليم",
  on_hold: "معلق",
  cancelled: "ملغي",
};

function formatWhatsAppUrl(phone: string, reference?: string): string {
  const digits = phone.replace(/\D/g, "");
  const intlPhone = digits.startsWith("0")
    ? `20${digits.slice(1)}`
    : digits.startsWith("20")
      ? digits
      : `20${digits}`;
  const text = reference
    ? `أهلاً بحضرتك من فريق رقيم 🎨 بخصوص طلب كتاب التلوين المخصص رقم ${reference}`
    : "أهلاً بحضرتك من فريق رقيم 🎨";
  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(text)}`;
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

export function RecentOrdersPaginated({
  initialOrders,
  totalCount: initialTotalCount,
  pageSize = 5,
  govNames,
  fetchPage,
}: RecentOrdersPaginatedProps) {
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const showPagination = totalCount > pageSize;

  async function goToPage(targetPage: number) {
    if (targetPage < 1 || targetPage > totalPages || targetPage === page || isLoading) {
      return;
    }

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const data = fetchPage
        ? await fetchPage(targetPage, pageSize)
        : await fetch(
            `/api/admin/orders/recent?page=${targetPage}&limit=${pageSize}`,
            {
              method: "GET",
              credentials: "same-origin",
              cache: "no-store",
            },
          ).then(async (res) => {
            if (!res.ok) throw new Error("Failed to load orders page");
            return (await res.json()) as {
              orders: OrderRow[];
              page: number;
              pageSize: number;
              totalCount: number;
              totalPages: number;
            };
          });

      setOrders(data.orders);
      setPage(data.page);
      setTotalCount(data.totalCount);
    } catch {
      setErrorMsg("تعذّر تحميل هذه الصفحة الآن. حاول مرة أخرى.");
    } finally {
      setIsLoading(false);
    }
  }

  const visiblePages = buildVisiblePages(page, totalPages);

  return (
    <section
      aria-label="أحدث طلبات أولياء الأمور"
      className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)] sm:p-5 lg:col-span-8"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EAFF] text-[#6324C5]">
            <Users className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-black text-[#241747] sm:text-lg">
              أحدث طلبات أولياء الأمور
            </h2>
            <p className="text-xs text-[#625B75]">
              قائمة مباشرة للتواصل عبر واتساب أو الهاتف ومتابعة تفاصيل كل طلب
            </p>
          </div>
        </div>

        <Link
          href="/admin/orders"
          className="text-xs font-extrabold text-[#6324C5] hover:underline"
        >
          عرض الكل ←
        </Link>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-[#D92D4B]/30 bg-[#FFF5F7] px-3.5 py-2.5 text-xs font-bold text-[#B4233C]"
        >
          {errorMsg}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DFD2F2] bg-[#FAF7FF] py-12 text-center text-sm font-semibold text-[#625B75]">
          لا توجد طلبات مسجلة حتى الآن. ستظهر الطلبات الجديدة هنا فور إرسالها.
        </div>
      ) : (
        <div className="relative">
          {isLoading && (
            <div
              aria-live="polite"
              className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-white/75 backdrop-blur-[1px]"
            >
              <div className="flex items-center gap-2 rounded-full border border-[#E5D5F7] bg-white px-4 py-2 text-xs font-extrabold text-[#6324C5] shadow-sm">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>جارٍ تحميل الطلبات…</span>
              </div>
            </div>
          )}

          {/* ================= DESKTOP / TABLET TABLE (>= md) ================= */}
          <div className="hidden w-full overflow-x-auto md:block">
            <table className="w-full border-collapse text-right text-sm">
              <thead>
                <tr className="border-b border-[#EFE8F8] text-xs font-extrabold text-[#625B75]">
                  <th className="px-3 py-2.5">رقم الطلب</th>
                  <th className="px-3 py-2.5">ولي الأمر</th>
                  <th className="px-3 py-2.5">الكتب</th>
                  <th className="px-3 py-2.5">المحافظة</th>
                  <th className="px-3 py-2.5">الحالة</th>
                  <th className="px-3 py-2.5">الإجمالي</th>
                  <th className="px-3 py-2.5 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3ECFC]">
                {orders.map((ord) => {
                  const stage = (ord.lifecycle_stage ||
                    ord.status ||
                    "new") as OrderLifecycleStage;
                  const c12 = ord.total_count_12 || ord.count_12 || 0;
                  const c24 = ord.total_count_24 || ord.count_24 || 0;
                  const totalEgp = computeOrderTotalEgp(ord);
                  const waPhone = ord.whatsapp_phone || ord.phone;

                  return (
                    <tr
                      key={ord.id}
                      className="transition-colors hover:bg-[#FAF7FF]"
                    >
                      <td className="px-3 py-3">
                        <div className="flex flex-col">
                          <span
                            dir="ltr"
                            className="w-fit font-mono text-xs font-extrabold text-[#43158C]"
                          >
                            {ord.reference}
                          </span>
                          <span className="text-[11px] text-[#7D7096]">
                            {new Date(ord.created_at).toLocaleDateString(
                              "ar-EG",
                              { timeZone: "Africa/Cairo" },
                            )}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-col">
                          <span className="font-bold text-[#241747]">
                            {ord.customer_name}
                          </span>
                          <div className="mt-0.5 flex items-center gap-1.5">
                            <span
                              dir="ltr"
                              className="text-xs text-[#625B75]"
                            >
                              {ord.phone}
                            </span>
                            <a
                              href={formatWhatsAppUrl(waPhone, ord.reference)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="محادثة واتساب مباشرة"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#E7F8F0] text-[#16875D] hover:bg-[#16875D] hover:text-white"
                            >
                              <MessageCircle
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </a>
                            <a
                              href={`tel:${ord.phone}`}
                              title="اتصال هاتفي"
                              className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#F3EAFF] text-[#6324C5] hover:bg-[#6324C5] hover:text-white"
                            >
                              <Phone
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </a>
                          </div>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-xs font-bold text-[#241747]">
                        {c12 > 0 && <span>{c12}×12ص </span>}
                        {c24 > 0 && <span>{c24}×24ص</span>}
                      </td>

                      <td className="px-3 py-3 text-xs font-semibold text-[#4F4368]">
                        {govNames[ord.governorate] ?? ord.governorate}
                      </td>

                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-extrabold",
                            STAGE_BADGE_STYLES[stage] ??
                              "bg-[#F3EAFF] text-[#6324C5] border-[#DFC9FA]",
                          )}
                        >
                          {SHORT_STAGE_LABELS[stage] ?? stage}
                        </span>
                      </td>

                      <td className="px-3 py-3">
                        <div className="flex flex-col">
                          <span className="font-black text-[#241747]">
                            {totalEgp.toLocaleString("ar-EG")} ج.م
                          </span>
                          <span className="text-[11px] text-[#7D7096]">
                            {ord.shipping_piastres === null
                              ? "قبل الشحن"
                              : "شامل الشحن"}
                          </span>
                        </div>
                      </td>

                      <td className="px-3 py-3 text-center">
                        <Link
                          href={`/admin/orders/${ord.id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3EAFF] text-[#6324C5] transition-colors hover:bg-[#6324C5] hover:text-white"
                          title="عرض تفاصيل الطلب"
                          aria-label={`عرض تفاصيل الطلب ${ord.reference}`}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ================= MOBILE COMPACT CARDS (< md) ================= */}
          <div className="flex flex-col gap-3 md:hidden">
            {orders.map((ord) => {
              const stage = (ord.lifecycle_stage ||
                ord.status ||
                "new") as OrderLifecycleStage;
              const totalEgp = computeOrderTotalEgp(ord);
              const waPhone = ord.whatsapp_phone || ord.phone;

              return (
                <article
                  key={ord.id}
                  className="flex flex-col gap-2.5 rounded-2xl border border-[#EAE0F6] bg-[#FCFAFF] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      dir="ltr"
                      className="font-mono text-xs font-extrabold text-[#43158C]"
                    >
                      {ord.reference}
                    </span>
                    <span
                      className={cn(
                        "inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold",
                        STAGE_BADGE_STYLES[stage] ??
                          "bg-[#F3EAFF] text-[#6324C5] border-[#DFC9FA]",
                      )}
                    >
                      {SHORT_STAGE_LABELS[stage] ?? stage}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-[#241747]">
                        {ord.customer_name}
                      </p>
                      <p className="text-[11px] font-medium text-[#625B75]">
                        {govNames[ord.governorate] ?? ord.governorate}
                      </p>
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="text-sm font-black text-[#241747]">
                        {totalEgp.toLocaleString("ar-EG")} ج.م
                      </p>
                      <p className="text-[10.5px] text-[#7D7096]">
                        {ord.shipping_piastres === null
                          ? "قبل الشحن"
                          : "شامل الشحن"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[#EFE8F8] pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={formatWhatsAppUrl(waPhone, ord.reference)}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="واتساب"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F8F0] text-[#16875D]"
                      >
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      </a>
                      <a
                        href={`tel:${ord.phone}`}
                        title="اتصال"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F3EAFF] text-[#6324C5]"
                      >
                        <Phone className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </div>

                    <Link
                      href={`/admin/orders/${ord.id}`}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#6324C5] px-3.5 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#541CA9]"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>فتح التفاصيل</span>
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= SERVER-BACKED PAGINATION BAR (Hidden when <= 5 orders) ================= */}
      {showPagination && (
        <nav
          aria-label="تنقل صفحات الطلبات"
          className="mt-1 flex flex-wrap items-center justify-center gap-1.5 border-t border-[#EFE8F8] pt-4 sm:gap-2"
        >
          <button
            type="button"
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1 || isLoading}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-[#E6DAF5] bg-white px-3 py-1.5 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#F3EAFF] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
            <span>السابق</span>
          </button>

          <div className="flex items-center gap-1">
            {visiblePages.map((p) => {
              const isCurrent = p === page;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => goToPage(p)}
                  disabled={isLoading}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "flex h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-xl px-2 text-xs font-extrabold transition-all",
                    isCurrent
                      ? "bg-[#6324C5] text-white shadow-[0_6px_16px_-4px_rgba(99,36,197,0.45)]"
                      : "border border-[#E6DAF5] bg-white text-[#43158C] hover:bg-[#F3EAFF]",
                  )}
                >
                  {p}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages || isLoading}
            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-[#E6DAF5] bg-white px-3 py-1.5 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#F3EAFF] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white"
          >
            <span>التالي</span>
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </section>
  );
}
