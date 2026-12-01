import { Info } from "lucide-react";
import { getAdminCommercialAndCmsData } from "@/features/admin/queries";
import { BookPackagePricingCard } from "@/features/admin/book-package-pricing-card";

export const dynamic = "force-dynamic";

export default async function AdminPricingPage() {
  const { bookVariants } = await getAdminCommercialAndCmsData();

  // Always order 12-page first (Right in RTL) then 24-page (Left in RTL)
  const sortedVariants = [...bookVariants].sort(
    (a, b) => a.page_count - b.page_count,
  );

  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-6 pb-8">
      {/* Decorative Lavender Page Header */}
      <header className="relative overflow-hidden rounded-[28px] border border-[#E8E1F2] bg-gradient-to-b from-[#EFE5FF] via-[#F5EEFF] to-[#FAF7FF] px-5 py-6 text-center shadow-[0_6px_24px_rgba(99,36,197,0.05)] sm:px-8 sm:py-7">
        {/* Soft Paper Clouds at Edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 -right-6 h-16 w-40 rounded-full bg-white/75 blur-[1px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-4 -left-6 h-16 w-40 rounded-full bg-white/75 blur-[1px]"
        />

        {/* Right Open Book Illustration (RTL Start) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 lg:block xl:right-8"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/pricing/header-open-book.png"
            alt=""
            className="h-20 w-auto object-contain drop-shadow-[0_6px_12px_rgba(99,36,197,0.12)]"
          />
        </div>

        {/* Left Books & Pencils Illustration (RTL End) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 hidden -translate-y-1/2 lg:block xl:left-8"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/pricing/header-books-pencils.png"
            alt=""
            className="h-22 w-auto object-contain drop-shadow-[0_6px_12px_rgba(99,36,197,0.12)]"
          />
        </div>

        <div className="relative z-10 mx-auto max-w-2xl space-y-2">
          <h1 className="text-2xl font-black tracking-tight text-[#241747] sm:text-[28px]">
            إدارة{" "}
            <span className="relative inline-block">
              <span>أسعار باقات</span>
              <svg
                aria-hidden="true"
                viewBox="0 0 160 16"
                preserveAspectRatio="none"
                className="pointer-events-none absolute -bottom-1.5 left-0 h-3 w-full"
              >
                <path
                  d="M 4,11 C 46,5 114,5 156,10"
                  fill="none"
                  stroke="#FFC928"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>{" "}
            الكتب (12 و24 صفحة)
          </h1>
          <p className="text-xs leading-relaxed font-semibold text-[#625B75] sm:text-sm">
            عدّل أسعار باقات كتب التلوين وعناوينها بالعربية والإنجليزية بسهولة.
            التغييرات تطبق على الطلبات الجديدة دون التأثير على أسعار الطلبات
            السابقة.
          </p>
        </div>
      </header>

      {/* Equal-Height Package Cards Grid (12-page Right, 24-page Left on Desktop) */}
      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-2">
        {sortedVariants.map((variant) => (
          <BookPackagePricingCard key={variant.page_count} variant={variant} />
        ))}
      </div>

      {/* Bottom Information Banner (no technical DB column names) */}
      <div className="flex items-start gap-3 rounded-2xl border border-[#E4D7FA] bg-[#F6F0FF] px-5 py-4 text-xs leading-relaxed font-bold text-[#4B2C71] sm:text-sm">
        <Info
          className="mt-0.5 h-5 w-5 shrink-0 text-[#6324C5]"
          aria-hidden="true"
        />
        <p>
          تُطبّق تعديلات الأسعار على الطلبات الجديدة فقط، وتظل أسعار الطلبات
          السابقة محفوظة كما هي لضمان الدقة المالية.
        </p>
      </div>
    </div>
  );
}
