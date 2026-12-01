import { getAdminCommercialAndCmsData } from "@/features/admin/queries";
import { PromotionsManagerClient } from "@/features/admin/promotions-manager-client";

export const dynamic = "force-dynamic";

export default async function AdminPromotionsPage() {
  const { promotions } = await getAdminCommercialAndCmsData();

  const sortedPromotions = [...promotions].sort(
    (a, b) => a.min_quantity - b.min_quantity,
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

        {/* Right Purple Gift Box with Yellow Ribbon & % Tag */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-4 hidden -translate-y-1/2 lg:block xl:right-8"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/promotions/header-gift-box.png"
            alt=""
            className="h-22 w-auto object-contain drop-shadow-[0_6px_12px_rgba(99,36,197,0.14)]"
          />
        </div>

        {/* Left Stacked Books with Golden % Badge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-4 hidden -translate-y-1/2 lg:block xl:left-8"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/promotions/header-books-badge.png"
            alt=""
            className="h-22 w-auto object-contain drop-shadow-[0_6px_12px_rgba(99,36,197,0.14)]"
          />
        </div>

        <div className="relative z-10 mx-auto max-w-2xl space-y-2">
          <div className="inline-flex items-center justify-center gap-2">
            <h1 className="text-2xl font-black tracking-tight text-[#241747] sm:text-[28px]">
              إدارة عروض وخصومات الكميات
            </h1>
            <svg
              aria-hidden="true"
              viewBox="0 0 28 28"
              className="h-6 w-6 shrink-0 text-[#FFC928]"
              fill="currentColor"
            >
              <path d="M5 12.5c3.5-1.2 7.2-1.8 11-1.9 1.2 0 1.3 1.9.1 2-3.5.3-7 .9-10.3 2-1.2.4-2-1.7-.8-2.1Z" />
              <path d="M10.2 5.2c1.4 2.4 2.6 5 3.4 7.7.4 1.1-1.4 1.8-1.8.6-.8-2.5-1.9-4.9-3.2-7.2-.6-1.1 1-2.1 1.6-1.1Z" />
              <path d="M9.6 18.8c3.1-.3 6.2-.1 9.3.5 1.2.2.8 2.1-.4 1.9-2.9-.5-5.8-.7-8.7-.4-1.2.1-1.4-1.9-.2-2Z" />
            </svg>
          </div>
          <p className="text-xs leading-relaxed font-semibold text-[#625B75] sm:text-sm">
            تحكّم في خصومات شراء الكتب للعائلات والمجموعات. يطبق النظام تلقائيًا
            أعلى شريحة خصم مستحقة على إجمالي سعر الكتب دون مصاريف الشحن.
          </p>
        </div>
      </header>

      {/* Interactive Tier Grid + Add/Update Tier Form */}
      <PromotionsManagerClient initialPromotions={sortedPromotions} />
    </div>
  );
}
