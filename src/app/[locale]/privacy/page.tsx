import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import type { Locale } from "@/lib/i18n/routing";
import { buildPublicPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return buildPublicPageMetadata({
    locale: locale as Locale,
    path: "/privacy",
    titleAr: "سياسة الخصوصية وحماية صور الأطفال | رقيم",
    titleEn: "Privacy Policy & Child Photo Protection | Raqeem",
    descriptionAr:
      "تعرّف على كيفية حماية صور الأطفال والبيانات الشخصية وملفات الارتباط وأدوات التحليلات في موقع رقيم.",
    descriptionEn:
      "Learn how Raqeem protects children's photos, personal data, cookies, and analytics preferences.",
  });
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isAr = locale === "ar";

  const t = await getTranslations("pages.privacy");

  const sections = [
    { title: t("s1Title"), body: t("s1Body") },
    { title: t("s2Title"), body: t("s2Body") },
    { title: t("s3Title"), body: t("s3Body") },
    { title: t("s4Title"), body: t("s4Body") },
    {
      title: isAr
        ? "ملفات الارتباط (Cookies) والتحليلات والتسويق"
        : "Cookies, Analytics & Marketing Consent",
      body: isAr
        ? "يستخدم موقع رقيم أدوات تحليلية وتسويقية مثل Google Analytics 4 وMeta Pixel فقط بعد موافقتك الصريحة عبر إشعار ملفات الارتباط، وذلك لقياس عدد الزيارات ومصادر الحملات التسويقية وتحسين جودة الخدمة الموجهة لأولياء الأمور. لا يتم إرسال صور الأطفال أو أسمائهم أو أعمارهم أو اهتماماتهم أو أرقام الهواتف أو العناوين أو ملاحظات الطلبات إلى أي أداة تحليلية أو تسويقية على الإطلاق. يمكنك رفض ملفات الارتباط غير الضرورية في أي وقت مع استمرار عمل الموقع وفورم الطلب بالكامل دون أي تأثير."
        : "Raqeem uses analytics and marketing tools such as Google Analytics 4 and Meta Pixel only after your explicit consent via our cookie banner, solely to measure general visits, campaign sources, and service quality for parents/guardians. We NEVER send children's photos, names, ages, interests, phone numbers, emails, addresses, or order notes to any analytics or marketing platform. You may reject optional cookies at any time while continuing to browse and place orders normally.",
    },
  ];

  return (
    <div className="mx-auto flex max-w-[900px] flex-col gap-8 px-4 py-12 md:px-6 lg:px-10 lg:py-16">
      <header className="flex flex-col gap-3">
        <div className="inline-flex items-center gap-2 self-start rounded-full bg-primary-50 px-3.5 py-1 text-xs font-bold text-primary-500">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>{t("title")}</span>
        </div>
        <h1 className="text-[28px] leading-tight font-extrabold text-foreground lg:text-[38px]">
          {t("title")}
        </h1>
        <p className="text-base leading-relaxed text-muted-foreground">
          {t("subtitle")}
        </p>
      </header>

      <div className="flex flex-col gap-5">
        {sections.map((sec) => (
          <section
            key={sec.title}
            className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-6 shadow-2xs"
          >
            <h2 className="text-lg font-extrabold text-foreground">
              {sec.title}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {sec.body}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
