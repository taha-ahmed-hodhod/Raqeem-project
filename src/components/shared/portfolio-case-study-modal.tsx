"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crown,
  Lightbulb,
  Sparkles,
  X,
} from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import {
  buildBookGalleryImages,
  type PortfolioShowcaseItem,
} from "@/features/portfolio/portfolio-data";
import { cn } from "@/lib/utils";

interface PortfolioCaseStudyModalProps {
  item: PortfolioShowcaseItem | null;
  isAr: boolean;
  onClose: () => void;
  restoreFocusRef?: RefObject<HTMLElement | null>;
}

type BookAnimPhase = "closed-origin" | "closed-center" | "opening" | "open" | "closing-cover" | "closing-return";

/**
 * Open-Book Details Modal shared between Homepage ("أبطال من عالم رقيم") and "/works" ("أعمالنا").
 * - Outer purple hardcover rim (deeper at bottom, gold corner accents, ribbon bookmark)
 *   -> 3 concentric ivory/beige paper page layers -> warm creamy 2-page spread with soft center spine crease.
 * - True ~800ms 3D Arabic book-opening animation: starts from the clicked book on the shelf,
 *   glides to center closed, then swings the left-side cover up toward the viewer and over to the right
 *   around the fixed center spine (revealing the story page underneath with dynamic shadow).
 * - Reverse close animation folds the cover shut and returns the book to the shelf.
 * - Respects `prefers-reduced-motion` with a calm fade transition.
 */
