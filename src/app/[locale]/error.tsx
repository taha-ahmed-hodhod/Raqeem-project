"use client";

import { useEffect } from "react";
import { useLocale } from "next-intl";
import { Home, RotateCcw, WifiOff, AlertTriangle } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";

export default function PublicLocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const locale = useLocale();
  const isAr = locale === "ar";
  const isOffline =
    typeof navigator !== "undefined" && navigator.onLine === false;

  useEffect(() => {
    console.error("[PublicLocaleError]", error.digest ?? error.message);
  }, [error]);

  return (
    <section
      dir={isAr ? "rtl" : "ltr"}
      className="flex min-h-[70dvh] w-full flex-col items-center justify-center bg-[#F4ECFE] px-6 py-16 text-center"
      style={{
        backgroundImage:
          "radial-gradient(rgba(130, 88, 198, 0.08) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    >
      <div className="flex w-full max-w-md flex-col items-center rounded-[28px] border border-[#E5D5F7] bg-white p-8 shadow-[0_18px_40px_-14px_rgba(75,18,122,0.18)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/logo-raqeem.png"
          alt={isAr ? "رقيم" : "Raqeem"}
          className="mb-5 h-11 w-auto object-contain"
        />

        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#FFF0F3] text-[#D92D4B]">
          {isOffline ? (
            <WifiOff className="h-7 w-7" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          )}
        </div>

        <h1 className="text-xl font-black text-[#40105F] sm:text-2xl">
          {isOffline
            ? isAr
              ? "لا يوجد اتصال بالإنترنت"
              : "No Internet Connection"
            : isAr
              ? "حدث خطأ أثناء تحميل الصفحة"
              : "Something went wrong loading this page"}
        </h1>

        <p className="mt-2.5 text-sm leading-relaxed font-semibold text-[#675575]">
          {isOffline
            ? isAr
              ? "تأكد من اتصالك بالإنترنت ثم اضغط على إعادة المحاولة."
              : "Please check your internet connection and tap Try Again."
            : isAr
              ? "نعتذر عن هذا الخلل المؤقت. يمكنك إعادة المحاولة الآن أو العودة للصفحة الرئيسية."
              : "Sorry for the temporary interruption. You can try again now or return to the homepage."}
        </p>

        <div className="mt-6 flex w-full flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[46px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#541CA9]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{isAr ? "إعادة المحاولة" : "Try Again"}</span>
          </button>

          <Link
            href="/"
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full border border-[#E5D5F7] bg-[#FAF7FF] px-5 py-2.5 text-sm font-extrabold text-[#4B127A] transition-colors hover:bg-[#EFE6FD]"
          >
            <Home className="h-4 w-4" aria-hidden="true" />
            <span>{isAr ? "الصفحة الرئيسية" : "Homepage"}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
