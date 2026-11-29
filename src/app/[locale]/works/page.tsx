import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { Sparkles } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import type { Locale } from "@/lib/i18n/routing";
import { getPublishedPortfolioItems } from "@/features/portfolio/portfolio-data";
import { PortfolioWorksGrid } from "@/components/shared/portfolio-works-grid";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isAr = (locale as Locale) === "ar";
  return {
    title: isAr ? "أعمالنا | رقيم" : "Our Works | Raqeem",
    description: isAr
      ? "تصفّح جميع كتب التلوين المخصصة التي صمّمها فريق رقيم لأبطالنا الصغار والكبار."
      : "Browse all personalized coloring books crafted by the Raqeem team.",
  };
}

export default async function WorksPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isAr = (locale as Locale) === "ar";

  const items = await getPublishedPortfolioItems();

  return (
    <div className="relative w-full overflow-hidden bg-gradient-to-b from-[#EFE3FF]/70 via-[#F8F5FF] to-[#F8F5FF]">
      <div className="relative mx-auto flex max-w-[1200px] flex-col gap-10 px-4 py-10 md:px-6 lg:px-10 lg:py-14">
        {/* Decorative Paper Clouds & Golden Paper Airplane */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 68"
          className="pointer-events-none absolute top-6 start-4 hidden h-14 w-auto opacity-85 sm:block"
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
          className="pointer-events-none absolute top-6 end-4 hidden h-14 w-auto opacity-90 sm:block"
        >
          <path
            d="M 10,48 C 36,60 66,22 96,34"
            fill="none"
            stroke="#A47AE0"
            strokeWidth="2"
            strokeDasharray="5 5"
            strokeLinecap="round"
          />
          <polygon
            points="92,28 134,14 112,44 106,33"
            fill="#FFC928"
            stroke="#D69908"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <polygon points="106,33 134,14 104,40" fill="#F2B21B" />
        </svg>

        <header className="relative z-10 mx-auto flex max-w-2xl flex-col items-center gap-2 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EAFF] px-4 py-1.5 text-xs font-extrabold text-[#6324C5]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isAr ? "أعمالنا" : "Our Works"}</span>
          </span>

          <div className="flex items-center justify-center gap-3">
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
            <h1 className="text-[30px] leading-[1.3] font-black text-[#43158C] sm:text-[40px] lg:text-[44px]">
              {isAr ? "أبطال من عالم رقيم" : "Heroes from Raqeem's World"}
            </h1>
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

          <svg
            aria-hidden="true"
            viewBox="0 0 240 16"
            className="h-3.5 w-48 sm:w-60"
          >
            <path
              d="M 6,11 C 68,5 162,4 234,9"
              fill="none"
              stroke="#FFC928"
              strokeWidth="6.5"
              strokeLinecap="round"
            />
          </svg>

          <p className="mt-1 text-[15px] leading-[1.8] font-bold text-[#625B75] sm:text-[16px]">
            {isAr
              ? "كل كتاب هنا يحكي قصة حقيقية مصممة خصيصًا لتشبه صاحبها وتجسّد اهتماماته. اضغط على أي كتاب لفتحه وقراءة قصته الكاملة."
              : "Every book here tells a custom story crafted around its hero's real likeness and passions. Click any book to open and read its full story."}
          </p>
        </header>

        <PortfolioWorksGrid items={items} />

        <div className="mt-4 flex flex-col items-center gap-3 rounded-[28px] border border-[#E5D6BF] bg-[#FFFDF7] p-8 text-center shadow-sm">
          <h2 className="text-xl font-black text-[#43158C] sm:text-2xl">
            {isAr
              ? "جاهز تجعل طفلك البطل القادم؟"
              : "Ready to make your child the next hero?"}
          </h2>
          <p className="max-w-lg text-sm font-bold text-[#625B75]">
            {isAr
              ? "أرسل تفاصيل القصة وصورة واضحة، وسيتواصل معك فريق رقيم لتنفيذ كتاب تلوين مخصوص يُطبع ويصلك خلال 5 إلى 7 أيام."
              : "Share the story details and a clear photo, and our team will craft and deliver your printed book in 5 to 7 days."}
          </p>
          <Link
            href="/order"
            className="mt-2 inline-flex min-h-[48px] items-center justify-center rounded-full bg-gradient-to-b from-[#6C1EA6] to-[#4E117C] px-8 py-3 text-base font-extrabold text-white shadow-md transition-all hover:-translate-y-0.5 hover:from-[#7722B5] hover:to-[#5A158E]"
          >
            {isAr ? "اطلب كتابك الآن" : "Order Your Book Now"}
          </Link>
        </div>
      </div>
    </div>
  );
}
