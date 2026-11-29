import type { Locale } from "@/lib/i18n/routing";
import type { PromotionRow } from "@/lib/supabase/types";

interface WhyRaqeemBookSectionProps {
  locale: Locale;
  promotions: PromotionRow[];
  copy: {
    title: string;
    subtitle: string;
    cards: {
      hero: { title: string; description: string; alt: string };
      customArt: { title: string; description: string; alt: string };
      pageOptions: { title: string; description: string; alt: string };
      printQuality: { title: string; description: string; alt: string };
      egyptDelivery: { title: string; description: string; alt: string };
      familyOffers: {
        title: string;
        fallbackDescription: string;
        alt: string;
      };
    };
  };
}

const ARABIC_DIGITS = ["٠", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩"];

export function toArabicIndicDigits(value: number | string): string {
  return String(value).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

function getActivePromotionsSorted(promotions: PromotionRow[]): PromotionRow[] {
  const now = Date.now();
  return promotions
    .filter((promo) => {
      if (!promo.active || promo.percent <= 0) return false;
      if (promo.starts_at && new Date(promo.starts_at).getTime() > now) {
        return false;
      }
      if (promo.ends_at && new Date(promo.ends_at).getTime() < now) {
        return false;
      }
      return true;
    })
    .sort((a, b) => a.min_quantity - b.min_quantity);
}

function formatArabicQuantityLabel(qty: number, isHighestTier: boolean): string {
  if (qty === 2) {
    return isHighestTier ? "كتابين أو أكتر" : "كتابين";
  }
  const num = toArabicIndicDigits(qty);
  return isHighestTier ? `${num} كتب أو أكتر` : `${num} كتب`;
}

/**
 * Formats the "خصومات للعيلة" / "Family Discounts" sentence dynamically from the
 * exact same Admin-managed `promotions` table used by the Order Request form.
 * Discounts apply to book subtotals only; shipping is calculated separately.
 */
export function formatFamilyDiscountsDescription(
  promotions: PromotionRow[],
  locale: Locale,
  fallbackDescription: string,
): string {
  const active = getActivePromotionsSorted(promotions);
  if (active.length === 0) {
    return fallbackDescription;
  }

  const isAr = locale === "ar";

  if (active.length === 1) {
    const only = active[0]!;
    if (isAr) {
      return `${toArabicIndicDigits(only.percent)}٪ على ${formatArabicQuantityLabel(only.min_quantity, true)}.`;
    }
    return `${only.percent}% off ${only.min_quantity}+ books.`;
  }

  const first = active[0]!;
  const second = active[active.length - 1]!;

  if (isAr) {
    return `${toArabicIndicDigits(first.percent)}٪ على ${formatArabicQuantityLabel(first.min_quantity, false)} و${toArabicIndicDigits(second.percent)}٪ على ${formatArabicQuantityLabel(second.min_quantity, true)}.`;
  }

  return `${first.percent}% off ${first.min_quantity} books & ${second.percent}% off ${second.min_quantity}+ books.`;
}

interface FeatureRowItem {
  id: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
}

function HandDrawnLavenderDivider() {
  return (
    <div aria-hidden="true" className="my-4 w-full sm:my-5">
      <svg
        viewBox="0 0 360 8"
        preserveAspectRatio="none"
        className="h-2 w-full"
      >
        <path
          d="M 4,4.5 C 95,2.5 240,6 356,3.8"
          fill="none"
          stroke="#C7ADEA"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function FeatureRow({ item }: { item: FeatureRowItem }) {
  return (
    <div className="flex items-center gap-3.5 sm:gap-5">
      {/* Illustration on the Start (Right in RTL) */}
      <div className="flex h-[74px] w-[104px] shrink-0 items-center justify-center sm:h-[94px] sm:w-[138px] lg:h-[98px] lg:w-[148px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.imageSrc}
          alt={item.imageAlt}
          loading="lazy"
          className="max-h-full max-w-full object-contain drop-shadow-[0_4px_8px_rgba(75,18,122,0.08)]"
        />
      </div>

      {/* Text Beside Illustration */}
      <div className="min-w-0 flex-1 text-start">
        <h3 className="text-[18px] leading-[1.35] font-black text-[#43158C] sm:text-[21px] lg:text-[22px]">
          {item.title}
        </h3>
        <p className="mt-1 text-[14.5px] leading-[1.6] font-bold text-[#4F3B6D] sm:text-[15.5px] lg:text-[16px]">
          {item.description}
        </p>
      </div>
    </div>
  );
}

export function WhyRaqeemBookSection({
  locale,
  promotions,
  copy,
}: WhyRaqeemBookSectionProps) {
  const familyDiscountDesc = formatFamilyDiscountsDescription(
    promotions,
    locale,
    copy.cards.familyOffers.fallbackDescription,
  );

  // Page 1 (Right page in RTL, Top page on Mobile)
  const rightPageItems: FeatureRowItem[] = [
    {
      id: "hero",
      title: copy.cards.hero.title,
      description: copy.cards.hero.description,
      imageSrc: "/images/features/feature-hero-book.png",
      imageAlt: copy.cards.hero.alt,
    },
    {
      id: "customArt",
      title: copy.cards.customArt.title,
      description: copy.cards.customArt.description,
      imageSrc: "/images/features/feature-custom-art.png",
      imageAlt: copy.cards.customArt.alt,
    },
    {
      id: "pageOptions",
      title: copy.cards.pageOptions.title,
      description: copy.cards.pageOptions.description,
      imageSrc: "/images/features/feature-page-options.png",
      imageAlt: copy.cards.pageOptions.alt,
    },
  ];

  // Page 2 (Left page in RTL, Second page on Mobile)
  const leftPageItems: FeatureRowItem[] = [
    {
      id: "printQuality",
      title: copy.cards.printQuality.title,
      description: copy.cards.printQuality.description,
      imageSrc: "/images/features/feature-print-quality.png",
      imageAlt: copy.cards.printQuality.alt,
    },
    {
      id: "egyptDelivery",
      title: copy.cards.egyptDelivery.title,
      description: copy.cards.egyptDelivery.description,
      imageSrc: "/images/features/feature-egypt-delivery.png",
      imageAlt: copy.cards.egyptDelivery.alt,
    },
    {
      id: "familyOffers",
      title: copy.cards.familyOffers.title,
      description: familyDiscountDesc,
      imageSrc: "/images/features/feature-family-offers.png",
      imageAlt: copy.cards.familyOffers.alt,
    },
  ];

  return (
    <section
      id="why-raqeem-section"
      className="relative w-full overflow-hidden border-y border-[#E6D8F6] bg-[#F1E7FC] py-12 sm:py-16 lg:py-20"
      style={{
        backgroundImage:
          "radial-gradient(rgba(130, 88, 198, 0.08) 1px, transparent 1px), radial-gradient(rgba(255, 255, 255, 0.55) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
        backgroundPosition: "0 0, 12px 12px",
      }}
    >
      {/* Top-End (Top-Left in RTL): Golden Paper Airplane + Dotted Loop */}
      <svg
        aria-hidden="true"
        viewBox="0 0 210 92"
        className="pointer-events-none absolute top-3 end-1 h-12 w-auto opacity-85 sm:top-5 sm:end-4 sm:h-16 lg:top-6 lg:end-8 lg:h-20"
      >
        <path
          d="M 16,74 C 14,34 52,16 66,40 C 76,58 50,70 46,52 C 42,32 82,22 126,38"
          fill="none"
          stroke="#7E56B8"
          strokeWidth="2.2"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <polygon
          points="126,34 196,24 148,58 142,42"
          fill="#FFC928"
          stroke="#C88B0A"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="142,42 196,24 139,52" fill="#EBA912" />
      </svg>

      {/* Top-Start (Top-Right in RTL): White Daisy Sprig */}
      <svg
        aria-hidden="true"
        viewBox="0 0 120 96"
        className="pointer-events-none absolute top-2 start-1 h-12 w-auto opacity-85 sm:top-4 sm:start-4 sm:h-16 lg:top-5 lg:start-8 lg:h-20"
      >
        <path
          d="M 105,86 C 84,66 64,46 28,24"
          fill="none"
          stroke="#6A9356"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <ellipse
          cx="40"
          cy="48"
          rx="13"
          ry="5.5"
          transform="rotate(-24 40 48)"
          fill="#8BB873"
          stroke="#567C44"
          strokeWidth="1.2"
        />
        <ellipse
          cx="82"
          cy="32"
          rx="13"
          ry="5.5"
          transform="rotate(28 82 32)"
          fill="#8BB873"
          stroke="#567C44"
          strokeWidth="1.2"
        />
        <ellipse
          cx="86"
          cy="62"
          rx="11"
          ry="4.8"
          transform="rotate(-38 86 62)"
          fill="#99C580"
          stroke="#567C44"
          strokeWidth="1.1"
        />
        {/* Daisy petals */}
        <g transform="translate(56, 38)">
          <ellipse cx="0" cy="-9" rx="4.2" ry="7.5" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
          <ellipse cx="8.5" cy="-3" rx="4.2" ry="7.5" transform="rotate(72 8.5 -3)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
          <ellipse cx="5.5" cy="7.5" rx="4.2" ry="7.5" transform="rotate(144 5.5 7.5)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
          <ellipse cx="-5.5" cy="7.5" rx="4.2" ry="7.5" transform="rotate(216 -5.5 7.5)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
          <ellipse cx="-8.5" cy="-3" rx="4.2" ry="7.5" transform="rotate(288 -8.5 -3)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
          <circle cx="0" cy="0" r="4.5" fill="#FFC928" stroke="#D99B0C" strokeWidth="1" />
        </g>
      </svg>

      <div className="relative z-10 mx-auto max-w-6xl px-3.5 sm:px-6 lg:px-8">
        {/* ================= Heading Above Open Coloring Book ================= */}
        <div className="mx-auto mb-8 flex max-w-2xl flex-col items-center text-center sm:mb-10">
          <div className="flex items-center justify-center gap-2 sm:gap-3">
            {/* Yellow Crayon Rays on Start */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 28"
              className="hidden h-6 w-5 shrink-0 sm:block"
            >
              <line x1="4" y1="6" x2="18" y2="11" stroke="#FFC928" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="2" y1="14" x2="16" y2="15" stroke="#FFC928" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="6" y1="22" x2="18" y2="19" stroke="#FFC928" strokeWidth="3.5" strokeLinecap="round" />
            </svg>

            <h2 className="text-[24px] leading-[1.35] font-black text-[#43158C] sm:text-[32px] lg:text-[38px]">
              {copy.title}
            </h2>

            {/* Yellow Crayon Rays on End */}
            <svg
              aria-hidden="true"
              viewBox="0 0 24 28"
              className="hidden h-6 w-5 shrink-0 -scale-x-100 sm:block"
            >
              <line x1="4" y1="6" x2="18" y2="11" stroke="#FFC928" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="2" y1="14" x2="16" y2="15" stroke="#FFC928" strokeWidth="3.5" strokeLinecap="round" />
              <line x1="6" y1="22" x2="18" y2="19" stroke="#FFC928" strokeWidth="3.5" strokeLinecap="round" />
            </svg>
          </div>

          {/* Hand-drawn Yellow Crayon Underline */}
          <svg
            aria-hidden="true"
            viewBox="0 0 280 14"
            className="mt-1.5 h-3 w-52 sm:w-72"
          >
            <path
              d="M 6,9.5 C 84,4.5 192,4 274,8.5"
              fill="none"
              stroke="#FFC928"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>

          <p className="mt-2.5 text-[15.5px] leading-[1.65] font-bold text-[#4F3B6D] sm:text-[18px]">
            {copy.subtitle}
          </p>
        </div>

        {/* ================= Open Coloring Book Spread ================= */}
        <div className="relative mx-auto max-w-[1060px]">
          {/* Outer Purple Hardcover Rim (subtle at top/sides, deeper at bottom like reference) */}
          <div className="relative rounded-[26px] bg-gradient-to-b from-[#985EE2] via-[#7A35CE] to-[#5D1FAD] px-[4px] pt-[3px] pb-[9px] shadow-[0_24px_50px_-16px_rgba(67,21,140,0.34)] sm:rounded-[30px] sm:px-[6px] sm:pt-[4px] sm:pb-[11px]">
            {/* Stacked Paper Layer 2 (lower ivory edge) */}
            <div className="rounded-[23px] border border-[#DFC7AC] bg-[#EEDCC5] px-[3px] pt-[1px] pb-[5px] sm:rounded-[26px] sm:px-[4px] sm:pb-[6px]">
              {/* Stacked Paper Layer 1 (upper warm ivory edge) */}
              <div className="rounded-[21px] border border-[#E9D7BF] bg-[#F7EBDA] px-[2px] pt-[1px] pb-[4px] sm:rounded-[24px] sm:px-[3px] sm:pb-[5px]">
                {/* Inner Warm Cream Coloring Book Pages */}
                <div className="relative overflow-hidden rounded-[19px] border border-[#EFE1CC] bg-[#FDF6E7] sm:rounded-[22px]">
                  {/* Desktop Center Spine Fold Shadow */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-16 -translate-x-1/2 lg:block"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(114,75,42,0) 0%, rgba(114,75,42,0.06) 34%, rgba(92,58,34,0.16) 50%, rgba(114,75,42,0.06) 66%, rgba(114,75,42,0) 100%)",
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-px -translate-x-1/2 bg-[#C9B199]/75 lg:block"
                  />

                  {/* Purple Bookmark Ribbon at Top of Center Spine (Desktop) */}
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 36 108"
                    className="pointer-events-none absolute top-0 left-1/2 z-20 hidden h-24 w-8 -translate-x-1/2 drop-shadow-[0_4px_6px_rgba(67,21,140,0.28)] lg:block"
                  >
                    <path
                      d="M 4,0 L 32,0 L 32,98 L 18,86 L 4,98 Z"
                      fill="#7D3AD4"
                      stroke="#591EA8"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M 9,4 L 9,90 M 27,4 L 27,90"
                      stroke="#B88CF2"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                      opacity="0.7"
                    />
                  </svg>

                  {/* Subtle Inner Warm Page Edge Vignette */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-[19px] shadow-[inset_0_0_26px_rgba(182,146,104,0.18)] sm:rounded-[22px]"
                  />

                  {/* Two Open Pages Grid: Right Page First (Start), Left Page Second (End); Stacks Vertically on Mobile */}
                  <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2">
                    {/* ===== Page 1: Right Page (RTL) / Top Page (Mobile) ===== */}
                    <div className="flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-8 lg:py-9 lg:ps-8 lg:pe-12">
                      {rightPageItems.map((item, idx) => (
                        <div key={item.id}>
                          <FeatureRow item={item} />
                          {idx < rightPageItems.length - 1 && (
                            <HandDrawnLavenderDivider />
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Mobile Horizontal Page Fold Divider between Page 1 & Page 2 */}
                    <div
                      aria-hidden="true"
                      className="relative flex h-7 items-center justify-center lg:hidden"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(114,75,42,0) 0%, rgba(114,75,42,0.12) 50%, rgba(114,75,42,0) 100%)",
                      }}
                    >
                      <div className="h-px w-[92%] bg-[#CEB79D]/80" />
                      {/* Mini Bookmark Ribbon Accent on Mobile Fold */}
                      <span className="absolute -top-0.5 start-7 h-5 w-4 rounded-b-sm bg-[#7D3AD4] shadow-xs" />
                    </div>

                    {/* ===== Page 2: Left Page (RTL) / Bottom Page (Mobile) ===== */}
                    <div className="flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-8 lg:py-9 lg:ps-12 lg:pe-8">
                      {leftPageItems.map((item, idx) => (
                        <div key={item.id}>
                          <FeatureRow item={item} />
                          {idx < leftPageItems.length - 1 && (
                            <HandDrawnLavenderDivider />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-End (Bottom-Left in RTL): Daisy Flower Accent */}
          <svg
            aria-hidden="true"
            viewBox="0 0 88 92"
            className="pointer-events-none absolute -bottom-3 -end-2 z-20 h-14 w-auto sm:-bottom-4 sm:-end-4 sm:h-20"
          >
            <path
              d="M 28,84 C 30,62 34,42 40,20"
              fill="none"
              stroke="#689154"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
            <ellipse
              cx="20"
              cy="44"
              rx="10"
              ry="4.5"
              transform="rotate(36 20 44)"
              fill="#8DB975"
              stroke="#557A43"
              strokeWidth="1.1"
            />
            <ellipse
              cx="56"
              cy="76"
              rx="11"
              ry="4.8"
              transform="rotate(-14 56 76)"
              fill="#97C47E"
              stroke="#557A43"
              strokeWidth="1.1"
            />
            <g transform="translate(34, 66)">
              <ellipse cx="0" cy="-9" rx="4.2" ry="7.5" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
              <ellipse cx="8.5" cy="-3" rx="4.2" ry="7.5" transform="rotate(72 8.5 -3)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
              <ellipse cx="5.5" cy="7.5" rx="4.2" ry="7.5" transform="rotate(144 5.5 7.5)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
              <ellipse cx="-5.5" cy="7.5" rx="4.2" ry="7.5" transform="rotate(216 -5.5 7.5)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
              <ellipse cx="-8.5" cy="-3" rx="4.2" ry="7.5" transform="rotate(288 -8.5 -3)" fill="#FFFDF9" stroke="#C5B5D8" strokeWidth="0.9" />
              <circle cx="0" cy="0" r="4.5" fill="#FFC928" stroke="#D99B0C" strokeWidth="1" />
            </g>
          </svg>

          {/* Bottom-Start (Bottom-Right in RTL): Yellow & Purple Wax Crayons */}
          <svg
            aria-hidden="true"
            viewBox="0 0 180 64"
            className="pointer-events-none absolute -bottom-5 start-1 z-20 h-10 w-auto sm:-bottom-6 sm:start-2 sm:h-14"
          >
            {/* Yellow Crayon */}
            <g transform="rotate(-16 68 30)">
              <path d="M 10,24 L 26,18 L 26,34 L 10,28 Z" fill="#F2B21B" stroke="#B67C06" strokeWidth="1.3" strokeLinejoin="round" />
              <rect x="26" y="18" width="90" height="16" rx="3" fill="#FFD13B" stroke="#B67C06" strokeWidth="1.3" />
              <rect x="38" y="18" width="7" height="16" fill="#E39B08" />
              <rect x="96" y="18" width="7" height="16" fill="#E39B08" />
            </g>
            {/* Purple Crayon */}
            <g transform="translate(50, 16) rotate(-14 68 30)">
              <path d="M 10,24 L 26,18 L 26,34 L 10,28 Z" fill="#7D3AD4" stroke="#4D1A94" strokeWidth="1.3" strokeLinejoin="round" />
              <rect x="26" y="18" width="88" height="16" rx="3" fill="#9E62EB" stroke="#4D1A94" strokeWidth="1.3" />
              <rect x="38" y="18" width="7" height="16" fill="#6827BC" />
              <rect x="94" y="18" width="7" height="16" fill="#6827BC" />
            </g>
          </svg>
        </div>
      </div>
    </section>
  );
}
