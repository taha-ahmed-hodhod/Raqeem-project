/**
 * Single Source of Truth for Homepage & Promotional Section Visibility.
 * - Fixed, locale-independent keys stored in `public.site_settings` (`key = 'section_visibility'`).
 * - Defaults to `true` for every section so existing deployments remain visible.
 * - `announcementBar` and `posterPopup` map directly to their existing canonical settings
 *   (`site_content.announcement_bar_enabled` and `site_settings.poster_popup.enabled`)
 *   to prevent duplicate or conflicting toggles.
 */

export interface HomeSectionVisibility {
  hero: boolean;
  benefits: boolean;
  featuredWorks: boolean;
  packages: boolean;
  reviews: boolean;
  orderForm: boolean;
  socialFollow: boolean;
}

export type ControllableSectionKey =
  | keyof HomeSectionVisibility
  | "announcementBar"
  | "posterPopup";

export const DEFAULT_HOME_SECTION_VISIBILITY: HomeSectionVisibility = {
  hero: true,
  benefits: true,
  featuredWorks: true,
  packages: true,
  reviews: true,
  orderForm: true,
  socialFollow: true,
};

export interface SectionControlMeta {
  key: ControllableSectionKey;
  labelAr: string;
  group: "home" | "promo";
  requiresConfirmOnHide?: boolean;
  confirmMessageAr?: string;
}

export const SITE_SECTION_CONTROLS: SectionControlMeta[] = [
  {
    key: "announcementBar",
    labelAr: "شريط الإعلان العلوي",
    group: "promo",
  },
  {
    key: "posterPopup",
    labelAr: "البوستر الترويجي المنبثق",
    group: "promo",
  },
  {
    key: "hero",
    labelAr: "القسم الرئيسي (Hero)",
    group: "home",
    requiresConfirmOnHide: true,
    confirmMessageAr:
      "إخفاء القسم الرئيسي سيُخفي العنوان والاختيار السريع من أعلى الصفحة الرئيسية (ستظل صفحة الطلب المستقلة متاحة). هل تريد المتابعة؟",
  },
  {
    key: "benefits",
    labelAr: "مميزات كتب رقيم",
    group: "home",
  },
  {
    key: "featuredWorks",
    labelAr: "أبطال من عالم رقيم (معرض الأعمال)",
    group: "home",
  },
  {
    key: "packages",
    labelAr: "باقات كتب التلوين والأسعار",
    group: "home",
    requiresConfirmOnHide: true,
    confirmMessageAr:
      "إخفاء قسم الباقات سيُخفيه من الصفحة الرئيسية فقط دون تعديل الأسعار أو تعطيل الطلبات. هل تريد المتابعة؟",
  },
  {
    key: "reviews",
    labelAr: "آراء العملاء",
    group: "home",
  },
  {
    key: "orderForm",
    labelAr: "فورم الطلب بالصفحة الرئيسية",
    group: "home",
    requiresConfirmOnHide: true,
    confirmMessageAr:
      "إخفاء الفورم المدمج سيُخفيه من الصفحة الرئيسية فقط، وستظل أزرار «اطلب كتابك الآن» توجه الزوار إلى صفحة الطلب المستقلة. هل تريد المتابعة؟",
  },
  {
    key: "socialFollow",
    labelAr: "روابط السوشيال ميديا",
    group: "home",
  },
];

export function normalizeHomeSectionVisibility(
  raw: unknown,
): HomeSectionVisibility {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_HOME_SECTION_VISIBILITY };
  }
  const obj = raw as Record<string, unknown>;
  return {
    hero: obj.hero !== false,
    benefits: obj.benefits !== false,
    featuredWorks: obj.featuredWorks !== false,
    packages: obj.packages !== false,
    reviews: obj.reviews !== false,
    orderForm: obj.orderForm !== false,
    socialFollow: obj.socialFollow !== false,
  };
}
