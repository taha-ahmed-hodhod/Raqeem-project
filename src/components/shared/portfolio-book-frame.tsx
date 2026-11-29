import { cn } from "@/lib/utils";

interface BookCoverFrameProps {
  imageUrl: string;
  alt: string;
  /** Optional index (kept for API compatibility). */
  accentIndex?: number;
  className?: string;
}

/**
 * Reusable vertical A4 (210:297) printed children's coloring book frame.
 * - Strict `aspect-ratio: 210 / 297` is applied ONLY to the front cover face itself.
 * - Cloth spine, ivory paper-page layers (side & bottom), and shelf contact shadow
 *   live outside the cover image container so 100% of the uploaded A4 artwork
 *   renders cleanly with `object-contain` (zero cropping of titles or corner art).
 */
export function BookCoverFrame({
  imageUrl,
  alt,
  className,
}: BookCoverFrameProps) {
  return (
    <div
      className={cn(
        "group/book relative mx-auto inline-flex w-full max-w-[205px] flex-col items-center select-none sm:max-w-[220px]",
        className,
      )}
    >
      {/* Slight natural standing angle on the shelf (straightens gently on hover) */}
      <div className="relative flex w-full -rotate-[1.2deg] items-stretch transition-transform duration-300 group-hover/book:rotate-0 group-hover/book:-translate-y-1 motion-reduce:rotate-0 motion-reduce:transition-none">
        {/* Separate Cloth Spine (outside the 210:297 cover image area) */}
        <div
          aria-hidden="true"
          className="relative z-10 w-[10px] shrink-0 rounded-s-[6px] border-y border-s border-[#7B4DB8] bg-gradient-to-r from-[#8E62CC] via-[#A47AE0] to-[#7C4FB8] shadow-[inset_-2px_0_4px_rgba(42,16,80,0.28)] sm:w-[12px]"
        >
          {/* Subtle vertical cloth weave highlight */}
          <div className="absolute inset-y-1 left-[2px] w-[2px] rounded-full bg-white/25" />
        </div>

        {/* Cover Face + Outer Ivory Page Block */}
        <div className="relative flex flex-1 flex-col">
          <div className="relative flex items-stretch">
            {/* Exact A4 Vertical Front Cover Face (210:297) — zero cropping via object-contain */}
            <div
              className="relative z-10 w-full overflow-hidden rounded-e-[5px] border border-[#E5D7C6] bg-[#FAF6EE] shadow-[0_8px_18px_-6px_rgba(36,23,71,0.26)]"
              style={{ aspectRatio: "210 / 297" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt={alt}
                loading="lazy"
                className="h-full w-full object-contain"
              />
              {/* Subtle hinge crease along spine edge (zero cropping) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-0 w-[6px] bg-gradient-to-r from-black/14 to-transparent"
              />
            </div>

            {/* Separate Side Ivory Paper Layers (outside cover face) */}
            <div
              aria-hidden="true"
              className="my-[3px] w-[5px] shrink-0 rounded-e-[4px] border-y border-e border-[#D9C8AE] bg-gradient-to-r from-[#EFE5D4] via-[#FAF5EA] to-[#E5D7BF]"
            />
          </div>

          {/* Separate Bottom Ivory Paper Layers (outside cover face) */}
          <div
            aria-hidden="true"
            className="me-[2px] -mt-[1px] h-[5px] rounded-b-[4px] border-x border-b border-[#D9C8AE] bg-gradient-to-b from-[#FAF5EA] via-[#EFE5D4] to-[#E3D4BA]"
          />
        </div>
      </div>

      {/* Subtle Grounded Contact Shadow Resting Directly on the Honey-Wood Shelf */}
      <div
        aria-hidden="true"
        className="mx-auto -mt-[2px] h-[6px] w-[92%] rounded-full bg-[#4B290A]/32 blur-[3px]"
      />
    </div>
  );
}

/**
 * Reusable warm honey-wood bookshelf plank (used inside each library arch & on /works).
 */
export function WoodenShelfPlank({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative w-full", className)}>
      {/* Top horizontal honey-wood surface */}
      <div className="mx-0.5 h-[7px] rounded-t-[4px] bg-gradient-to-b from-[#FCE3B8] to-[#F1BE7B] shadow-[inset_0_1px_0_rgba(255,255,255,0.75)]" />
      {/* Thin front bevel edge with soft shadow cast on plaque below */}
      <div className="relative z-10 h-[11px] w-full rounded-b-[5px] bg-gradient-to-b from-[#E5A356] via-[#D58C3E] to-[#BE752B] shadow-[0_8px_14px_-4px_rgba(92,48,14,0.34)]" />
    </div>
  );
}
