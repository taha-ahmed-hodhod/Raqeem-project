"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import { Cookie, ShieldCheck } from "lucide-react";
import { Link } from "@/lib/i18n/navigation";
import {
  readCookieConsent,
  saveCookieConsent,
} from "@/features/analytics/consent";
import {
  captureAttributionFromLocation,
  clearStoredAttribution,
} from "@/features/analytics/utm-store";

/**
 * Non-intrusive Cookie & Analytics Consent Banner for Raqeem | رقيم.
 *
 * - Never activates GA4 or Meta Pixel until the guardian/visitor accepts.
 * - Website, browsing, and the Order Form continue working 100% if rejected.
 */
export function CookieConsentBanner() {
  const locale = useLocale();
  const isAr = locale === "ar";
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const state = readCookieConsent();
    if (!state.decided) {
      const id = window.setTimeout(() => setVisible(true), 450);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, []);

  if (!visible) return null;

  const handleAcceptAll = () => {
    saveCookieConsent({ analytics: true, marketing: true });
    captureAttributionFromLocation();
    setVisible(false);
  };

  const handleRejectOptional = () => {
    saveCookieConsent({ analytics: false, marketing: false });
    clearStoredAttribution();
    setVisible(false);
  };

  return (
    <aside
      role="region"
      aria-label={
        isAr ? "تفضيلات الخصوصية وملفات الارتباط" : "Privacy and Cookie Preferences"
      }
      dir={isAr ? "rtl" : "ltr"}
      className="fixed inset-x-3 bottom-3 z-[120] mx-auto max-w-xl rounded-[22px] border border-[#DFCFFA] bg-white/97 p-4 shadow-[0_20px_48px_-14px_rgba(64,16,95,0.28)] backdrop-blur-md sm:inset-x-auto sm:end-5 sm:bottom-5 sm:p-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
          <Cookie className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-black text-[#40105F] sm:text-[15px]">
              {isAr
                ? "خصوصية طفلك أولويتنا"
                : "Your Family's Privacy Comes First"}
            </h2>
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-[#16875D]"
              aria-hidden="true"
            />
          </div>
          <p className="mt-1 text-xs leading-relaxed font-semibold text-[#675575] sm:text-[13px]">
            {isAr
              ? "نستخدم ملفات ارتباط تحليلية وتسويقية لقياس الزيارات وتحسين تجربتك، ولا نشارك أبدًا صور أو أسماء الأطفال أو أي بيانات شخصية مع أدوات التسويق."
              : "We use analytics and marketing cookies to measure visits and improve your experience. We never share children's photos, names, or personal details with marketing tools."}{" "}
            <Link
              href="/privacy"
              className="font-extrabold text-[#6324C5] underline underline-offset-2 hover:text-[#43158C]"
            >
              {isAr ? "سياسة الخصوصية" : "Privacy Policy"}
            </Link>
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAcceptAll}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl bg-[#6324C5] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#541CA9] sm:text-sm"
            >
              {isAr ? "موافق على الكل" : "Accept All"}
            </button>
            <button
              type="button"
              onClick={handleRejectOptional}
              className="inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border border-[#DFCFFA] bg-[#FAF7FF] px-4 py-2 text-xs font-bold text-[#40105F] transition-colors hover:bg-[#F0E7FA] sm:text-sm"
            >
              {isAr ? "رفض غير الضروري" : "Reject Optional"}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
