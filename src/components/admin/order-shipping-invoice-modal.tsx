"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Printer, X } from "lucide-react";
import type { OrderRow } from "@/lib/supabase/types";
import {
  type InvoiceValidationResult,
  type OrderFinancialSummary,
} from "@/features/admin/order-financials";
import {
  formatPiastresAsArabicEgp,
  toArabicDigits,
} from "@/features/admin/whatsapp-draft";
import { cn } from "@/lib/utils";

interface OrderShippingInvoiceModalProps {
  open: boolean;
  order: OrderRow;
  governorateName: string | null;
  financials: OrderFinancialSummary;
  validation: InvoiceValidationResult;
  onClose: () => void;
}

/**
 * Dedicated A4 Printable Courier Invoice Preview.
 * STRICTLY contains only fulfillment, recipient delivery, and COD collection data.
 * Never includes child photos, personal interests, internal admin notes, or status logs.
 */
export function OrderShippingInvoiceModal({
  open,
  order,
  governorateName,
  financials,
  validation,
  onClose,
}: OrderShippingInvoiceModalProps) {
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const scrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      window.scrollTo({ top: scrollY, behavior: "instant" });
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const isMissing = (field: Parameters<typeof validation.missingFieldSet.has>[0]) =>
    validation.missingFieldSet.has(field);

  const formattedDate = new Date(order.created_at).toLocaleDateString("ar-EG", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return createPortal(
    <>
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          body > *:not(#raqeem-invoice-print-root) { display: none !important; }
          #raqeem-invoice-print-root {
            position: static !important;
            inset: auto !important;
            background: #ffffff !important;
            padding: 0 !important;
            display: block !important;
            overflow: visible !important;
          }
          #raqeem-invoice-dialog-chrome {
            max-height: none !important;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
            overflow: visible !important;
          }
          .raqeem-no-print { display: none !important; }
          #raqeem-invoice-sheet {
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          #raqeem-invoice-sheet thead { display: table-header-group; }
          #raqeem-invoice-sheet tr { break-inside: avoid; }
        }
      `}</style>

      <div
        id="raqeem-invoice-print-root"
        className="fixed inset-0 z-[160] flex items-center justify-center bg-[#241747]/55 p-3 backdrop-blur-[2px] sm:p-6"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          id="raqeem-invoice-dialog-chrome"
          role="dialog"
          aria-modal="true"
          aria-label="معاينة فاتورة الطلب للطباعة"
          dir="rtl"
          className="flex max-h-[92dvh] w-full max-w-[820px] flex-col overflow-hidden rounded-3xl border border-[#E6DAF5] bg-[#F6F2FC] shadow-[0_28px_70px_-14px_rgba(36,23,71,0.4)]"
        >
          {/* Non-Printable Toolbar */}
          <div className="raqeem-no-print flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#E6DAF5] bg-white px-5 py-3.5">
            <div>
              <h2 className="text-base font-black text-[#241747]">
                معاينة فاتورة التسليم (A4)
              </h2>
              <p className="text-xs text-[#625B75]">
                نسخة مخصصة لشركة الشحن — يمكنك الطباعة أو اختيار «حفظ كملف PDF»
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl bg-[#6324C5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#541CA9]"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>طباعة / حفظ PDF</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق معاينة الفاتورة"
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E6DAF5] bg-white text-[#43158C] hover:bg-[#F3EAFF]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Scrollable A4 White Sheet */}
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            {/* Top Missing Fields Summary Banner */}
            {validation.hasMissingFields && (
              <div
                role="alert"
                className="mb-4 rounded-2xl border-2 border-[#D92D4B] bg-[#FFF5F7] p-4 text-[#8F1D32]"
              >
                <div className="flex items-center gap-2 text-sm font-black">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    {validation.isShippingIncomplete
                      ? "بيانات الشحن غير مكتملة — يرجى استكمال النواقص قبل التسليم:"
                      : "تنبيه مراجعة قبل الطباعة:"}
                  </span>
                </div>
                <ul className="mt-2 list-disc space-y-1 pr-5 text-xs font-bold">
                  {validation.issues.map((issue) => (
                    <li key={issue.field}>{issue.message}</li>
                  ))}
                </ul>
              </div>
            )}

            <div
              id="raqeem-invoice-sheet"
              className="mx-auto w-full rounded-2xl border border-[#E5DFF0] bg-white p-6 text-[#1E1533] shadow-sm sm:p-8"
            >
              {/* Invoice Header: Logo + "فاتورة الطلب" + Reference & Date */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#43158C]/20 pb-5">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/images/logo-raqeem.png"
                    alt="رقيم"
                    className="h-11 w-auto object-contain"
                  />
                  <div>
                    <h1 className="text-xl font-black text-[#43158C]">
                      فاتورة الطلب
                    </h1>
                    <p className="text-xs font-semibold text-[#5E5475]">
                      نسخة تسليم لشركة الشحن
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#5E5475]">رقم الطلب:</span>
                    <span
                      dir="ltr"
                      className="font-mono text-sm font-black text-[#241747]"
                    >
                      {order.reference}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#5E5475]">التاريخ:</span>
                    <span className="font-bold text-[#241747]">
                      {formattedDate}
                    </span>
                  </div>
                  {validation.isShippingIncomplete && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded border-2 border-[#D92D4B] px-2 py-0.5 text-[11px] font-black text-[#B4233C]">
                      <AlertTriangle className="h-3 w-3" />
                      <span>بيانات الشحن غير مكتملة</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Recipient & Delivery Data */}
              <div className="mt-5 rounded-xl border border-[#E6E0F0] bg-[#FCFAFF] p-4">
                <h3 className="mb-3 text-sm font-black text-[#43158C]">
                  بيانات المستلم والتوصيل
                </h3>
                <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                  <div
                    className={cn(
                      "rounded-lg p-2",
                      isMissing("customer_name") &&
                        "border-2 border-[#D92D4B] bg-[#FFF5F7]",
                    )}
                  >
                    <span className="font-bold text-[#5E5475]">اسم المستلم:</span>
                    <p className="mt-0.5 text-sm font-black text-[#1E1533]">
                      {isMissing("customer_name") ? (
                        <span className="inline-flex items-center gap-1 text-[#B4233C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>اسم المستلم ناقص</span>
                        </span>
                      ) : (
                        order.customer_name
                      )}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "rounded-lg p-2",
                      isMissing("phone") &&
                        "border-2 border-[#D92D4B] bg-[#FFF5F7]",
                    )}
                  >
                    <span className="font-bold text-[#5E5475]">رقم الهاتف:</span>
                    <p
                      dir="ltr"
                      className="mt-0.5 text-right font-mono text-sm font-black text-[#1E1533]"
                    >
                      {isMissing("phone") ? (
                        <span
                          dir="rtl"
                          className="inline-flex items-center gap-1 font-sans text-[#B4233C]"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>رقم المستلم ناقص</span>
                        </span>
                      ) : (
                        order.phone
                      )}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "rounded-lg p-2",
                      isMissing("governorate") &&
                        "border-2 border-[#D92D4B] bg-[#FFF5F7]",
                    )}
                  >
                    <span className="font-bold text-[#5E5475]">المحافظة:</span>
                    <p className="mt-0.5 text-sm font-extrabold text-[#1E1533]">
                      {isMissing("governorate") ? (
                        <span className="inline-flex items-center gap-1 text-[#B4233C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>المحافظة غير محددة</span>
                        </span>
                      ) : (
                        governorateName
                      )}
                    </p>
                  </div>

                  <div
                    className={cn(
                      "rounded-lg p-2 sm:col-span-2",
                      isMissing("address") &&
                        "border-2 border-[#D92D4B] bg-[#FFF5F7]",
                    )}
                  >
                    <span className="font-bold text-[#5E5475]">
                      العنوان التفصيلي:
                    </span>
                    <p className="mt-0.5 text-sm font-bold leading-relaxed text-[#1E1533]">
                      {isMissing("address") ? (
                        <span className="inline-flex items-center gap-1 text-[#B4233C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>العنوان التفصيلي ناقص</span>
                        </span>
                      ) : (
                        order.address
                      )}
                    </p>
                  </div>

                  {order.notes && order.notes.trim() && (
                    <div className="rounded-lg border border-[#E6E0F0] bg-white p-2 sm:col-span-2">
                      <span className="font-bold text-[#5E5475]">
                        تعليمات التوصيل للمندوب:
                      </span>
                      <p className="mt-0.5 text-xs font-bold text-[#1E1533]">
                        {order.notes}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Items Table (Repeats thead Across Pages on Print) */}
              <div className="mt-5 overflow-x-auto">
                <table className="w-full border-collapse text-right text-xs">
                  <thead>
                    <tr className="border-y-2 border-[#43158C]/25 bg-[#F6F2FC] font-black text-[#43158C]">
                      <th className="px-3 py-2.5">م</th>
                      <th className="px-3 py-2.5">وصف الكتاب</th>
                      <th className="px-3 py-2.5 text-center">الصفحات</th>
                      <th className="px-3 py-2.5 text-center">الكمية</th>
                      <th className="px-3 py-2.5 text-center">سعر النسخة</th>
                      <th className="px-3 py-2.5 text-left">إجمالي السطر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE4F4]">
                    {financials.lines.map((line, idx) => (
                      <tr key={line.id}>
                        <td className="px-3 py-2.5 font-bold">
                          {toArabicDigits(idx + 1)}
                        </td>
                        <td className="px-3 py-2.5 font-extrabold text-[#1E1533]">
                          {line.descriptionAr}
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold">
                          {toArabicDigits(line.pageCount)} صفحة
                        </td>
                        <td className="px-3 py-2.5 text-center font-extrabold">
                          {toArabicDigits(line.quantity)}
                        </td>
                        <td className="px-3 py-2.5 text-center font-bold">
                          {formatPiastresAsArabicEgp(line.unitPricePiastres)} ج.م
                        </td>
                        <td className="px-3 py-2.5 text-left font-black">
                          {formatPiastresAsArabicEgp(line.lineTotalPiastres)} ج.م
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Financial Summary & Prominent COD Collection Box */}
              <div className="mt-6 flex flex-col gap-2 border-t-2 border-[#EAE4F4] pt-4 text-xs sm:mr-auto sm:w-[340px]">
                <div className="flex justify-between">
                  <span className="font-bold text-[#5E5475]">إجمالي الكتب:</span>
                  <span className="font-extrabold">
                    {formatPiastresAsArabicEgp(financials.booksSubtotalPiastres)}{" "}
                    جنيه
                  </span>
                </div>

                {financials.discountPiastres > 0 && (
                  <div className="flex justify-between">
                    <span className="font-bold text-[#5E5475]">
                      الخصم ({toArabicDigits(financials.discountPercent)}٪):
                    </span>
                    <span className="font-extrabold text-[#16875D]">
                      − {formatPiastresAsArabicEgp(financials.discountPiastres)}{" "}
                      جنيه
                    </span>
                  </div>
                )}

                <div className="flex justify-between rounded-lg bg-[#FFF9E6] px-2.5 py-1.5 font-extrabold">
                  <span>الإجمالي بعد الخصم:</span>
                  <span>
                    {formatPiastresAsArabicEgp(financials.booksNetPiastres)}{" "}
                    جنيه
                  </span>
                </div>

                <div
                  className={cn(
                    "flex justify-between rounded-lg px-2.5 py-1",
                    isMissing("shipping") &&
                      "border-2 border-[#D92D4B] bg-[#FFF5F7] text-[#B4233C]",
                  )}
                >
                  <span className="font-bold">مصاريف الشحن:</span>
                  <span className="font-extrabold">
                    {financials.shippingState === "free"
                      ? "الشحن مجاني"
                      : financials.shippingState === "defined"
                        ? `${formatPiastresAsArabicEgp(financials.shippingPiastres!)} جنيه`
                        : "مصاريف الشحن غير محددة"}
                  </span>
                </div>

                {financials.shippingState !== "unknown" ||
                financials.usedFinalQuoteOverride ? (
                  <div className="flex justify-between border-t border-[#EAE4F4] pt-2 text-sm font-black">
                    <span>الإجمالي شامل الشحن:</span>
                    <span>
                      {formatPiastresAsArabicEgp(financials.finalTotalPiastres)}{" "}
                      جنيه
                    </span>
                  </div>
                ) : null}

                <div className="flex justify-between">
                  <span className="font-bold text-[#5E5475]">
                    الديبوزت المختار:
                  </span>
                  <span className="font-extrabold">
                    {financials.depositSelectedPiastres !== null
                      ? `${formatPiastresAsArabicEgp(financials.depositSelectedPiastres)} جنيه`
                      : "غير مسجّل"}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="font-bold text-[#5E5475]">
                    المبلغ المستلم بالفعل:
                  </span>
                  <span className="font-extrabold text-[#16875D]">
                    {formatPiastresAsArabicEgp(financials.paidConfirmedPiastres)}{" "}
                    جنيه
                  </span>
                </div>

                {/* Prominent Courier COD Box */}
                <div
                  className={cn(
                    "mt-2 rounded-2xl border-2 p-3.5 text-center",
                    financials.shippingState === "unknown" &&
                      !financials.usedFinalQuoteOverride
                      ? "border-[#D92D4B] bg-[#FFF5F7]"
                      : "border-[#43158C] bg-[#F6F0FF]",
                  )}
                >
                  {financials.shippingState === "unknown" &&
                  !financials.usedFinalQuoteOverride ? (
                    <>
                      <p className="text-xs font-extrabold text-[#5E5475]">
                        الرصيد قبل الشحن
                      </p>
                      <p className="mt-0.5 text-2xl font-black text-[#241747]">
                        {formatPiastresAsArabicEgp(
                          financials.balanceBeforeShippingPiastres,
                        )}{" "}
                        جنيه
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1 text-xs font-black text-[#B4233C]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>مبلغ التحصيل النهائي قيد التأكيد</span>
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-extrabold text-[#43158C]">
                        المطلوب تحصيله عند التسليم
                      </p>
                      <p className="mt-0.5 text-3xl font-black text-[#241747]">
                        {formatPiastresAsArabicEgp(
                          financials.amountToCollectPiastres,
                        )}{" "}
                        جنيه
                      </p>
                      {validation.needsPaymentReview && (
                        <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-black text-[#B4233C]">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>مبلغ التحصيل يحتاج مراجعة</span>
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
