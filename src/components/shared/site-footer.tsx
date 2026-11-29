import Image from "next/image";
import { useLocale } from "next-intl";
import { Link } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/routing";
import { RAQEEM_WHATSAPP_BASE_URL } from "@/lib/brand";
import { WhatsAppIcon } from "./whatsapp-icon";

/**
 * Storybook-Last-Page Footer for Raqeem.
 * - Soft lavender backdrop with a wavy cloud-topped cream paper sheet and layered
 *   paper-to-purple bottom book edges.
 * - Purple ribbon bookmark at top-start, tiny yellow paper airplane with dotted path,
 *   and ribbon-tied books + crayons illustration at bottom-end.
 * - Desktop RTL order (Right -> Left): Brand -> Quick Links -> Help & WhatsApp CTA.
 * - Mobile vertical order: Brand -> Help & WhatsApp CTA -> Quick Links -> Legal & Copyright.
 * - WhatsApp CTA links directly to `https://wa.me/201038639918` with NO visible phone number line.
 */
export function SiteFooter() {
  const locale = useLocale() as Locale;
  const isAr = locale === "ar";

  return (
    <footer className="relative w-full overflow-hidden bg-gradient-to-b from-[#F3EAFF] via-[#EFE3FF] to-[#E6D4FC] pt-10 pb-8 sm:pt-14 sm:pb-10">
      {/* Subtle Paper Airplane + Dotted Flight Path Above the Book Page */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 74"
        className="pointer-events-none absolute top-2 left-1/2 z-20 h-11 w-[240px] -translate-x-1/2 sm:top-3 sm:h-14 sm:w-[340px]"
      >
        <path
          d="M 28,58 C 72,66 102,22 142,36 C 174,48 168,14 148,22 C 134,28 158,52 214,34 C 242,24 268,28 286,32"
          fill="none"
          stroke="#9B72CF"
          strokeWidth="2"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />
        <polygon
          points="278,24 328,12 300,44 294,31"
          fill="#FFC928"
          stroke="#C98A0C"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        <polygon points="294,31 328,12 292,38" fill="#F0AD16" />
      </svg>

      <div className="mx-auto max-w-[1160px] px-3 sm:px-6 lg:px-8">
        {/* Storybook Sheet Container with Layered Paper-to-Purple Bottom Edges */}
        <div className="relative">
          {/* Wavy Cloud-Like Top Paper Edge */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1200 64"
            preserveAspectRatio="none"
            className="block h-7 w-full sm:h-11"
          >
            <path
              d="M 0,64 L 0,44 C 24,18 76,6 132,12 C 178,16 212,34 252,32 C 296,12 356,10 408,28 C 452,42 486,38 524,26 C 566,12 634,12 676,26 C 714,38 748,42 792,28 C 844,10 904,12 948,32 C 988,34 1022,16 1068,12 C 1124,6 1176,18 1200,44 L 1200,64 Z"
              fill="#FFFBF3"
              stroke="#E6D5F4"
              strokeWidth="2"
            />
          </svg>

          {/* Main Creamy Book-Page Body */}
          <div className="relative -mt-[2px] rounded-b-[28px] border-x border-b border-[#E5D5F2] bg-gradient-to-b from-[#FFFBF3] via-[#FDF7EC] to-[#FAF1E4] px-5 pt-4 pb-8 shadow-[0_14px_30px_-10px_rgba(84,38,140,0.22)] sm:px-10 sm:pt-6 sm:pb-10 lg:px-14">
            {/* Purple Ribbon Bookmark Hanging at Top-Right Corner (RTL start) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-5 start-5 z-20 h-14 w-6 bg-gradient-to-b from-[#985AE0] via-[#7A35C6] to-[#5F22A4] shadow-md sm:-top-7 sm:start-8 sm:h-20 sm:w-7"
              style={{
                clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)",
              }}
            >
              <div className="mx-auto mt-1 h-[84%] w-[68%] border-x border-dashed border-white/40" />
            </div>

            {/* 3-Column Desktop / Reordered Mobile Grid */}
            <div className="relative z-10 grid grid-cols-1 items-center gap-8 text-center lg:grid-cols-3 lg:items-start lg:gap-0 lg:divide-x lg:divide-[#E5D4F6] rtl:lg:divide-x-reverse">
              {/* 1. Brand Column (Mobile: 1st, Desktop: Right) */}
              <div className="order-1 flex flex-col items-center gap-3 px-2 lg:px-8">
                <Link href="/" className="inline-flex items-center">
                  <Image
                    src="/images/logo-raqeem.png"
                    alt={isAr ? "شعار رقيم" : "Raqeem Logo"}
                    width={160}
                    height={48}
                    className="h-11 w-auto object-contain sm:h-12"
                  />
                </Link>
                <p className="max-w-[260px] text-[15px] leading-[1.8] font-extrabold text-[#43158C]">
                  {isAr
                    ? "في رقيم، كل كتاب يبدأ باسم، وكل حكاية لها بطل."
                    : "At Raqeem, every book begins with a name, and every story has a hero."}
                </p>
              </div>

              {/* 2. Quick Links Column (Mobile: 3rd, Desktop: Center) */}
              <div className="order-3 flex flex-col items-center gap-3 border-t border-[#EAE0F6] pt-6 lg:order-2 lg:border-t-0 lg:px-8 lg:pt-0">
                <div className="flex flex-col items-center">
                  <h3 className="text-[19px] font-black text-[#43158C]">
                    {isAr ? "روابط سريعة" : "Quick Links"}
                  </h3>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 10"
                    className="mt-1 h-2.5 w-24"
                  >
                    <path
                      d="M 4,6 C 36,3 84,3 116,6"
                      fill="none"
                      stroke="#FFC928"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <ul className="flex flex-col items-center gap-1.5 text-[15px] font-bold text-[#4B1D7C]">
                  <li>
                    <Link
                      href="/about"
                      className="inline-flex min-h-[36px] items-center px-2 transition-colors hover:text-[#6324C5]"
                    >
                      {isAr ? "عن رقيم" : "About Raqeem"}
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/works"
                      className="inline-flex min-h-[36px] items-center px-2 transition-colors hover:text-[#6324C5]"
                    >
                      {isAr ? "أعمالنا" : "Our Works"}
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/#pricing-section"
                      className="inline-flex min-h-[36px] items-center px-2 transition-colors hover:text-[#6324C5]"
                    >
                      {isAr ? "الباقات والأسعار" : "Packages & Pricing"}
                    </Link>
                  </li>
                  <li>
                    <Link
                      href="/track"
                      className="inline-flex min-h-[36px] items-center px-2 transition-colors hover:text-[#6324C5]"
                    >
                      {isAr ? "تتبّع طلبك" : "Track Your Order"}
                    </Link>
                  </li>
                </ul>
              </div>

              {/* 3. Help & WhatsApp CTA Column (Mobile: 2nd, Desktop: Left) */}
              <div className="order-2 flex flex-col items-center gap-3 border-t border-[#EAE0F6] pt-6 lg:order-3 lg:border-t-0 lg:px-8 lg:pt-0">
                <div className="flex flex-col items-center">
                  <h3 className="text-[19px] font-black text-[#43158C]">
                    {isAr ? "المساعدة والطلبات" : "Help & Orders"}
                  </h3>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 120 10"
                    className="mt-1 h-2.5 w-24"
                  >
                    <path
                      d="M 4,6 C 36,3 84,3 116,6"
                      fill="none"
                      stroke="#FFC928"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <p className="text-[14px] font-bold text-[#5A3487]">
                  {isAr
                    ? "فريق رقيم معاك خطوة بخطوة."
                    : "The Raqeem team is with you every step of the way."}
                </p>

                <a
                  href={RAQEEM_WHATSAPP_BASE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex min-h-[46px] items-center justify-center gap-2.5 rounded-full bg-[#16653E] px-6 py-2.5 text-[15px] font-extrabold text-white shadow-[0_10px_22px_-6px_rgba(22,101,62,0.5)] transition-all hover:-translate-y-0.5 hover:bg-[#125232] active:translate-y-0"
                >
                  <WhatsAppIcon className="h-5 w-5 shrink-0 text-white" />
                  <span>
                    {isAr ? "تواصل على واتساب" : "Chat on WhatsApp"}
                  </span>
                </a>
              </div>
            </div>

            {/* Ribbon-Tied Books & Crayons Illustration (Bottom-Left in RTL, with safe breathing room) */}
            <div
              aria-hidden="true"
              className="pointer-events-none mx-auto mt-6 flex justify-center lg:absolute lg:bottom-9 lg:end-4 lg:mt-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/footer-books-crayons.png"
                alt=""
                width={150}
                height={125}
                className="h-auto w-[112px] object-contain opacity-95 sm:w-[128px] lg:w-[138px]"
              />
            </div>

            {/* Bottom Legal & Copyright Row */}
            <div className="relative z-10 mt-6 flex flex-col items-center justify-between gap-3 border-t border-[#DFCCF2] pt-5 text-[13px] font-bold text-[#5A3487] sm:flex-row lg:mt-10 lg:pe-36">
              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/privacy"
                  className="inline-flex min-h-[34px] items-center transition-colors hover:text-[#6324C5]"
                >
                  {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
                </Link>
                <span aria-hidden="true" className="text-[#C7B0E8]">
                  |
                </span>
                <Link
                  href="/terms"
                  className="inline-flex min-h-[34px] items-center transition-colors hover:text-[#6324C5]"
                >
                  {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
                </Link>
              </div>

              <p className="text-center font-bold text-[#625B75]">
                {isAr
                  ? "جميع الحقوق محفوظة لرقيم"
                  : "All rights reserved to Raqeem"}
              </p>
            </div>
          </div>

          {/* Layered Thin Paper-to-Purple Bottom Book Edges */}
          <div
            aria-hidden="true"
            className="mx-3 -mt-2 h-3 rounded-b-[22px] border-x border-b border-[#DCC7EE] bg-gradient-to-b from-[#F2E5F8] to-[#DFC6F2]"
          />
          <div
            aria-hidden="true"
            className="mx-6 -mt-1.5 h-3 rounded-b-[20px] border-x border-b border-[#B98EE6] bg-gradient-to-b from-[#C7A1EE] to-[#9864D8] shadow-[0_8px_20px_-4px_rgba(99,36,197,0.35)]"
          />
        </div>
      </div>
    </footer>
  );
}
