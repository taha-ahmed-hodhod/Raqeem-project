import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PosterPopupSettings, SocialLinkRow } from "@/lib/supabase/types";
import { PosterPopupManager } from "@/features/admin/poster-popup-manager";
import { AdminSocialLinksManager } from "@/features/social/admin-social-links-manager";

export const dynamic = "force-dynamic";

export default async function AdminSocialAndPosterPage() {
  const supabase = await createSupabaseServerClient();
  const [linksRes, posterRes] = await Promise.all([
    supabase
      .from("social_links")
      .select("*")
      .order("sort_order", { ascending: true }),
    supabase
      .from("site_settings")
      .select("value")
      .eq("key", "poster_popup")
      .maybeSingle(),
  ]);

  const links = (linksRes.data ?? []) as SocialLinkRow[];
  const posterVal = (posterRes.data?.value ?? {}) as Record<string, unknown>;
  const initialPoster: PosterPopupSettings = {
    enabled: Boolean(posterVal.enabled),
    imageUrl:
      typeof posterVal.imageUrl === "string" ? posterVal.imageUrl : null,
    buttonTextAr:
      typeof posterVal.buttonTextAr === "string"
        ? posterVal.buttonTextAr
        : "اطلب كتابك الآن",
    buttonTextEn:
      typeof posterVal.buttonTextEn === "string"
        ? posterVal.buttonTextEn
        : "Order Your Book Now",
    buttonUrl:
      typeof posterVal.buttonUrl === "string"
        ? posterVal.buttonUrl
        : "/ar/order",
  };

  return (
    <div className="flex flex-col gap-6 pb-6">
      {/* Page Header + Top-Left Books & Crayons Illustration */}
      <header className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col items-start gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-[24px] leading-tight font-black text-[#36105C] sm:text-[30px]">
              السوشيال ميديا والبوستر الترويجي
            </h1>
            <svg
              aria-hidden="true"
              viewBox="0 0 22 24"
              className="hidden h-5 w-5 shrink-0 sm:block"
            >
              <line
                x1="4"
                y1="6"
                x2="16"
                y2="10"
                stroke="#FFC52F"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line
                x1="2"
                y1="14"
                x2="15"
                y2="15"
                stroke="#FFC52F"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <line
                x1="5"
                y1="21"
                x2="16"
                y2="19"
                stroke="#F65C96"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
          </div>
          <p className="text-xs font-medium text-[#746780] sm:text-sm">
            إدارة روابط صفحات التواصل الاجتماعي والبوستر الترويجي الذي يظهر
            للزوار عند دخول الموقع.
          </p>
        </div>

        {/* Purple Books & Crayons Artwork (hidden on tiny mobile to save space) */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/social-header-books.png"
          alt=""
          aria-hidden="true"
          className="hidden h-16 w-auto object-contain select-none md:block"
        />
      </header>

      {/* Card 1: Poster Popup */}
      <PosterPopupManager initialPoster={initialPoster} />

      {/* Card 2: Social Media Links */}
      <AdminSocialLinksManager initialLinks={links} />
    </div>
  );
}
