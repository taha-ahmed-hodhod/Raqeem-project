"use client";

import { useCallback, useRef, useState } from "react";
import { useLocale } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/routing";
import type { PortfolioShowcaseItem } from "@/features/portfolio/portfolio-data";
import { BookCoverFrame, WoodenShelfPlank } from "./portfolio-book-frame";
import { PortfolioCaseStudyModal } from "./portfolio-case-study-modal";
import { cn } from "@/lib/utils";

interface PortfolioBookshelfSectionProps {
  items: PortfolioShowcaseItem[];
}

/**
 * Pastel alcove backgrounds from Right -> Left in RTL:
 * 0: Mint Green, 1: Soft Blush Pink, 2: Warm Butter Yellow
 */
const ARCH_ALCOVE_THEMES = [
  "bg-gradient-to-b from-[#BDDDB9] via-[#D4EDD0] to-[#E6F4E2]",
  "bg-gradient-to-b from-[#F5B9CC] via-[#FBD0DF] to-[#FDE4ED]",
  "bg-gradient-to-b from-[#F8D882] via-[#FCE6A9] to-[#FEF3CF]",
] as const;

export function LibraryArchUnit({
  item,
  alcoveIndex,
  isAr,
  onOpen,
  isCenterArch = false,
}: {
  item: PortfolioShowcaseItem;
  alcoveIndex: number;
  isAr: boolean;
  onOpen: (item: PortfolioShowcaseItem, el: HTMLElement | null) => void;
  isCenterArch?: boolean;
}) {
  const title = isAr ? item.titleAr : item.titleEn;
  const summary = isAr ? item.shortSummaryAr : item.shortSummaryEn;
  const alcoveBg =
    ARCH_ALCOVE_THEMES[alcoveIndex % ARCH_ALCOVE_THEMES.length] ??
    ARCH_ALCOVE_THEMES[0];

  return (
    <div className="relative flex h-full flex-col">
      {/* Carved Lavender Double-Trimmed Arch Niche */}
      <div className="relative flex flex-col items-center rounded-t-[130px] border-[3px] border-[#B68CE8] bg-gradient-to-b from-[#D7C0F5] to-[#C9ACED] p-[5px] shadow-[inset_0_2px_8px_rgba(88,42,148,0.18)]">
        {/* Small Golden Crest on Top of Center Arch */}
        {isCenterArch && (
          <svg
            aria-hidden="true"
            viewBox="0 0 48 24"
            className="pointer-events-none absolute -top-3 left-1/2 z-20 h-6 w-12 -translate-x-1/2 drop-shadow-xs"
          >
            <path
              d="M24 2 C27 9 27 16 24 21 C21 16 21 9 24 2 Z"
              fill="#F7C948"
              stroke="#C98D12"
              strokeWidth="1"
            />
            <path
              d="M24 20 C17 16 11 11 7 12 C10 18 17 21 24 20 Z"
              fill="#FFE07D"
              stroke="#C98D12"
              strokeWidth="1"
            />
            <path
              d="M24 20 C31 16 37 11 41 12 C38 18 31 21 24 20 Z"
              fill="#FFE07D"
              stroke="#C98D12"
              strokeWidth="1"
            />
          </svg>
        )}

        {/* Inner Pastel Arch Alcove holding the vertical A4 Book */}
        <div
          className={cn(
            "relative flex w-full flex-col items-center justify-end rounded-t-[122px] border border-[#AA82DF]/60 px-4 pt-9 pb-2 shadow-[inset_0_10px_22px_rgba(74,40,122,0.14)] sm:px-6 sm:pt-11",
            alcoveBg,
          )}
        >
          <button
            type="button"
            onClick={(e) => onOpen(item, e.currentTarget)}
            aria-label={isAr ? `افتح قصة ${title}` : `Open story ${title}`}
            className="w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:ring-offset-2"
          >
            <BookCoverFrame imageUrl={item.originalPhotoUrl} alt={title} />
          </button>
        </div>
      </div>

      {/* Honey-Wood Shelf Aligned Across All Arches */}
      <WoodenShelfPlank className="-mt-[3px] z-10" />

      {/* Creamy Story Plaque Underneath the Shelf */}
      <div className="relative -mt-[2px] flex flex-1 flex-col items-center justify-between gap-2.5 rounded-b-2xl border-x border-b border-[#E5D6BF] bg-gradient-to-b from-[#FFFDF7] to-[#FAF2E3] px-4 pt-4 pb-4 text-center shadow-[0_6px_14px_-6px_rgba(74,40,122,0.18)]">
        <div className="flex flex-col items-center gap-1.5">
          <h3 className="text-[19px] leading-[1.35] font-black text-[#43158C] lg:text-[21px]">
            {title}
          </h3>
          {summary && (
            <div className="flex items-center justify-center gap-2">
              <span
                aria-hidden="true"
                className="hidden h-px w-5 bg-[#C5A8EA] sm:inline-block"
              />
              <p className="line-clamp-2 max-w-[210px] text-[13px] leading-[1.6] font-bold text-[#625B75]">
                {summary}
              </p>
              <span
                aria-hidden="true"
                className="hidden h-px w-5 bg-[#C5A8EA] sm:inline-block"
              />
            </div>
          )}
        </div>

        {/* Bottom-Aligned "اقرأ القصة" Link + Open Book Icon */}
        <button
          type="button"
          onClick={(e) => onOpen(item, e.currentTarget)}
          className="mt-auto inline-flex min-h-[38px] cursor-pointer items-center gap-2 text-[15px] font-extrabold text-[#5A1CA8] transition-colors hover:text-[#3B126E]"
        >
          <span className="border-b-2 border-[#6324C5]/70 pb-0.5">
            {isAr ? "اقرأ القصة" : "Read Story"}
          </span>
          <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function PortfolioBookshelfSection({
  items,
}: PortfolioBookshelfSectionProps) {
  const locale = useLocale() as Locale;
  const isAr = locale === "ar";

  const [activeIndex, setActiveIndex] = useState(0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedItem, setSelectedItem] =
    useState<PortfolioShowcaseItem | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const count = items.length;
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;

  const navigateTo = useCallback(
    (nextIdx: number) => {
      if (count <= 1) return;
      const clamped = Math.max(0, Math.min(count - 1, nextIdx));
      setActiveIndex(clamped);
    },
    [count],
  );

  const canGoPrev = safeIndex > 0;
  const canGoNext = safeIndex < count - 1;

  const goNext = useCallback(() => {
    if (safeIndex >= count - 1) return;
    navigateTo(safeIndex + 1);
  }, [count, navigateTo, safeIndex]);

  const goPrev = useCallback(() => {
    if (safeIndex <= 0) return;
    navigateTo(safeIndex - 1);
  }, [navigateTo, safeIndex]);

  const openItem = useCallback(
    (item: PortfolioShowcaseItem, el: HTMLElement | null) => {
      triggerRef.current = el;
      setSelectedItem(item);
    },
    [],
  );

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (count <= 1) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    setIsDragging(true);
    setDragOffsetPx(0);
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    if (count <= 1 || touchStartXRef.current === null) return;
    const currentX = e.touches[0]?.clientX;
    if (typeof currentX !== "number") return;
    const rawDelta = currentX - touchStartXRef.current;
    const damped = Math.max(-72, Math.min(72, rawDelta * 0.45));
    setDragOffsetPx(damped);
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if (count <= 1) return;
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartXRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);

    if (startX !== null && endX !== null) {
      const deltaX = endX - startX;
      if (Math.abs(deltaX) > 40) {
        if (isAr) {
          if (deltaX > 0) goNext();
          else goPrev();
        } else {
          if (deltaX < 0) goNext();
          else goPrev();
        }
      }
    }
  }

  if (count === 0) {
    return null;
  }

  const desktopGridClass =
    count === 1
      ? "md:grid-cols-1 max-w-sm"
      : count === 2
        ? "md:grid-cols-2 max-w-3xl"
        : "md:grid-cols-3 max-w-6xl";

  return (
    <div className="relative flex w-full flex-col items-center overflow-hidden">
      {/* Decorative Paper Clouds & Paper Airplane with Dotted Trail (purely decorative, clipped cleanly) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 68"
        className="pointer-events-none absolute top-0 start-0 hidden h-14 w-auto opacity-85 sm:block"
      >
        <path
          d="M 16,52 C 6,52 2,42 10,36 C 8,24 22,16 34,24 C 44,12 66,14 72,28 C 84,26 92,38 84,48 C 80,52 72,52 64,52 Z"
          fill="#FAF6FF"
          stroke="#E4D4F7"
          strokeWidth="1.5"
        />
        <path
          d="M 88,42 C 110,56 128,24 148,38 C 160,46 170,38 176,30"
          fill="none"
          stroke="#A47AE0"
          strokeWidth="2"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 160 70"
        className="pointer-events-none absolute top-0 end-0 hidden h-14 w-auto opacity-90 sm:block"
      >
        <path
          d="M 10,48 C 36,60 66,22 96,34"
          fill="none"
          stroke="#A47AE0"
          strokeWidth="2"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
        {/* Tiny Golden Paper Airplane */}
        <polygon
          points="92,28 134,14 112,44 106,33"
          fill="#FFC928"
          stroke="#D69908"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon points="106,33 134,14 104,40" fill="#F2B21B" />
      </svg>

      {/* Section Heading: "أبطال من عالم رقيم" + Organic Golden Crayon Underline */}
      <div className="relative z-10 mb-8 flex flex-col items-center text-center sm:mb-10">
        <div className="flex items-center justify-center gap-3">
          {/* Tiny yellow rays on start */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 28"
            className="h-6 w-5 shrink-0"
          >
            <line
              x1="4"
              y1="6"
              x2="18"
              y2="11"
              stroke="#FFC928"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="2"
              y1="14"
              x2="16"
              y2="15"
              stroke="#FFC928"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="6"
              y1="22"
              x2="18"
              y2="19"
              stroke="#FFC928"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>

          <h2 className="text-[28px] leading-[1.3] font-black text-[#43158C] sm:text-[38px] lg:text-[42px]">
            {isAr ? "أبطال من عالم رقيم" : "Heroes from Raqeem's World"}
          </h2>

          {/* Tiny yellow rays on end */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 28"
            className="h-6 w-5 shrink-0 -scale-x-100"
          >
            <line
              x1="4"
              y1="6"
              x2="18"
              y2="11"
              stroke="#FFC928"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="2"
              y1="14"
              x2="16"
              y2="15"
              stroke="#FFC928"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="6"
              y1="22"
              x2="18"
              y2="19"
              stroke="#FFC928"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Organic Hand-Drawn Yellow Crayon Underline */}
        <svg
          aria-hidden="true"
          viewBox="0 0 240 16"
          className="mt-1.5 h-3.5 w-48 sm:w-60"
        >
          <path
            d="M 6,11 C 68,5 162,4 234,9"
            fill="none"
            stroke="#FFC928"
            strokeWidth="6.5"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* ================= DESKTOP: Connected 3-Arch Carved Lavender Storybook Library ================= */}
      <div className={cn("hidden w-full md:block", desktopGridClass)}>
        <div className="relative rounded-[28px] border-[3px] border-[#B68CE8] bg-gradient-to-b from-[#E5D4FA] via-[#DCC5F7] to-[#D1B5F4] p-4 shadow-[0_22px_48px_-14px_rgba(88,42,148,0.28)] ring-2 ring-inset ring-white/50 lg:p-5">
          <div
            className={cn(
              "grid items-stretch gap-4 lg:gap-5",
              count === 1
                ? "grid-cols-1"
                : count === 2
                  ? "grid-cols-2"
                  : "grid-cols-3",
            )}
          >
            {items.map((item, idx) => (
              <LibraryArchUnit
                key={item.id}
                item={item}
                alcoveIndex={idx}
                isAr={isAr}
                onOpen={openItem}
                isCenterArch={count === 3 ? idx === 1 : idx === 0}
              />
            ))}
          </div>

          {/* Bottom Library Base Molding */}
          <div
            aria-hidden="true"
            className="mt-4 h-3 w-full rounded-full bg-gradient-to-b from-[#CAAAF0] to-[#B68EE6] shadow-inner"
          />
        </div>
      </div>

      {/* ================= MOBILE: Full-Width Works-Style Arch Card + Smooth RTL/LTR Slide ================= */}
      <div
        className="flex w-full max-w-full flex-col items-center overflow-hidden touch-pan-y md:hidden"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={() => {
          touchStartXRef.current = null;
          setIsDragging(false);
          setDragOffsetPx(0);
        }}
      >
        {/* Sliding Track: each arch matches /works mobile card width (max-w-[330px]) and glides in native RTL/LTR order */}
        <div className="relative w-full overflow-hidden py-2">
          <div
            dir={isAr ? "rtl" : "ltr"}
            className="flex items-stretch"
            style={{
              transform: `translate3d(calc(${isAr ? safeIndex * 100 : -safeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
              transition: isDragging
                ? "none"
                : "transform 350ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {items.map((item, idx) => (
              <div
                key={item.id}
                dir={isAr ? "rtl" : "ltr"}
                className="flex w-full shrink-0 justify-center px-1"
              >
                <div className="w-full max-w-[330px] rounded-[24px] border-[3px] border-[#B68CE8] bg-gradient-to-b from-[#E5D4FA] via-[#DCC5F7] to-[#D1B5F4] p-3 shadow-[0_16px_32px_-10px_rgba(88,42,148,0.24)]">
                  <LibraryArchUnit
                    item={item}
                    alcoveIndex={idx}
                    isAr={isAr}
                    onOpen={openItem}
                    isCenterArch
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Circular Prev/Next Arrows + Pagination Dots (hidden when <= 1 book) */}
        {count > 1 && (
          <div className="mt-4 flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={goPrev}
              disabled={!canGoPrev}
              aria-label={isAr ? "الكتاب السابق" : "Previous book"}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#6324C5] text-white shadow-[0_6px_16px_-4px_rgba(99,36,197,0.48)] transition-all hover:scale-105 hover:bg-[#541CA9] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none disabled:hover:scale-100 disabled:hover:bg-[#6324C5]"
            >
              {isAr ? (
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <div
              className="flex items-center justify-center gap-2.5"
              role="tablist"
              aria-label={isAr ? "تنقل بين الأعمال" : "Browse works"}
            >
              {items.map((item, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => navigateTo(idx)}
                    aria-label={
                      isAr ? `عرض ${item.titleAr}` : `View ${item.titleEn}`
                    }
                    className={cn(
                      "h-2.5 w-2.5 cursor-pointer rounded-full transition-all duration-300",
                      isActive
                        ? "scale-125 bg-[#6324C5]"
                        : "bg-[#C7B0EA] hover:bg-[#A685DF]",
                    )}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={goNext}
              disabled={!canGoNext}
              aria-label={isAr ? "الكتاب التالي" : "Next book"}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-[#6324C5] text-white shadow-[0_6px_16px_-4px_rgba(99,36,197,0.48)] transition-all hover:scale-105 hover:bg-[#541CA9] active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none disabled:hover:scale-100 disabled:hover:bg-[#6324C5]"
            >
              {isAr ? (
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Centered CTA: "المزيد من الأعمال" + Left Arrow -> /works */}
      <div className="mt-7 flex justify-center sm:mt-9">
        <Link
          href="/works"
          className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-[#6C1EA6] to-[#4E117C] px-9 py-3 text-[16px] font-extrabold text-white shadow-[0_12px_28px_-6px_rgba(99,36,197,0.48)] transition-all hover:-translate-y-0.5 hover:from-[#7722B5] hover:to-[#5A158E] active:translate-y-0"
        >
          <span>{isAr ? "المزيد من الأعمال" : "More Works"}</span>
          {isAr ? (
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
        </Link>
      </div>

      {/* Open-Book Details Modal (connected to exact same A4 cover image & gallery) */}
      <PortfolioCaseStudyModal
        item={selectedItem}
        isAr={isAr}
        onClose={() => setSelectedItem(null)}
        restoreFocusRef={triggerRef}
      />
    </div>
  );
}
