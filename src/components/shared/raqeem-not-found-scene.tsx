import Link from "next/link";
import { BookOpen, Home } from "lucide-react";
import type { Locale } from "@/lib/i18n/routing";

export interface RaqeemNotFoundSceneProps {
  locale: Locale;
  /**
   * When rendered inside `[locale]/layout.tsx`, covers the viewport cleanly so the 404
   * experience stays a standalone fullscreen storybook screen without Navbar/Footer clutter.
   */
  standaloneOverlay?: boolean;
}

const COPY: Record<
  Locale,
  {
    title: string;
    description: string;
    homeCta: string;
    booksCta: string;
    logoAlt: string;
    illustrationAlt: string;
  }
> = {
  ar: {
    title: "الصفحة غير موجودة",
    description:
      "عذرًا، لا يمكننا العثور على الصفحة التي تبحث عنها. ربما تم نقلها أو حذفها أو أن الرابط غير صحيح.",
    homeCta: "العودة إلى الصفحة الرئيسية",
    booksCta: "تصفح كتبنا",
    logoAlt: "شعار رقيم — العودة إلى الصفحة الرئيسية",
    illustrationAlt:
      "طفل فضولي وقطة صغيرة ينظران إلى كتاب قصص مفتوح من عالم رقيم",
  },
  en: {
    title: "Page Not Found",
    description:
      "Sorry, we couldn't find the page you're looking for. It may have been moved, deleted, or the link may be incorrect.",
    homeCta: "Back to Home",
    booksCta: "Explore Our Books",
    logoAlt: "Raqeem Logo — Back to Home",
    illustrationAlt:
      "A curious child and a little cat looking at an open storybook from the world of Raqeem",
  },
};

