"use client";

import Link from "next/link";
import { AlertCircle, ArrowRight, RotateCcw } from "lucide-react";

export default function AdminOrderDetailError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto my-12 flex max-w-md flex-col items-center gap-4 rounded-3xl border border-[#EAE0F6] bg-white p-8 text-center shadow-sm">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#D92D4B]">
        <AlertCircle className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="text-lg font-black text-[#241747]">
        تعذّر تحميل تفاصيل الطلب
      </h1>
      <p className="text-sm leading-relaxed text-[#625B75]">
        حدث خطأ مؤقت أثناء جلب بيانات الطلب. يمكنك إعادة المحاولة أو العودة
        لقائمة الطلبات.
      </p>
      <div className="mt-2 flex w-full flex-col gap-2.5 sm:flex-row">
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6324C5] px-4 py-2 text-sm font-extrabold text-white hover:bg-[#541CA9]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>إعادة المحاولة</span>
        </button>
        <Link
          href="/admin/orders"
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] px-4 py-2 text-sm font-bold text-[#43158C] hover:bg-[#F3EAFF]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة للطلبات</span>
        </Link>
      </div>
    </div>
  );
}
