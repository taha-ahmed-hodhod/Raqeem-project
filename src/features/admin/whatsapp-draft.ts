import type { OrderRow } from "@/lib/supabase/types";

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

/**
 * Formats an integer piastres amount into Arabic EGP display (integer if whole,
 * otherwise up to 2 decimals without trailing zeros).
 */
export function formatPiastresAsArabicEgp(piastres: number): string {
  const safe = Math.max(0, Math.round(piastres));
  const egp = safe / 100;
  const formatted = Number.isInteger(egp)
    ? String(egp)
    : egp.toFixed(2).replace(/\.?0+$/, "");
  return toArabicDigits(formatted);
}

/**
 * Normalizes an Egyptian or international phone number into digits suitable
 * for `https://wa.me/<digits>`. Returns null when invalid.
 */
export function normalizeWhatsAppPhone(rawPhone: string | null | undefined): string | null {
  if (!rawPhone) return null;
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return null;

  // Egyptian mobile starting with 01xxxxxxxxx (11 digits)
  if (digits.length === 11 && digits.startsWith("01")) {
    return `20${digits.slice(1)}`;
  }
  // Already prefixed with 201xxxxxxxxx (12 digits)
  if (digits.length === 12 && digits.startsWith("201")) {
    return digits;
  }
  // 10-digit Egyptian mobile without leading 0 (1xxxxxxxxx)
  if (digits.length === 10 && digits.startsWith("1")) {
    return `20${digits}`;
  }
  // Other valid international format (00... -> strip leading 00)
  if (digits.startsWith("00") && digits.length >= 12) {
    return digits.slice(2);
  }
  if (digits.startsWith("0") && digits.length === 10) {
    return `20${digits.slice(1)}`;
  }

  return digits;
}

export interface WhatsAppOrderDraftResult {
  ok: boolean;
  url: string | null;
  message: string;
  normalizedPhone: string | null;
  error?: string;
}

/**
 * Builds the pre-filled Arabic WhatsApp review draft strictly from the order's
 * own saved snapshot (integer piastres). Never reads mutable live catalog prices.
 */
