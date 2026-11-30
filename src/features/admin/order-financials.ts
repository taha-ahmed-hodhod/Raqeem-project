import type { OrderItemRow, OrderRow } from "@/lib/supabase/types";

export type ShippingState = "defined" | "free" | "unknown";

export interface OrderInvoiceLineItem {
  id: string;
  descriptionAr: string;
  pageCount: number;
  quantity: number;
  unitPricePiastres: number;
  lineTotalPiastres: number;
}

export interface OrderFinancialSummary {
  lines: OrderInvoiceLineItem[];
  booksSubtotalPiastres: number;
  discountPercent: number;
  discountPiastres: number;
  booksNetPiastres: number;
  shippingState: ShippingState;
  shippingPiastres: number | null;
  finalTotalPiastres: number;
  depositSelectedPiastres: number | null;
  depositStatus: "not_specified" | "pending" | "received";
  paidConfirmedPiastres: number;
  balanceBeforeShippingPiastres: number;
  amountToCollectPiastres: number;
  usedFinalQuoteOverride: boolean;
}

export interface InvoiceValidationIssue {
  field: "customer_name" | "phone" | "governorate" | "address" | "shipping" | "deposit";
  message: string;
  severity: "missing" | "warning";
}

export interface InvoiceValidationResult {
  issues: InvoiceValidationIssue[];
  hasMissingFields: boolean;
  isShippingIncomplete: boolean;
  needsPaymentReview: boolean;
  missingFieldSet: Set<InvoiceValidationIssue["field"]>;
}

/**
 * Normalizes unit price from orders.price_12 / price_24 which may be stored
 * either in piastres (e.g. 25000) or legacy EGP integers (e.g. 250).
 */
export function normalizeUnitPricePiastres(
  rawPrice: number | null | undefined,
  fallbackPiastres: number,
): number {
  if (typeof rawPrice !== "number" || !Number.isFinite(rawPrice) || rawPrice <= 0) {
    return fallbackPiastres;
  }
  return rawPrice >= 1000 ? Math.round(rawPrice) : Math.round(rawPrice * 100);
}

/**
 * Single source of truth for Order Detail & Printable A4 Shipping Invoice math.
 * All arithmetic is performed in integer piastres to prevent rounding drift.
 * - `deposit_selected_piastres` alone NEVER counts as paid.
 * - `paidConfirmedPiastres` is non-zero ONLY when `deposit_status === "received"`.
 * - When `final_quote_piastres` is set, it is treated as the authoritative final
 *   total (already including shipping) and used once.
 */