export function RaqeemNotFoundScene({
  locale,
  standaloneOverlay = false,
}: RaqeemNotFoundSceneProps) {
  const isAr = locale === "ar";
  const dir = isAr ? "rtl" : "ltr";
  const t = COPY[locale];
  const homeHref = `/${locale}`;
  const worksHref = `/${locale}/works`;

  return (
    <div
      dir={dir}
      lang={locale}
      className={`${
        standaloneOverlay
          ? "fixed inset-0 z-[100] overflow-y-auto overflow-x-clip"
          : "relative overflow-x-clip"
      } flex min-h-dvh w-full flex-col justify-between bg-gradient-to-b from-[#F5EEFF] via-[#FAF7FF] to-[#EFE5FF] text-[#241747]`}
    >
      {/* Subtle storybook paper glow & background decorative clouds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* Top-left soft white cloud */}
        <svg
          viewBox="0 0 260 100"
          className="raqeem-404-cloud absolute top-8 left-4 hidden w-44 opacity-80 sm:block lg:w-60"
          fill="none"
        >
          <path
            d="M20 80 C10 80 4 72 8 63 C12 54 24 52 34 54 C42 36 64 26 86 30 C102 14 134 14 150 32 C172 26 198 38 202 58 C218 58 232 66 232 76 C232 84 222 86 210 86 L24 86 Z"
            fill="#FFFFFF"
          />
        </svg>

        {/* Top-right purple paper plane + dashed flight trail */}
        <svg
          viewBox="0 0 260 120"
          className="raqeem-404-plane absolute top-10 right-3 hidden w-44 sm:block lg:top-16 lg:right-10 lg:w-60"
          fill="none"
        >
          <path
            d="M12 106 C58 70 112 72 152 82 C186 90 208 62 224 44"
            stroke="#B496E6"
            strokeWidth="2.5"
            strokeDasharray="6 6"
            strokeLinecap="round"
          />
          <g transform="translate(212, 16) rotate(-14)">
            <path
              d="M2 18 L44 4 L28 38 L20 24 Z"
              fill="#EFE4FF"
              stroke="#6324C5"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M44 4 L18 22 L20 35 L26 26"
              fill="#D4BDF6"
              stroke="#6324C5"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        </svg>

        {/* Bottom lavender wave hill */}
        <svg
          viewBox="0 0 1440 160"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-24 w-full sm:h-32"
        >
          <path
            d="M0,72 C260,20 480,126 780,78 C1060,34 1260,82 1440,48 L1440,160 L0,160 Z"
            fill="#E8D8FC"
            opacity="0.72"
          />
        </svg>

        {/* Bottom-left & bottom-right soft lavender botanical leaves */}
        <svg
          viewBox="0 0 140 120"
          className="absolute bottom-0 left-0 h-20 w-24 opacity-85 sm:h-28 sm:w-32"
          fill="none"
        >
          <path
            d="M-6 122 C8 82 32 52 58 46 C50 76 32 104 6 122 Z"
            fill="#9B72DF"
          />
          <path
            d="M20 124 C44 92 78 76 112 80 C94 104 64 118 32 124 Z"
            fill="#B794EC"
          />
        </svg>
        <svg
          viewBox="0 0 140 120"
          className="absolute right-0 bottom-0 h-20 w-24 opacity-85 sm:h-28 sm:w-32"
          fill="none"
        >
          <path
            d="M146 122 C132 82 108 52 82 46 C90 76 108 104 134 122 Z"
            fill="#9B72DF"
          />
          <path
            d="M120 124 C96 92 62 76 28 80 C46 104 76 118 108 124 Z"
            fill="#B794EC"
          />
        </svg>
      </div>

      {/* ================= Top Official Raqeem Logo ================= */}
      <header className="raqeem-404-fade relative z-10 flex w-full items-center justify-center px-5 pt-[max(1.75rem,env(safe-area-inset-top))] pb-2">
        <Link
          href={homeHref}
          aria-label={t.logoAlt}
          className="inline-flex items-center justify-center rounded-2xl p-1.5 transition-transform duration-200 hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:outline-none"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo-raqeem.png"
            alt={t.logoAlt}
            width={160}
            height={52}
            className="h-11 w-auto object-contain sm:h-13"
          />
        </Link>
      </header>

      {/* ================= Main 2-Column Content (Mobile: Text -> Buttons -> Illustration) ================= */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1160px] flex-1 items-center px-5 py-6 sm:px-8 lg:py-10">
        <div className="grid w-full grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Text, 404 Badge & Navigation Buttons (Right in RTL Desktop, First on Mobile) */}
          <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-center">
            {/* Large 3D Purple 404 with Soft Cloud & Yellow Hand-Drawn Rays */}
            <div className="raqeem-404-scale relative inline-flex items-center justify-center px-8 py-3">
              {/* Soft lavender cloud backdrop behind 404 */}
              <svg
                aria-hidden="true"
                viewBox="0 0 340 160"
                className="pointer-events-none absolute inset-0 h-full w-full scale-110"
              >
                <path
                  d="M46 132 C22 132 10 112 20 92 C28 76 46 72 60 74 C72 42 106 20 144 26 C168 6 214 8 236 32 C268 24 304 44 310 76 C328 80 336 98 328 114 C322 126 308 132 292 132 Z"
                  fill="#EAE0FA"
                  opacity="0.9"
                />
              </svg>

              {/* Left hand-drawn yellow rays */}
              <svg
                aria-hidden="true"
                viewBox="0 0 42 54"
                className="pointer-events-none absolute top-4 left-0 h-11 w-9 text-[#FFC928] sm:h-13 sm:w-11"
                fill="none"
                stroke="currentColor"
                strokeWidth="5.5"
                strokeLinecap="round"
              >
                <line x1="22" y1="8" x2="32" y2="20" />
                <line x1="8" y1="22" x2="24" y2="29" />
                <line x1="10" y1="42" x2="26" y2="39" />
              </svg>

              {/* Right hand-drawn yellow rays */}
              <svg
                aria-hidden="true"
                viewBox="0 0 42 54"
                className="pointer-events-none absolute top-6 right-0 h-10 w-8 text-[#FFC928] sm:h-12 sm:w-10"
                fill="none"
                stroke="currentColor"
                strokeWidth="5.5"
                strokeLinecap="round"
              >
                <line x1="20" y1="10" x2="10" y2="22" />
                <line x1="34" y1="26" x2="16" y2="32" />
                <line x1="30" y1="43" x2="16" y2="41" />
              </svg>

              {/* Soft 3D Rounded 404 */}
              <span
                dir="ltr"
                aria-hidden="true"
                className="relative z-10 select-none bg-gradient-to-b from-[#8A4AF3] via-[#6B28D9] to-[#4A148C] bg-clip-text font-black tracking-tight text-transparent"
                style={{
                  fontSize: "clamp(78px, 12vw, 134px)",
                  lineHeight: 0.95,
                  filter:
                    "drop-shadow(0 6px 0 rgba(74,20,140,0.22)) drop-shadow(0 14px 22px rgba(99,36,197,0.22))",
                }}
              >
                404
              </span>
            </div>

            {/* H1 Heading + Golden Hand-Drawn Underline */}
            <h1 className="raqeem-404-fade-up mt-3 text-[28px] leading-tight font-black text-[#241747] sm:text-[36px] lg:text-[42px]">
              <span className="relative inline-block pb-2">
                <span>{t.title}</span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 220 18"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute -bottom-0.5 left-0 h-3 w-full"
                >
                  <path
                    d="M 8,12 C 62,5 158,5 212,11"
                    fill="none"
                    stroke="#FFC928"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            {/* Clear Non-Technical Description */}
            <p className="raqeem-404-fade-up-delay mt-4 max-w-md text-[15px] leading-[1.8] font-bold text-[#625B75] sm:text-[17px]">
              {t.description}
            </p>

            {/* Primary & Secondary Navigation Buttons */}
            <div className="raqeem-404-fade-up-delay2 mt-7 flex w-full max-w-md flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Link
                href={homeHref}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-b from-[#7835E8] to-[#541CA9] px-6 py-3 text-sm font-extrabold text-white shadow-[0_12px_26px_-6px_rgba(99,36,197,0.45)] transition-all duration-200 hover:-translate-y-0.5 hover:from-[#8342EE] hover:to-[#6324C5] hover:shadow-[0_16px_30px_-6px_rgba(99,36,197,0.52)] focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:ring-offset-2 focus-visible:outline-none sm:text-[15px]"
              >
                <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.homeCta}</span>
              </Link>

              <Link
                href={worksHref}
                className="inline-flex min-h-[50px] flex-1 items-center justify-center gap-2 rounded-full border-2 border-[#CBB6F0] bg-white/85 px-6 py-3 text-sm font-extrabold text-[#43158C] shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6324C5] hover:bg-[#F3EAFF] focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:ring-offset-2 focus-visible:outline-none sm:text-[15px]"
              >
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.booksCta}</span>
              </Link>
            </div>
          </div>

          {/* Child, Cat & Open Storybook Illustration (Left in RTL Desktop, Bottom on Mobile) */}
          <div className="raqeem-404-art-enter relative flex items-center justify-center lg:col-span-6">
            <div className="relative mx-auto w-full max-w-[330px] pt-10 sm:max-w-[420px] lg:max-w-[480px]">
              {/* Soft lavender radial aura behind illustration */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-6 top-12 bottom-6 rounded-full bg-[#E5D4FA]/65 blur-2xl"
              />

              {/* Floating Question-Mark Thought Bubble */}
              <div
                aria-hidden="true"
                className="raqeem-404-float pointer-events-none absolute top-0 right-[24%] z-20 sm:right-[26%]"
              >
                <svg
                  viewBox="0 0 92 86"
                  className="h-16 w-16 drop-shadow-[0_6px_12px_rgba(99,36,197,0.16)] sm:h-20 sm:w-20"
                  fill="none"
                >
                  <path
                    d="M46 8 C66 8 82 21 82 38 C82 54 67 66 47 66 C41 66 36 65 31 63 L18 76 L23 58 C15 53 10 46 10 38 C10 21 26 8 46 8 Z"
                    fill="#FFFFFF"
                    stroke="#6B28D9"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                  <text
                    x="46"
                    y="49"
                    textAnchor="middle"
                    fill="#6324C5"
                    fontSize="36"
                    fontWeight="900"
                    fontFamily="Nunito Variable, Cairo Variable, sans-serif"
                  >
                    ?
                  </text>
                </svg>
              </div>

              {/* Twinkling Yellow Stars */}
              <svg
                aria-hidden="true"
                viewBox="0 0 28 28"
                className="raqeem-404-twinkle pointer-events-none absolute top-4 left-[18%] z-20 h-6 w-6 text-[#FFC928]"
                fill="currentColor"
              >
                <path d="M14 2 L17.3 9.8 L25.6 10.6 L19.3 16.1 L21.2 24.4 L14 20 L6.8 24.4 L8.7 16.1 L2.4 10.6 L10.7 9.8 Z" />
              </svg>
              <svg
                aria-hidden="true"
                viewBox="0 0 28 28"
                className="raqeem-404-twinkle-delay pointer-events-none absolute top-28 left-[4%] z-20 h-4 w-4 text-[#FFD659]"
                fill="currentColor"
              >
                <path d="M14 2 L17.3 9.8 L25.6 10.6 L19.3 16.1 L21.2 24.4 L14 20 L6.8 24.4 L8.7 16.1 L2.4 10.6 L10.7 9.8 Z" />
              </svg>

              {/* Main Extracted Transparent Illustration */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/not-found/child-cat-book.webp"
                alt={t.illustrationAlt}
                width={456}
                height={382}
                loading="eager"
                className="relative z-10 mx-auto h-auto w-full object-contain drop-shadow-[0_14px_26px_rgba(99,36,197,0.16)]"
              />
            </div>
          </div>
        </div>
      </main>

      {/* Safe-area bottom spacer */}
      <div
        aria-hidden="true"
        className="h-[max(1.25rem,env(safe-area-inset-bottom))] shrink-0"
      />
    </div>
  );
}