export function PortfolioCaseStudyModal({
  item,
  isAr,
  onClose,
  restoreFocusRef,
}: PortfolioCaseStudyModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const touchStartXRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);

  const gallery = useMemo(
    () => (item ? buildBookGalleryImages(item) : []),
    [item],
  );
  const galleryCount = gallery.length;

  // Always start at index 0 (the book's exact external cover) when a book opens
  const [slideState, setSlideState] = useState<{
    itemId: string;
    index: number;
  }>({ itemId: "", index: 0 });

  const activeIndex =
    item && slideState.itemId === item.id && slideState.index < galleryCount
      ? slideState.index
      : 0;

  // 3D book opening/closing state machine + origin shelf offset
  const [phase, setPhase] = useState<BookAnimPhase>("open");
  const [originDelta, setOriginDelta] = useState<{ x: number; y: number }>({
    x: 0,
    y: 40,
  });
  const [reducedMotion, setReducedMotion] = useState(false);

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const setActiveIndex = useCallback(
    (nextIndex: number) => {
      if (!item || galleryCount <= 1) return;
      const normalized =
        ((nextIndex % galleryCount) + galleryCount) % galleryCount;
      setSlideState({ itemId: item.id, index: normalized });
    },
    [item, galleryCount],
  );

  const goNext = useCallback(() => {
    setActiveIndex(activeIndex + 1);
  }, [activeIndex, setActiveIndex]);

  const goPrev = useCallback(() => {
    setActiveIndex(activeIndex - 1);
  }, [activeIndex, setActiveIndex]);

  const requestClose = useCallback(() => {
    clearTimers();
    if (reducedMotion || phase === "closing-cover" || phase === "closing-return") {
      onClose();
      return;
    }

    // Reverse animation: close the 3D cover first, then glide back toward shelf
    setPhase("closing-cover");
    const t1 = window.setTimeout(() => {
      setPhase("closing-return");
    }, 340);
    const t2 = window.setTimeout(() => {
      onClose();
    }, 560);
    timersRef.current.push(t1, t2);
  }, [clearTimers, onClose, phase, reducedMotion]);

  // Trigger 800ms 3D shelf-to-open-book animation whenever `item` opens
  useEffect(() => {
    if (!item) return;

    clearTimers();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const triggerEl = restoreFocusRef?.current;
    let nextOrigin = { x: 0, y: 48 };
    if (triggerEl && typeof window !== "undefined") {
      const rect = triggerEl.getBoundingClientRect();
      const dx = Math.round(
        rect.left + rect.width / 2 - window.innerWidth / 2,
      );
      const dy = Math.round(
        rect.top + rect.height / 2 - window.innerHeight / 2,
      );
      nextOrigin = {
        x: Math.max(-360, Math.min(360, dx)),
        y: Math.max(-260, Math.min(260, dy)),
      };
    }

    // Stage 1 (async frame): initialize origin & closed state without synchronous setState in effect
    const raf1 = window.requestAnimationFrame(() => {
      setReducedMotion(Boolean(prefersReduced));
      setOriginDelta(nextOrigin);

      if (prefersReduced) {
        setPhase("open");
        return;
      }

      setPhase("closed-origin");

      // Stage 2 (~16ms later): glide from shelf to center while still closed (180ms)
      const raf2 = window.requestAnimationFrame(() => {
        setPhase("closed-center");
      });
      timersRef.current.push(raf2);

      // Stage 3 (200ms -> 800ms = 600ms): swing the Arabic front cover open from left to right around center spine
      const tOpen = window.setTimeout(() => {
        setPhase("opening");
      }, 200);

      // Stage 4 (820ms): cover fully settled, hand off seamlessly to interactive open spread
      const tDone = window.setTimeout(() => {
        setPhase("open");
      }, 820);

      timersRef.current.push(tOpen, tDone);
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      clearTimers();
    };
  }, [item, restoreFocusRef, clearTimers]);

  // Background scroll lock, keyboard navigation (Escape + Arrow keys), focus management
  useEffect(() => {
    if (!item) return;

    const restoreEl = restoreFocusRef?.current;
    const savedScrollY = window.scrollY;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    requestAnimationFrame(() => {
      closeButtonRef.current?.focus({ preventScroll: true });
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        requestClose();
      } else if (galleryCount > 1 && event.key === "ArrowLeft") {
        if (isAr) goNext();
        else goPrev();
      } else if (galleryCount > 1 && event.key === "ArrowRight") {
        if (isAr) goPrev();
        else goNext();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      window.scrollTo?.({
        top: savedScrollY,
        behavior: "instant" as ScrollBehavior,
      });
      restoreEl?.focus({ preventScroll: true });
    };
  }, [
    item,
    requestClose,
    restoreFocusRef,
    galleryCount,
    isAr,
    goNext,
    goPrev,
  ]);

  if (!item || typeof document === "undefined") return null;

  const title = isAr ? item.titleAr : item.titleEn;
  const summary = isAr ? item.shortSummaryAr : item.shortSummaryEn;
  const interests = isAr ? item.storyInterestsAr : item.storyInterestsEn;
  const idea = isAr ? item.storyIdeaAr : item.storyIdeaEn;
  const hero = isAr ? item.storyHeroAr : item.storyHeroEn;

  const storySections = [
    interests
      ? {
          key: "interests",
          icon: BookOpen,
          iconColor: "text-[#B76B00]",
          title: isAr ? "اهتمامات بطل القصة" : "Hero's Interests",
          text: interests,
        }
      : null,
    idea
      ? {
          key: "idea",
          icon: Lightbulb,
          iconColor: "text-[#D98200]",
          title: isAr
            ? "إزاي حوّلنا اهتماماته لفكرة؟"
            : "How We Turned It Into a Story Idea",
          text: idea,
        }
      : null,
    hero
      ? {
          key: "hero",
          icon: Crown,
          iconColor: "text-[#B76B00]",
          title: isAr
            ? "إزاي بقى بطل الحكاية؟"
            : "How They Became the Story Hero",
          text: hero,
        }
      : null,
  ].filter((s): s is NonNullable<typeof s> => s !== null);

  const activeImageUrl = gallery[activeIndex] ?? item.originalPhotoUrl;

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (galleryCount <= 1) return;
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  }

  function handleTouchEnd(e: React.TouchEvent<HTMLDivElement>) {
    if (galleryCount <= 1) return;
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartXRef.current = null;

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

  // Compute container fly transform (from shelf -> center, and center -> shelf on close)
  const isAtOrigin = phase === "closed-origin" || phase === "closing-return";
  const isCoverClosed =
    phase === "closed-origin" ||
    phase === "closed-center" ||
    phase === "closing-cover" ||
    phase === "closing-return";
  const showAnimatedCoverLeaf = !reducedMotion && phase !== "open";

  const bookTransform = isAtOrigin
    ? `translate3d(${originDelta.x}px, ${originDelta.y}px, 0) scale(0.46)`
    : "translate3d(0, 0, 0) scale(1)";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="case-study-modal-title"
      className={cn(
        "fixed inset-0 z-[120] flex items-end justify-center bg-[#241747]/42 backdrop-blur-[3px] transition-opacity duration-300 sm:items-center sm:p-4 lg:p-6",
        isAtOrigin ? "opacity-0" : "opacity-100",
      )}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          requestClose();
        }
      }}
    >
      {/* 3D Perspective Stage */}
      <div
        className="relative w-full max-w-[980px]"
        style={{
          perspective: "1800px",
          transform: reducedMotion ? "none" : bookTransform,
          opacity: isAtOrigin && !reducedMotion ? 0.25 : 1,
          transition: reducedMotion
            ? "opacity 180ms ease-out"
            : phase === "closed-origin"
              ? "none"
              : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out",
        }}
      >
        {/* Soft Ground Shadow Beneath the Open Book */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 inset-x-6 h-8 rounded-full bg-[#2B124C]/35 blur-xl"
        />

        {/* ========== LAYER 1: Outer Purple Hardcover Shell (thinner at top, deeper at bottom) ========== */}
        <div className="relative flex max-h-[91dvh] w-full flex-col rounded-t-[24px] bg-gradient-to-b from-[#9E5CE4] via-[#833AC9] to-[#6322A6] px-[8px] pt-[6px] pb-[13px] shadow-[0_24px_54px_-14px_rgba(36,23,71,0.52)] sm:rounded-[24px] sm:px-[11px] sm:pt-[7px] sm:pb-[15px]">
          {/* Concentric Warm Gold Corner Protectors */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 hidden h-6 w-6 rounded-tl-[24px] border-t-[4px] border-l-[4px] border-[#E8B83B] sm:block"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0 hidden h-6 w-6 rounded-tr-[24px] border-t-[4px] border-r-[4px] border-[#E8B83B] sm:block"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 left-0 hidden h-6 w-6 rounded-bl-[24px] border-b-[4px] border-l-[4px] border-[#E8B83B] sm:block"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 right-0 hidden h-6 w-6 rounded-br-[24px] border-b-[4px] border-r-[4px] border-[#E8B83B] sm:block"
          />

          {/* Subtle Ribbon Bookmark Peeking Below Center Spine */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-[14px] left-[47%] z-0 hidden h-6 w-5 -translate-x-1/2 bg-gradient-to-b from-[#7B35C2] to-[#561C94] shadow-sm lg:block"
            style={{
              clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 74%, 0 100%)",
            }}
          />

          {/* ========== LAYER 2: Stacked Ivory & Beige Paper Page Edges (3 thin concentric steps) ========== */}
          <div className="flex min-h-0 flex-1 flex-col rounded-[18px] bg-[#DFCBB0] px-[3px] pt-[2px] pb-[4px] shadow-[0_4px_10px_rgba(48,22,82,0.32)]">
            <div className="flex min-h-0 flex-1 flex-col rounded-[16px] bg-[#EDE0CB] px-[3px] pt-[2px] pb-[3.5px] shadow-[inset_0_-1px_0_rgba(166,132,92,0.3)]">
              <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[14px] bg-[#F7EFE1] px-[2.5px] pt-[1.5px] pb-[3px]">
                {/* Always-Visible Close Button Above Content & Navbar */}
                <button
                  ref={closeButtonRef}
                  type="button"
                  onClick={requestClose}
                  aria-label={isAr ? "إغلاق النافذة" : "Close modal"}
                  className="absolute top-3 end-3 z-40 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E5D5BC] bg-[#FFFDF8]/95 text-[#43158C] shadow-sm transition-colors hover:bg-[#F3EAFF] hover:text-[#6324C5] sm:top-4 sm:end-4"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>

                {/* ========== LAYER 3: Inner Warm Creamy Book Spread ========== */}
                <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-[12px] bg-gradient-to-b from-[#FFFDF7] via-[#FDF8EE] to-[#F9F0E1] shadow-[inset_0_0_24px_rgba(176,140,94,0.14)] touch-pan-y lg:grid lg:grid-cols-2 lg:overflow-hidden">
                  {/* Center Book Spine Fold (strictly inside the paper spread, exact hinge axis!) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 z-20 hidden w-14 -translate-x-1/2 lg:block"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(162,128,88,0) 0%, rgba(162,128,88,0.12) 38%, rgba(114,82,48,0.24) 50%, rgba(162,128,88,0.12) 62%, rgba(162,128,88,0) 100%)",
                    }}
                  />

                  {/* Dynamic Shadow Cast on Left Story Page During Cover Swing */}
                  {showAnimatedCoverLeaf && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-1/2 bg-gradient-to-r from-[#2D144D]/35 via-[#2D144D]/18 to-transparent transition-opacity duration-[580ms] ease-out lg:block"
                      style={{
                        opacity: isCoverClosed ? 0.55 : 0,
                      }}
                    />
                  )}

                  {/* ==================== RIGHT PAGE (RTL Start / Top on Mobile): Cover & Gallery ==================== */}
                  <div className="flex flex-col items-center justify-center gap-4 border-b border-[#EFE3CF] p-5 pt-14 sm:p-6 sm:pt-14 lg:border-b-0 lg:p-8 lg:pt-8">
                    {/* Fixed-size A4 Vertical Viewer (210:297) — preserves all 4 corners & top/bottom text with object-contain */}
                    <div
                      onTouchStart={handleTouchStart}
                      onTouchEnd={handleTouchEnd}
                      className="relative flex w-full max-w-[270px] items-center justify-center overflow-hidden rounded-2xl border border-[#E7DAC4] bg-[#FAF4E8] p-2 shadow-[0_10px_24px_-10px_rgba(36,23,71,0.2)] sm:max-w-[300px]"
                      style={{ aspectRatio: "210 / 297" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        key={activeImageUrl}
                        src={activeImageUrl}
                        alt={
                          activeIndex === 0
                            ? title
                            : isAr
                              ? `${title} — صورة ${activeIndex + 1}`
                              : `${title} — image ${activeIndex + 1}`
                        }
                        className="h-full w-full rounded-xl object-contain transition-opacity duration-300"
                      />
                    </div>

                    {/* Horizontal Thumbnail Strip + Arrows (hidden when cover-only) */}
                    {galleryCount > 1 && (
                      <div className="flex w-full max-w-[420px] items-center justify-center gap-2 rounded-2xl border border-[#EFE4D2] bg-[#FAF5EB]/85 px-2.5 py-2">
                        <button
                          type="button"
                          onClick={goPrev}
                          aria-label={isAr ? "الصورة السابقة" : "Previous image"}
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E5D7F4] bg-white text-[#43158C] shadow-2xs transition-colors hover:bg-[#F3EAFF]"
                        >
                          {isAr ? (
                            <ChevronRight
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronLeft
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          )}
                        </button>

                        <div
                          className="flex items-center gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                          role="tablist"
                          aria-label={isAr ? "صور الكتاب" : "Book images"}
                        >
                          {gallery.map((imgUrl, idx) => {
                            const isSelected = idx === activeIndex;
                            return (
                              <button
                                key={`${imgUrl}-${idx}`}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                onClick={() => setActiveIndex(idx)}
                                aria-label={
                                  idx === 0
                                    ? isAr
                                      ? "غلاف الكتاب"
                                      : "Book cover"
                                    : isAr
                                      ? `صورة رقم ${idx + 1}`
                                      : `Image ${idx + 1}`
                                }
                                className={cn(
                                  "h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 bg-white p-0.5 transition-all sm:h-15 sm:w-15",
                                  isSelected
                                    ? "border-[#6324C5] ring-2 ring-[#6324C5]/25"
                                    : "border-[#E6D9C4] opacity-80 hover:opacity-100",
                                )}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={imgUrl}
                                  alt=""
                                  className="h-full w-full rounded-[8px] object-cover"
                                />
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={goNext}
                          aria-label={isAr ? "الصورة التالية" : "Next image"}
                          className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[#E5D7F4] bg-white text-[#43158C] shadow-2xs transition-colors hover:bg-[#F3EAFF]"
                        >
                          {isAr ? (
                            <ChevronLeft
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronRight
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ==================== LEFT PAGE (RTL End / Bottom on Mobile): Story & CTA ==================== */}
                  <div className="flex flex-col justify-between gap-6 p-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-7 lg:overflow-y-auto lg:p-9 lg:pt-11">
                    <div className="flex flex-col gap-5">
                      {/* Book Title + Short Golden Crayon Accent */}
                      <div className="flex flex-col items-center text-center">
                        <h3
                          id="case-study-modal-title"
                          className="text-2xl leading-snug font-black text-[#43158C] sm:text-[28px]"
                        >
                          {title}
                        </h3>
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 180 14"
                          className="mt-1 h-3 w-36"
                        >
                          <path
                            d="M 6,9 C 54,4 126,4 174,8"
                            fill="none"
                            stroke="#FFC928"
                            strokeWidth="5.5"
                            strokeLinecap="round"
                          />
                        </svg>
                        {summary && (
                          <p className="mt-2 max-w-md text-sm leading-relaxed font-bold text-[#625B75]">
                            {summary}
                          </p>
                        )}
                      </div>

                      {/* Dynamic Story Sections (only non-empty sections rendered) */}
                      {storySections.length > 0 && (
                        <div className="flex flex-col gap-4">
                          {storySections.map((sec, sIdx) => {
                            const SecIcon = sec.icon;
                            return (
                              <div key={sec.key} className="flex flex-col gap-3">
                                {sIdx > 0 && (
                                  <div
                                    aria-hidden="true"
                                    className="flex items-center justify-center gap-3 opacity-60"
                                  >
                                    <span className="h-px flex-1 bg-[#E5D7F4]" />
                                    <Sparkles className="h-3.5 w-3.5 text-[#9B6AE0]" />
                                    <span className="h-px flex-1 bg-[#E5D7F4]" />
                                  </div>
                                )}
                                <div className="flex flex-col gap-1.5 text-start">
                                  <div className="flex items-center gap-2">
                                    <SecIcon
                                      className={cn(
                                        "h-4 w-4 shrink-0",
                                        sec.iconColor,
                                      )}
                                      aria-hidden="true"
                                    />
                                    <h4 className="text-[16px] font-extrabold text-[#43158C]">
                                      {sec.title}
                                    </h4>
                                  </div>
                                  <p className="text-[14px] leading-[1.8] font-medium text-[#3D3156]">
                                    {sec.text}
                                  </p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Bottom CTA Pill Button */}
                    <div className="flex justify-center pt-2">
                      <Link
                        href="/order"
                        onClick={onClose}
                        className="inline-flex min-h-[48px] w-full max-w-xs items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#6C1EA6] to-[#4E117C] px-7 py-3 text-base font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(99,36,197,0.48)] transition-all hover:-translate-y-0.5 hover:from-[#7722B5] hover:to-[#5A158E]"
                      >
                        <BookOpen
                          className="h-4 w-4 shrink-0"
                          aria-hidden="true"
                        />
                        <span>
                          {isAr ? "اطلب كتابًا مشابهًا" : "Order a Similar Book"}
                        </span>
                      </Link>
                    </div>
                  </div>
                </div>

                {/* ========== 3D ARABIC FRONT COVER LEAF (swings from left of spine -> right around center hinge!) ========== */}
                {showAnimatedCoverLeaf && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-30"
                    style={{ perspective: "1800px" }}
                  >
                    <div
                      className="absolute inset-y-0 left-0 w-full lg:w-1/2"
                      style={{
                        transformStyle: "preserve-3d",
                        transformOrigin: "right center",
                        transform: isCoverClosed
                          ? "rotateY(0deg)"
                          : "rotateY(180deg)",
                        transition:
                          phase === "opening"
                            ? "transform 600ms cubic-bezier(0.22, 1, 0.36, 1)"
                            : phase === "closing-cover"
                              ? "transform 340ms cubic-bezier(0.4, 0, 0.2, 1)"
                              : "none",
                      }}
                    >
                      {/* Front Face of Closing/Opening Cover: Exact Same Vertical A4 Book Cover as Shelf */}
                      <div
                        className="absolute inset-0 flex items-center justify-center overflow-hidden rounded-[12px] border border-[#7C35C2] bg-gradient-to-br from-[#8D48D8] to-[#5B1F9C] p-4 shadow-[0_16px_32px_rgba(36,23,71,0.4)]"
                        style={{ backfaceVisibility: "hidden" }}
                      >
                        <div
                          className="relative h-full max-h-full max-w-full overflow-hidden rounded-lg bg-[#FAF6EE] shadow-inner"
                          style={{ aspectRatio: "210 / 297" }}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.originalPhotoUrl}
                            alt=""
                            className="h-full w-full object-contain"
                          />
                          {/* Subtle spine hinge highlight on right edge */}
                          <div className="pointer-events-none absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-black/20 to-transparent" />
                        </div>
                      </div>

                      {/* Inner Face of Cover (Warm Cream Paper visible past 90deg as cover swings right) */}
                      <div
                        className="absolute inset-0 rounded-[12px] border border-[#E6D6BE] bg-gradient-to-l from-[#F7EFE0] via-[#FFFDF7] to-[#F3E8D6] shadow-[inset_10px_0_20px_rgba(140,104,64,0.14)]"
                        style={{
                          backfaceVisibility: "hidden",
                          transform: "rotateY(180deg)",
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
