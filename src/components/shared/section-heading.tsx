import { cn } from "@/lib/utils";

export interface SectionHeadingProps {
  title: string;
  subtitle?: string | null;
  id?: string;
  /**
   * Show Raqeem's signature hand-drawn yellow crayon underline & gentle side rays.
   * Defaults to true.
   */
  showDecoration?: boolean;
  className?: string;
}

/**
 * Unified Homepage & Landing Section Heading for Raqeem | رقيم.
 *
 * Enforces consistent typography (`clamp(26px, 3.2vw, 40px)`, weight 800,
 * `--section-heading-color` #40105F), centered alignment, optional subtitle
 * (renders zero extra space when omitted), and Raqeem's signature yellow
 * hand-drawn underline decoration in both Arabic (RTL) and English (LTR).
 */
export function SectionHeading({
  title,
  subtitle,
  id,
  showDecoration = true,
  className,
}: SectionHeadingProps) {
  const cleanSubtitle = subtitle?.trim() ? subtitle.trim() : null;

  return (
    <div
      className={cn(
        "mx-auto mb-7 flex max-w-2xl flex-col items-center text-center sm:mb-9 lg:mb-11",
        className,
      )}
    >
      <div className="flex items-center justify-center gap-2.5 sm:gap-3">
        {showDecoration && (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 28"
            className="hidden h-6 w-5 shrink-0 sm:block"
          >
            <line
              x1="4"
              y1="6"
              x2="18"
              y2="11"
              stroke="var(--section-accent-yellow, #FFC52F)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="2"
              y1="14"
              x2="16"
              y2="15"
              stroke="var(--section-accent-yellow, #FFC52F)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="6"
              y1="22"
              x2="18"
              y2="19"
              stroke="var(--section-accent-yellow, #FFC52F)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        )}

        <h2
          id={id}
          className="text-[clamp(26px,3.2vw,40px)] leading-[1.3] font-extrabold tracking-tight text-[var(--section-heading-color,#40105F)]"
        >
          {title}
        </h2>

        {showDecoration && (
          <svg
            aria-hidden="true"
            viewBox="0 0 24 28"
            className="hidden h-6 w-5 shrink-0 -scale-x-100 sm:block"
          >
            <line
              x1="4"
              y1="6"
              x2="18"
              y2="11"
              stroke="var(--section-accent-yellow, #FFC52F)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="2"
              y1="14"
              x2="16"
              y2="15"
              stroke="var(--section-accent-yellow, #FFC52F)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="6"
              y1="22"
              x2="18"
              y2="19"
              stroke="var(--section-accent-yellow, #FFC52F)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        )}
      </div>

      {showDecoration && (
        <svg
          aria-hidden="true"
          viewBox="0 0 240 16"
          className="mt-2 h-3.5 w-44 sm:w-56"
        >
          <path
            d="M 6,11 C 68,5 162,4 234,9"
            fill="none"
            stroke="var(--section-accent-yellow, #FFC52F)"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
        </svg>
      )}

      {cleanSubtitle && (
        <p className="mt-3 max-w-xl text-[14.5px] leading-[1.7] font-semibold text-[var(--section-body-color,#675575)] sm:text-[17px]">
          {cleanSubtitle}
        </p>
      )}
    </div>
  );
}