export function buildOrderWhatsAppDraft(order: OrderRow): WhatsAppOrderDraftResult {
  const rawPhone = order.whatsapp_phone || order.phone;
  const normalizedPhone = normalizeWhatsAppPhone(rawPhone);

  const c12 = order.total_count_12 ?? order.count_12 ?? 0;
  const c24 = order.total_count_24 ?? order.count_24 ?? 0;
  const totalBooksCount = c12 + c24;

  // Order stores price_12 / price_24 in EGP integers (e.g. 250, 350). Convert to piastres.
  const unit12Piastres = Math.round((order.price_12 ?? 250) * 100);
  const unit24Piastres = Math.round((order.price_24 ?? 350) * 100);

  const itemLines: string[] = [];
  if (c12 > 0) {
    const lineTotal = c12 * unit12Piastres;
    itemLines.push(
      `• كتاب تلوين ١٢ صفحة × ${toArabicDigits(c12)} — ${formatPiastresAsArabicEgp(lineTotal)} جنيه`,
    );
  }
  if (c24 > 0) {
    const lineTotal = c24 * unit24Piastres;
    itemLines.push(
      `• كتاب تلوين ٢٤ صفحة × ${toArabicDigits(c24)} — ${formatPiastresAsArabicEgp(lineTotal)} جنيه`,
    );
  }

  const computedItemsSubtotal = c12 * unit12Piastres + c24 * unit24Piastres;
  const subtotalPiastres =
    order.books_subtotal_piastres && order.books_subtotal_piastres > 0
      ? order.books_subtotal_piastres
      : order.subtotal_piastres && order.subtotal_piastres > 0
        ? order.subtotal_piastres
        : computedItemsSubtotal;

  const discountPiastres =
    order.books_discount_piastres && order.books_discount_piastres > 0
      ? order.books_discount_piastres
      : order.discount_piastres ?? 0;

  const booksTotalPiastres =
    order.books_total_piastres && order.books_total_piastres > 0
      ? order.books_total_piastres
      : Math.max(0, subtotalPiastres - discountPiastres);

  const shippingPiastres = order.shipping_piastres;
  const isShippingUnknown = shippingPiastres === null || shippingPiastres === undefined;
  const isShippingFree = shippingPiastres === 0;

  const totalDuePiastres =
    order.final_quote_piastres !== null && order.final_quote_piastres !== undefined
      ? order.final_quote_piastres
      : isShippingUnknown
        ? booksTotalPiastres
        : booksTotalPiastres + shippingPiastres;

  const summaryLines: string[] = [];
  summaryLines.push(`إجمالي الكتب: ${formatPiastresAsArabicEgp(subtotalPiastres)} جنيه`);

  if (discountPiastres > 0) {
    const discountLabel =
      totalBooksCount === 2
        ? order.discount_percent > 0
          ? `خصم الكتابين (${toArabicDigits(order.discount_percent)}٪)`
          : "خصم الكتابين"
        : order.discount_percent > 0
          ? `الخصم (${toArabicDigits(order.discount_percent)}٪)`
          : "الخصم";
    summaryLines.push(
      `${discountLabel}: ${formatPiastresAsArabicEgp(discountPiastres)} جنيه`,
    );
  }

  if (isShippingUnknown) {
    const totalLabel =
      discountPiastres > 0 ? "الإجمالي بعد الخصم" : "الإجمالي";
    summaryLines.push(
      `${totalLabel}: ${formatPiastresAsArabicEgp(totalDuePiastres)} جنيه قبل الشحن`,
    );
  } else if (isShippingFree) {
    summaryLines.push("الشحن مجاني");
    summaryLines.push(
      `الإجمالي: ${formatPiastresAsArabicEgp(totalDuePiastres)} جنيه`,
    );
  } else {
    summaryLines.push(
      `مصاريف الشحن: ${formatPiastresAsArabicEgp(shippingPiastres)} جنيه`,
    );
    summaryLines.push(
      `الإجمالي شامل الشحن: ${formatPiastresAsArabicEgp(totalDuePiastres)} جنيه`,
    );
  }

  // Deposit & Remaining Balance (strictly distinguishes selected vs confirmed received)
  const depositPiastres =
    typeof order.deposit_selected_piastres === "number" &&
    order.deposit_selected_piastres > 0
      ? order.deposit_selected_piastres
      : null;
  const depositStatus = order.deposit_status ?? "not_specified";
  const beforeShippingSuffix = isShippingUnknown ? " قبل الشحن" : "";

  if (depositPiastres === null) {
    summaryLines.push("قيمة الديبوزت غير مسجّلة لهذا الطلب");
  } else if (depositStatus === "received") {
    const remainingPiastres = Math.max(0, totalDuePiastres - depositPiastres);
    summaryLines.push(
      `تم استلام ديبوزت ${formatPiastresAsArabicEgp(depositPiastres)} جنيه`,
    );
    summaryLines.push(
      `المتبقي للسداد: ${formatPiastresAsArabicEgp(remainingPiastres)} جنيه${beforeShippingSuffix}`,
    );
  } else {
    const remainingPiastres = Math.max(0, totalDuePiastres - depositPiastres);
    summaryLines.push(
      `الديبوزت اللي حضرتك اخترته: ${formatPiastresAsArabicEgp(depositPiastres)} جنيه`,
    );
    summaryLines.push(
      `المتبقي بعد دفع الديبوزت: ${formatPiastresAsArabicEgp(remainingPiastres)} جنيه${beforeShippingSuffix}`,
    );
  }

  if (isShippingUnknown) {
    summaryLines.push("مصاريف الشحن هتتحدد عند تأكيد الطلب.");
  }

  const lines = [
    "السلام عليكم",
    `أهلاً بحضرتك من فريق رقيم 🎨 بخصوص طلب حضرتك رقم ${order.reference}.`,
    "حبّينا نراجع مع حضرتك تفاصيل الأوردر:",
    "",
    ...itemLines,
    "",
    ...summaryLines,
    "",
    "هل التفاصيل دي مظبوطة ونأكد الطلب؟ 🎨",
  ];

  const message = lines.join("\n");

  if (!normalizedPhone) {
    return {
      ok: false,
      url: null,
      message,
      normalizedPhone: null,
      error: "رقم الهاتف المسجّل لهذا الطلب غير صالح لفتح محادثة واتساب.",
    };
  }

  return {
    ok: true,
    url: `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`,
    message,
    normalizedPhone,
  };
}
