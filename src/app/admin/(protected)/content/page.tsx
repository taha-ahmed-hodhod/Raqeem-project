import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CmsContentEditorForm } from "@/features/admin/cms-content-editor-form";
import {
  DEFAULT_HERO_IMAGE,
  HeroImageManager,
} from "@/features/admin/hero-image-manager";
import { AnnouncementBarCmsCard } from "@/features/admin/announcement-bar-cms-card";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.from("site_content").select("*");

  const map = new Map<string, { value: string; value_en: string | null }>();
  for (const row of data ?? []) {
    map.set(row.key, { value: row.value ?? "", value_en: row.value_en ?? null });
  }

  const currentHeroImage =
    map.get("hero_image_url")?.value || DEFAULT_HERO_IMAGE;

  const announcementEnabled =
    String(map.get("announcement_bar_enabled")?.value ?? "true")
      .trim()
      .toLowerCase() !== "false";

  const heroTitle = map.get("hero_title") ?? {
    value: "طفلك بطل كتاب التلوين",
    value_en: "Your Child Is the Hero of Their Coloring Book",
  };

  const heroSubtitle = map.get("hero_subtitle") ?? {
    value:
      "حوّل صورة طفلك لكتاب تلوين مطبوع مخصص باسمه وشخصيته مع توصيل لجميع محافظات مصر.",
    value_en:
      "Turn your child's photo into a custom printed coloring book featuring their name and character, delivered across Egypt.",
  };

  const announcementBar = map.get("announcement_bar") ?? {
    value: "هدية شخصية بقيمة لطفلك — توصيل لكافة أنحاء مصر",
    value_en:
      "A personalized coloring book for your child — Delivery across all Egyptian governorates",
  };

  const seoDescription = map.get("seo_description") ?? {
    value:
      "حوّل صورة طفلك لكتاب تلوين مطبوع مخصص باسمه وشخصيته مع توصيل لجميع محافظات مصر.",
    value_en:
      "Turn your child's photo into a custom printed coloring book featuring their name and character, delivered across Egypt.",
  };

  return (
    <div className="mx-auto max-w-[1140px] space-y-6 pb-8">
      {/* Page Header */}
      <header className="relative flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-black tracking-tight text-[#241747] sm:text-[28px]">
              إدارة محتوى الموقع ثنائي اللغة (CMS)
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
          <p className="max-w-2xl text-sm font-medium text-[#625B75]">
            تحكم في صور ونصوص الموقع وشريط الإعلانات ووصف محركات البحث باللغتين
            العربية والإنجليزية.
          </p>
        </div>

        {/* Header books & pencils illustration */}
        <div className="hidden shrink-0 sm:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/social-header-books.png"
            alt=""
            aria-hidden="true"
            className="h-20 w-auto object-contain drop-shadow-[0_6px_14px_rgba(99,36,197,0.12)]"
          />
        </div>
      </header>

      {/* Card 1: Hero Image */}
      <HeroImageManager initialImageUrl={currentHeroImage} />

      {/* Card 2: Hero Title */}
      <CmsContentEditorForm
        contentKey="hero_title"
        label="العنوان الرئيسي في الصفحة الرئيسية"
        description="العنوان الكبير الذي يظهر في القسم الرئيسي من الموقع."
        icon="type"
        illustrationSrc="/images/cms/cms-open-book.png"
        illustrationAlt="العنوان الرئيسي"
        initialAr={heroTitle.value}
        initialEn={heroTitle.value_en ?? ""}
        multiline={false}
      />

      {/* Card 3: Hero Subtitle */}
      <CmsContentEditorForm
        contentKey="hero_subtitle"
        label="النص الفرعي في الصفحة الرئيسية"
        description="النص الوصفي الذي يظهر أسفل العنوان الرئيسي."
        icon="subtitle"
        illustrationSrc="/images/cms/cms-palette-brush.png"
        illustrationAlt="النص الفرعي"
        initialAr={heroSubtitle.value}
        initialEn={heroSubtitle.value_en ?? ""}
        multiline={true}
      />

      {/* Card 4: Announcement Bar (Instant Toggle + Live Preview + Text Editor) */}
      <AnnouncementBarCmsCard
        initialEnabled={announcementEnabled}
        initialAr={announcementBar.value}
        initialEn={announcementBar.value_en ?? ""}
      />

      {/* Card 5: SEO Meta Description */}
      <CmsContentEditorForm
        contentKey="seo_description"
        label="وصف محركات البحث (SEO Meta Description)"
        description="وصف مختصر يظهر في نتائج البحث (SEO) عند البحث عن الموقع."
        icon="seo"
        illustrationSrc="/images/cms/cms-seo-search.png"
        illustrationAlt="وصف محركات البحث"
        initialAr={seoDescription.value}
        initialEn={seoDescription.value_en ?? ""}
        multiline={true}
        showCharCount={true}
      />
    </div>
  );
}
