import { Loader2 } from "lucide-react";

export default function AdminOrderDetailLoading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col gap-5 sm:gap-6"
    >
      {/* Top Loading Banner matching visual reference */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F3EAFF] text-[#6324C5]">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          </span>
          <div>
            <p className="text-base font-black text-[#43158C]">
              جارٍ فتح الطلب…
            </p>
            <p className="text-xs font-medium text-[#625B75]">
              يتم تحميل تفاصيل الكتب والملخص المالي وسجل الحالة
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-32 animate-pulse rounded-xl bg-[#F3EAFF]" />
          <div className="h-10 w-28 animate-pulse rounded-xl bg-[#FAF7FF]" />
        </div>
      </div>

      {/* 2-Column Skeleton Matching Order Detail Cards */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-7">
          <div className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-6">
            <div className="h-5 w-40 animate-pulse rounded-lg bg-[#EFE7FA]" />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="aspect-square w-full max-w-[140px] animate-pulse rounded-2xl bg-[#F3EAFF] sm:col-span-4" />
              <div className="flex flex-col gap-3 sm:col-span-8">
                <div className="h-5 w-2/3 animate-pulse rounded-lg bg-[#EFE7FA]" />
                <div className="h-4 w-1/2 animate-pulse rounded-lg bg-[#F5F0FC]" />
                <div className="h-12 w-full animate-pulse rounded-xl bg-[#FAF7FF]" />
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-6">
            <div className="h-5 w-44 animate-pulse rounded-lg bg-[#EFE7FA]" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-12 animate-pulse rounded-xl bg-[#FAF7FF]" />
              <div className="h-12 animate-pulse rounded-xl bg-[#FAF7FF]" />
              <div className="col-span-2 h-16 animate-pulse rounded-xl bg-[#FAF7FF]" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-[#EAE0F6] bg-white p-6">
            <div className="h-5 w-36 animate-pulse rounded-lg bg-[#EFE7FA]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#F5F0FC]" />
            <div className="h-4 w-full animate-pulse rounded bg-[#F5F0FC]" />
            <div className="h-10 w-full animate-pulse rounded-xl bg-[#FFF6D6]" />
            <div className="h-10 w-full animate-pulse rounded-xl bg-[#F3EAFF]" />
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-[#EAE0F6] bg-white p-6">
            <div className="h-5 w-32 animate-pulse rounded-lg bg-[#EFE7FA]" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-[#FAF7FF]" />
            <div className="h-11 w-full animate-pulse rounded-xl bg-[#F3EAFF]" />
          </div>
        </div>
      </div>
    </div>
  );
}