export function computeOrderFinancials(
  order: OrderRow,
  items: OrderItemRow[] = [],
): OrderFinancialSummary {
  const unit12Piastres = normalizeUnitPricePiastres(order.price_12, 25000);
  const unit24Piastres = normalizeUnitPricePiastres(order.price_24, 35000);

  const lines: OrderInvoiceLineItem[] = [];

  if (items.length > 0) {
    items.forEach((item, idx) => {
      const unitPiastres =
        typeof item.unit_price_piastres === "number" && item.unit_price_piastres > 0
          ? Math.round(item.unit_price_piastres)
          : item.page_count === 24
            ? unit24Piastres
            : unit12Piastres;
      const qty = Math.max(1, Math.round(item.quantity || 1));
      const coverName = item.child_name?.trim()
        ? `كتاب تلوين ${item.page_count} صفحة — ${item.child_name.trim()}`
        : `كتاب تلوين ${item.page_count} صفحة (#${idx + 1})`;
      lines.push({
        id: item.id,
        descriptionAr: coverName,
        pageCount: item.page_count,
        quantity: qty,
        unitPricePiastres: unitPiastres,
        lineTotalPiastres: unitPiastres * qty,
      });
    });
  } else {
    const c12 = order.total_count_12 ?? order.count_12 ?? 0;
    const c24 = order.total_count_24 ?? order.count_24 ?? 0;
    if (c12 > 0) {
      lines.push({
        id: "legacy-12",
        descriptionAr: "كتاب تلوين 12 صفحة مخصص",
        pageCount: 12,
        quantity: c12,
        unitPricePiastres: unit12Piastres,
        lineTotalPiastres: unit12Piastres * c12,
      });
    }
    if (c24 > 0) {
      lines.push({
        id: "legacy-24",
        descriptionAr: "كتاب تلوين 24 صفحة مخصص",
        pageCount: 24,
        quantity: c24,
        unitPricePiastres: unit24Piastres,
        lineTotalPiastres: unit24Piastres * c24,
      });
    }
  }

  const linesSumPiastres = lines.reduce((sum, l) => sum + l.lineTotalPiastres, 0);

  const booksSubtotalPiastres =
    order.books_subtotal_piastres && order.books_subtotal_piastres > 0
      ? order.books_subtotal_piastres
      : order.subtotal_piastres && order.subtotal_piastres > 0
        ? order.subtotal_piastres
        : linesSumPiastres;

  const discountPiastres =
    order.books_discount_piastres && order.books_discount_piastres > 0
      ? order.books_discount_piastres
      : Math.max(0, order.discount_piastres ?? 0);

  const booksNetPiastres =
    order.books_total_piastres && order.books_total_piastres > 0
      ? order.books_total_piastres
      : Math.max(0, booksSubtotalPiastres - discountPiastres);

  const shippingPiastres =
    typeof order.shipping_piastres === "number" ? order.shipping_piastres : null;
  const shippingState: ShippingState =
    shippingPiastres === null
      ? "unknown"
      : shippingPiastres === 0
        ? "free"
        : "defined";

  const usedFinalQuoteOverride =
    typeof order.final_quote_piastres === "number" &&
    order.final_quote_piastres >= 0;

  const finalTotalPiastres = usedFinalQuoteOverride
    ? order.final_quote_piastres!
    : shippingState === "defined"
      ? booksNetPiastres + shippingPiastres!
      : booksNetPiastres;

  const depositSelectedPiastres =
    typeof order.deposit_selected_piastres === "number" &&
    order.deposit_selected_piastres > 0
      ? order.deposit_selected_piastres
      : null;

  const depositStatus = order.deposit_status ?? "not_specified";
  const paidConfirmedPiastres =
    depositStatus === "received" && depositSelectedPiastres !== null
      ? depositSelectedPiastres
      : 0;

  const balanceBeforeShippingPiastres = Math.max(
    0,
    booksNetPiastres - paidConfirmedPiastres,
  );
  const amountToCollectPiastres = Math.max(
    0,
    finalTotalPiastres - paidConfirmedPiastres,
  );

  return {
    lines,
    booksSubtotalPiastres,
    discountPercent: order.discount_percent ?? 0,
    discountPiastres,
    booksNetPiastres,
    shippingState,
    shippingPiastres,
    finalTotalPiastres,
    depositSelectedPiastres,
    depositStatus,
    paidConfirmedPiastres,
    balanceBeforeShippingPiastres,
    amountToCollectPiastres,
    usedFinalQuoteOverride,
  };
}

/**
 * Validates required courier & COD collection fields before printing the A4 invoice.
 */
export function validateOrderForShippingInvoice(
  order: OrderRow,
  governorateName: string | null | undefined,
  financials: OrderFinancialSummary,
): InvoiceValidationResult {
  const issues: InvoiceValidationIssue[] = [];

  if (!order.customer_name || order.customer_name.trim().length < 2) {
    issues.push({
      field: "customer_name",
      message: "اسم المستلم ناقص",
      severity: "missing",
    });
  }

  const digits = (order.phone ?? "").replace(/\D/g, "");
  if (digits.length < 10) {
    issues.push({
      field: "phone",
      message: "رقم المستلم ناقص أو غير مكتمل",
      severity: "missing",
    });
  }

  if (!governorateName || !governorateName.trim()) {
    issues.push({
      field: "governorate",
      message: "المحافظة غير محددة",
      severity: "missing",
    });
  }

  if (!order.address || order.address.trim().length < 5) {
    issues.push({
      field: "address",
      message: "العنوان التفصيلي ناقص",
      severity: "missing",
    });
  }

  if (financials.shippingState === "unknown" && !financials.usedFinalQuoteOverride) {
    issues.push({
      field: "shipping",
      message: "مصاريف الشحن غير محددة — مبلغ التحصيل النهائي قيد التأكيد",
      severity: "missing",
    });
  }

  const needsPaymentReview =
    financials.depositSelectedPiastres === null ||
    financials.depositStatus === "not_specified";

  if (needsPaymentReview) {
    issues.push({
      field: "deposit",
      message:
        financials.depositSelectedPiastres === null
          ? "قيمة الديبوزت غير مسجّلة لهذا الطلب — مبلغ التحصيل يحتاج مراجعة"
          : "حالة استلام الديبوزت غير مؤكدة — مبلغ التحصيل يحتاج مراجعة",
      severity: "warning",
    });
  }

  const missingFieldSet = new Set(issues.map((i) => i.field));
  const isShippingIncomplete =
    missingFieldSet.has("customer_name") ||
    missingFieldSet.has("phone") ||
    missingFieldSet.has("governorate") ||
    missingFieldSet.has("address") ||
    missingFieldSet.has("shipping");

  return {
    issues,
    hasMissingFields: issues.length > 0,
    isShippingIncomplete,
    needsPaymentReview,
    missingFieldSet,
  };
}
