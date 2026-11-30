"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Download,
  Lock,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  ShieldCheck,
  User,
  ZoomIn,
} from "lucide-react";
import type {
  GovernorateRow,
  OrderItemRow,
  OrderLifecycleStage,
  OrderRow,
  OrderStatusEventRow,
} from "@/lib/supabase/types";
import {
  computeOrderFinancials,
  validateOrderForShippingInvoice,
} from "@/features/admin/order-financials";
import {
  buildOrderWhatsAppDraft,
  formatPiastresAsArabicEgp,
  toArabicDigits,
} from "@/features/admin/whatsapp-draft";
import { confirmOrderDepositAction } from "@/features/admin/actions";
import { OrderStatusUpdateForm } from "@/features/admin/order-status-update-form";
import { useToast } from "@/components/shared/toast-provider";
import { cn } from "@/lib/utils";
import { getStageMeta } from "./order-status-dropdown";
import { OrderPhotoDialog } from "./order-photo-dialog";
import { OrderStatusEventsCard } from "./order-status-events-card";
import { OrderShippingInvoiceModal } from "./order-shipping-invoice-modal";

interface OrderDetailWorkspaceProps {
  order: OrderRow;
  items: OrderItemRow[];
  initialEvents: OrderStatusEventRow[];
  initialEventsTotal: number;
  governorate: GovernorateRow | null;
  returnTo: string;
}

export function OrderDetailWorkspace({
  order,
  items,
  initialEvents,
  initialEventsTotal,
  governorate,
  returnTo,
}: OrderDetailWorkspaceProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [eventsRefreshNonce, setEventsRefreshNonce] = useState(0);
  const [isUpdatingDeposit, setIsUpdatingDeposit] = useState(false);
  const [activePhoto, setActivePhoto] = useState<{
    bookLabel: string;
    viewUrl: string;
    downloadUrl: string;
  } | null>(null);

  const currentStage = (order.lifecycle_stage ||
    order.status ||
    "new") as OrderLifecycleStage;
  const stageMeta = getStageMeta(currentStage);

  const governorateName = governorate?.name_ar ?? order.governorate ?? null;

  const financials = useMemo(
    () => computeOrderFinancials(order, items),
    [order, items],
  );

  const invoiceValidation = useMemo(
    () => validateOrderForShippingInvoice(order, governorateName, financials),
    [order, governorateName, financials],
  );

  const waDraft = useMemo(() => buildOrderWhatsAppDraft(order), [order]);

  async function handleDepositStatusToggle(nextStatus: "received" | "pending") {
    if (isUpdatingDeposit) return;
    setIsUpdatingDeposit(true);
    try {
      const fd = new FormData();
      fd.set("orderId", order.id);
      fd.set("depositStatus", nextStatus);
      const res = await confirmOrderDepositAction(fd);
      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذّر تحديث حالة الديبوزت.",
        });
        return;
      }
      showToast({
        variant: "success",
        title:
          nextStatus === "received"
            ? "تم تأكيد استلام الديبوزت"
            : "تم إلغاء تأكيد استلام الديبوزت",
      });
      router.refresh();
    } finally {
      setIsUpdatingDeposit(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ================= Top Header Bar ================= */}
      <div className="flex flex-col gap-3">
        <Link
          href={returnTo}
          className="inline-flex w-fit items-center gap-1.5 text-xs font-extrabold text-[#6324C5] hover:underline sm:text-sm"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة للطلبات</span>
        </Link>

        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)] sm:p-5 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-black text-[#241747] sm:text-2xl">
                تفاصيل الطلب{" "}
                <span
                  dir="ltr"
                  className="inline-block font-mono text-[#43158C]"
                >
                  {order.reference}
                </span>
              </h1>
              <span
                className={cn(
                  "inline-flex rounded-full border px-3 py-0.5 text-xs font-extrabold",
                  stageMeta.pillClass,
                )}
              >
                {stageMeta.label}
              </span>
            </div>
            <p className="text-xs font-medium text-[#625B75]">
              تاريخ الإنشاء:{" "}
              {new Date(order.created_at).toLocaleString("ar-EG", {
                timeZone: "Africa/Cairo",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>

          {/* Primary Actions: Print Invoice, WhatsApp, Call */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setInvoiceOpen(true)}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl bg-[#6324C5] px-4 py-2 text-xs font-extrabold text-white shadow-[0_8px_20px_-6px_rgba(99,36,197,0.45)] transition-colors hover:bg-[#541CA9] sm:text-sm"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>طباعة الفاتورة</span>
            </button>

            {waDraft.ok && waDraft.url ? (
              <a
                href={waDraft.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#16875D] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#12704D] sm:text-sm"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>واتساب</span>
              </a>
            ) : null}

            <a
              href={`tel:${order.phone}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] px-3.5 py-2 text-xs font-extrabold text-[#43158C] hover:bg-[#F3EAFF] sm:text-sm"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span dir="ltr">{order.phone}</span>
            </a>
          </div>
        </section>
      </div>

      {/* ================= Main 2-Column Desktop / 1-Column Mobile Layout ================= */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Wider Column (7 cols): Book Items + Delivery Info + Status Log */}
        <div className="flex flex-col gap-5 lg:col-span-7">
          {/* Books Cards */}
          <section className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-5 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1EAF9] pb-3">
              <div className="flex items-center gap-2">
                <BookOpen
                  className="h-5 w-5 text-[#6324C5]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-black text-[#241747] sm:text-lg">
                  تفاصيل الكتب ({toArabicDigits(items.length)})
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#16875D]">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>صور خاصة محمية</span>
              </span>
            </div>

            {items.length === 0 ? (
              <div className="rounded-xl bg-[#FAF7FF] p-4 text-xs font-semibold text-[#625B75]">
                الطلب يحتوي على {toArabicDigits(order.count_12)} كتاب (١٢ صفحة) و
                {toArabicDigits(order.count_24)} كتاب (٢٤ صفحة).
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {items.map((item, idx) => {
                  const unitPiastres =
                    typeof item.unit_price_piastres === "number" &&
                    item.unit_price_piastres > 0
                      ? item.unit_price_piastres
                      : item.page_count === 24
                        ? 35000
                        : 25000;
                  const qty = Math.max(1, item.quantity || 1);
                  const lineTotalPiastres = unitPiastres * qty;
                  const viewUrl = `/api/admin/orders/${order.id}/photo/${item.id}`;
                  const downloadUrl = `${viewUrl}?download=1`;
                  const bookLabel = `الكتاب #${toArabicDigits(idx + 1)} — ${item.child_name}`;

                  return (
                    <article
                      key={item.id}
                      className="grid grid-cols-1 gap-4 rounded-2xl border border-[#EAE0F6] bg-[#FCFAFF] p-4 sm:grid-cols-12"
                    >
                      {/* Thumbnail with Click-to-Enlarge & Direct Download */}
                      <div className="flex flex-col items-center gap-2 sm:col-span-4">
                        {item.photo_path ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setActivePhoto({
                                  bookLabel,
                                  viewUrl,
                                  downloadUrl,
                                })
                              }
                              aria-label={`عرض صورة ${bookLabel}`}
                              className="group relative flex aspect-square w-full max-w-[150px] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border border-[#DFD2F2] bg-white shadow-2xs"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={viewUrl}
                                alt={`صورة ${bookLabel}`}
                                loading="lazy"
                                className="h-full w-full object-cover transition-transform group-hover:scale-105"
                              />
                              <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 bg-[#241747]/70 py-1 text-[11px] font-bold text-white">
                                <ZoomIn className="h-3 w-3" />
                                <span>تكبير</span>
                              </span>
                            </button>

                            <a
                              href={downloadUrl}
                              download
                              className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#6324C5] hover:underline"
                            >
                              <Download className="h-3 w-3" />
                              <span>تنزيل الصورة</span>
                            </a>
                          </>
                        ) : (
                          <div className="flex aspect-square w-full max-w-[150px] flex-col items-center justify-center rounded-2xl border border-dashed border-[#DFD2F2] bg-white p-3 text-center text-xs font-bold text-[#7D7096]">
                            <Lock className="mb-1 h-5 w-5 text-[#9A8BB0]" />
                            <span>لا توجد صورة مرفوعة</span>
                          </div>
                        )}
                      </div>

                      {/* Book Configuration & Clear Price Breakdown */}
                      <div className="flex flex-col justify-between gap-2.5 sm:col-span-8">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-full bg-[#F3EAFF] px-3 py-0.5 text-xs font-extrabold text-[#43158C]">
                            الكتاب #{toArabicDigits(idx + 1)} •{" "}
                            {toArabicDigits(item.page_count)} صفحة
                          </span>
                          <span className="rounded-xl bg-white px-3 py-1 text-xs font-extrabold text-[#241747] ring-1 ring-[#EAE0F6]">
                            {toArabicDigits(qty)} نسخة ×{" "}
                            {formatPiastresAsArabicEgp(unitPiastres)} ={" "}
                            <strong className="text-[#43158C]">
                              {formatPiastresAsArabicEgp(lineTotalPiastres)}{" "}
                              ج.م
                            </strong>
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs sm:text-sm">
                          <div>
                            <span className="text-[11px] font-bold text-[#625B75]">
                              الاسم على الغلاف:
                            </span>
                            <p className="font-black text-[#241747]">
                              {item.child_name}
                            </p>
                          </div>
                          <div>
                            <span className="text-[11px] font-bold text-[#625B75]">
                              العمر:
                            </span>
                            <p className="font-extrabold text-[#241747]">
                              {item.age_label ||
                                `${toArabicDigits(item.child_age)} سنوات`}
                            </p>
                          </div>
                        </div>

                        {item.interests && (
                          <div className="text-xs">
                            <span className="font-bold text-[#625B75]">
                              الاهتمامات:{" "}
                            </span>
                            <span className="font-extrabold text-[#241747]">
                              {item.interests}
                            </span>
                          </div>
                        )}

                        {item.notes && (
                          <div className="rounded-xl border border-[#EFE8F8] bg-white p-2.5 text-xs">
                            <span className="font-bold text-[#625B75]">
                              ملاحظات الكتاب:{" "}
                            </span>
                            <span className="font-semibold text-[#241747]">
                              {item.notes}
                            </span>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Delivery Info Card */}
          <section className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-5 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)]">
            <div className="flex items-center gap-2 border-b border-[#F1EAF9] pb-3">
              <User className="h-5 w-5 text-[#6324C5]" aria-hidden="true" />
              <h2 className="text-base font-black text-[#241747] sm:text-lg">
                بيانات التوصيل
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3.5 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs font-bold text-[#625B75]">
                  اسم المستلم:
                </span>
                <p className="font-black text-[#241747]">
                  {order.customer_name}
                </p>
              </div>
              <div>
                <span className="text-xs font-bold text-[#625B75]">
                  رقم الهاتف:
                </span>
                <p dir="ltr" className="text-right font-mono font-bold text-[#241747]">
                  {order.phone}
                </p>
              </div>
              {order.whatsapp_phone && (
                <div>
                  <span className="text-xs font-bold text-[#625B75]">
                    واتساب إضافي:
                  </span>
                  <p dir="ltr" className="text-right font-mono font-bold text-[#241747]">
                    {order.whatsapp_phone}
                  </p>
                </div>
              )}
              <div>
                <span className="text-xs font-bold text-[#625B75]">
                  المحافظة:
                </span>
                <p className="inline-flex items-center gap-1 font-extrabold text-[#241747]">
                  <MapPin className="h-4 w-4 text-[#6324C5]" />
                  <span>{governorateName ?? "غير محددة"}</span>
                </p>
              </div>
              <div className="sm:col-span-2">
                <span className="text-xs font-bold text-[#625B75]">
                  العنوان التفصيلي:
                </span>
                <p className="mt-1 rounded-xl bg-[#FAF7FF] p-3 text-xs leading-relaxed font-bold text-[#241747] sm:text-sm">
                  {order.address}
                </p>
              </div>
              {order.notes && (
                <div className="sm:col-span-2">
                  <span className="text-xs font-bold text-[#625B75]">
                    ملاحظات التوصيل من العميل:
                  </span>
                  <p className="mt-1 rounded-xl bg-[#FFFBEB] p-3 text-xs font-bold text-[#4F4368]">
                    {order.notes}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Paginated Status Events Log (5 per page, independent of notes form) */}
          <OrderStatusEventsCard
            orderId={order.id}
            initialEvents={initialEvents}
            initialTotalCount={initialEventsTotal}
            pageSize={5}
            refreshNonce={eventsRefreshNonce}
          />
        </div>

        {/* Narrower Column (5 cols): Financial Summary + Deposit Confirmation + Order Management */}
        <aside className="flex flex-col gap-5 lg:col-span-5">
          {/* Financial Summary Card (Shared piastres engine with A4 Invoice!) */}
          <section className="flex flex-col gap-3 rounded-2xl border border-[#EAE0F6] bg-white p-5 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)]">
            <div className="flex items-center justify-between border-b border-[#F1EAF9] pb-3">
              <h2 className="text-base font-black text-[#241747] sm:text-lg">
                ملخص الطلب المالي
              </h2>
              <ShieldCheck className="h-5 w-5 text-[#16875D]" />
            </div>

            <div className="flex flex-col gap-2 text-xs sm:text-sm">
              <div className="flex justify-between">
                <span className="font-bold text-[#625B75]">إجمالي الكتب:</span>
                <span className="font-extrabold text-[#241747]">
                  {formatPiastresAsArabicEgp(financials.booksSubtotalPiastres)}{" "}
                  ج.م
                </span>
              </div>

              {financials.discountPiastres > 0 && (
                <div className="flex justify-between">
                  <span className="font-bold text-[#625B75]">
                    خصم الكميات ({toArabicDigits(financials.discountPercent)}٪):
                  </span>
                  <span className="font-extrabold text-[#16875D]">
                    − {formatPiastresAsArabicEgp(financials.discountPiastres)}{" "}
                    ج.م
                  </span>
                </div>
              )}

              <div className="flex justify-between rounded-xl bg-[#FFF9E6] px-3 py-2 font-black text-[#241747]">
                <span>الإجمالي بعد الخصم:</span>
                <span>
                  {formatPiastresAsArabicEgp(financials.booksNetPiastres)} ج.م
                </span>
              </div>

              <div className="flex justify-between">
                <span className="font-bold text-[#625B75]">مصاريف الشحن:</span>
                <span className="font-extrabold text-[#241747]">
                  {financials.shippingState === "free"
                    ? "الشحن مجاني"
                    : financials.shippingState === "defined"
                      ? `${formatPiastresAsArabicEgp(financials.shippingPiastres!)} ج.م`
                      : "غير محددة بعد"}
                </span>
              </div>

              <div className="flex justify-between border-t border-[#F1EAF9] pt-2 font-black text-[#241747]">
                <span>
                  {financials.shippingState === "unknown" &&
                  !financials.usedFinalQuoteOverride
                    ? "الإجمالي قبل الشحن:"
                    : "الإجمالي شامل الشحن:"}
                </span>
                <span>
                  {formatPiastresAsArabicEgp(financials.finalTotalPiastres)} ج.م
                </span>
              </div>

              {/* Deposit Selected vs Confirmed Received */}
              <div className="mt-1 flex flex-col gap-2 rounded-xl border border-[#EFE8F8] bg-[#FAF7FF] p-3">
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-[#625B75]">
                    الديبوزت المختار:
                  </span>
                  <span className="font-extrabold text-[#43158C]">
                    {financials.depositSelectedPiastres !== null
                      ? `${formatPiastresAsArabicEgp(financials.depositSelectedPiastres)} ج.م`
                      : "لم يُحدد"}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="font-bold text-[#625B75]">
                    المبلغ المستلم بالفعل:
                  </span>
                  <span className="font-extrabold text-[#16875D]">
                    {formatPiastresAsArabicEgp(financials.paidConfirmedPiastres)}{" "}
                    ج.م
                  </span>
                </div>

                {financials.depositSelectedPiastres !== null && (
                  <button
                    type="button"
                    disabled={isUpdatingDeposit}
                    onClick={() =>
                      void handleDepositStatusToggle(
                        financials.depositStatus === "received"
                          ? "pending"
                          : "received",
                      )
                    }
                    className={cn(
                      "mt-1 inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-extrabold transition-colors disabled:opacity-60",
                      financials.depositStatus === "received"
                        ? "border border-[#E6DAF5] bg-white text-[#625B75] hover:bg-[#FFF0F3] hover:text-[#D92D4B]"
                        : "bg-[#16875D] text-white hover:bg-[#12704D]",
                    )}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {financials.depositStatus === "received"
                        ? "إلغاء تأكيد الاستلام"
                        : `تأكيد استلام الديبوزت (${formatPiastresAsArabicEgp(financials.depositSelectedPiastres)} ج.م)`}
                    </span>
                  </button>
                )}
              </div>

              {/* Prominent Remaining / Collection Box */}
              <div className="flex items-center justify-between rounded-xl bg-[#F3EAFF] px-3.5 py-3">
                <span className="text-xs font-black text-[#43158C]">
                  {financials.shippingState === "unknown" &&
                  !financials.usedFinalQuoteOverride
                    ? "الرصيد قبل الشحن:"
                    : "المطلوب تحصيله عند التسليم:"}
                </span>
                <span className="text-lg font-black text-[#241747]">
                  {formatPiastresAsArabicEgp(
                    financials.shippingState === "unknown" &&
                      !financials.usedFinalQuoteOverride
                      ? financials.balanceBeforeShippingPiastres
                      : financials.amountToCollectPiastres,
                  )}{" "}
                  ج.م
                </span>
              </div>
            </div>
          </section>

          {/* Order Management Card (Status, Confirmed Shipping, Final Quote, Internal Notes) */}
          <section className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-5 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)]">
            <h2 className="border-b border-[#F1EAF9] pb-3 text-base font-black text-[#241747] sm:text-lg">
              إدارة الطلب
            </h2>

            <OrderStatusUpdateForm
              orderId={order.id}
              initialStage={currentStage}
              initialShippingEgp={
                order.shipping_piastres !== null
                  ? Math.round(order.shipping_piastres / 100)
                  : null
              }
              initialFinalQuoteEgp={
                order.final_quote_piastres !== null
                  ? Math.round(order.final_quote_piastres / 100)
                  : null
              }
              initialAdminNotes={order.admin_notes ?? ""}
              onSaved={() => setEventsRefreshNonce((n) => n + 1)}
            />
          </section>
        </aside>
      </div>

      {/* ================= Full-Aspect Book Photo Dialog ================= */}
      {activePhoto && (
        <OrderPhotoDialog
          open={Boolean(activePhoto)}
          bookLabel={activePhoto.bookLabel}
          viewUrl={activePhoto.viewUrl}
          downloadUrl={activePhoto.downloadUrl}
          onClose={() => setActivePhoto(null)}
        />
      )}

      {/* ================= A4 Printable Courier Invoice Modal ================= */}
      <OrderShippingInvoiceModal
        open={invoiceOpen}
        order={order}
        governorateName={governorateName}
        financials={financials}
        validation={invoiceValidation}
        onClose={() => setInvoiceOpen(false)}
      />
    </div>
  );
}
