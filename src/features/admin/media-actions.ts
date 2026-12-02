"use server";

import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdminAccess, verifyAdminAccess } from "@/lib/security/admin-auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { detectImageMimeFromBytes } from "@/lib/security/upload-validation";
import {
  optimizePortfolioImageBuffer,
  type PortfolioImageRole,
} from "@/lib/portfolio-image-optimizer";

const SITE_MEDIA_BUCKET = "site-media";
const MAX_SITE_MEDIA_BYTES = 12 * 1024 * 1024; // 12 MB raw input before server compression

export type UploadPublicMediaResult =
  | {
      ok: true;
      publicUrl: string;
      path: string;
      originalBytes?: number;
      optimizedBytes?: number;
      width?: number;
      height?: number;
    }
  | { ok: false; error: string };

function extractSiteMediaPathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${SITE_MEDIA_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = url.slice(idx + marker.length).split("?")[0] ?? "";
  return rawPath.startsWith("portfolio/") ? rawPath : null;
}

function revalidatePortfolioRoutes() {
  revalidatePath("/ar");
  revalidatePath("/en");
  revalidatePath("/ar/works");
  revalidatePath("/en/works");
  revalidatePath("/ar/portfolio");
  revalidatePath("/en/portfolio");
  revalidatePath("/admin/portfolio");
}

/**
 * Safely deletes `site-media/portfolio/*` storage files ONLY if no remaining
 * row in `portfolio` references their public URLs.
 */
async function deleteUnreferencedPortfolioPaths(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  candidatePaths: string[],
): Promise<void> {
  const uniquePaths = Array.from(
    new Set(
      candidatePaths.filter(
        (p) => typeof p === "string" && p.startsWith("portfolio/") && !p.includes(".."),
      ),
    ),
  );
  if (uniquePaths.length === 0) return;

  const { data: rows } = await supabase
    .from("portfolio")
    .select("image_url, gallery_images");

  const referencedUrls = new Set<string>();
  for (const row of rows ?? []) {
    if (typeof row.image_url === "string") referencedUrls.add(row.image_url);
    if (Array.isArray(row.gallery_images)) {
      for (const u of row.gallery_images) {
        if (typeof u === "string") referencedUrls.add(u);
      }
    }
  }

  const safeToRemove = uniquePaths.filter((storagePath) => {
    const { data: urlData } = supabase.storage
      .from(SITE_MEDIA_BUCKET)
      .getPublicUrl(storagePath);
    return !referencedUrls.has(urlData.publicUrl);
  });

  if (safeToRemove.length > 0) {
    await supabase.storage.from(SITE_MEDIA_BUCKET).remove(safeToRemove);
  }
}

/**
 * Admin-only upload to the public `site-media` bucket (strictly separated from private `child-photos`).
 * Portfolio images (`folder === "portfolio"`) are always compressed and validated server-side via sharp.
 */
export async function uploadPublicSiteMediaAction(
  formData: FormData,
): Promise<UploadPublicMediaResult> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك برفع صور المعرض." };
  }

  const folderRaw = String(formData.get("folder") ?? "general");
  const folder = ["hero", "portfolio", "poster", "avatar"].includes(folderRaw)
    ? folderRaw
    : "general";

  const imageRoleRaw = String(formData.get("imageRole") ?? "cover");
  const imageRole: PortfolioImageRole =
    imageRoleRaw === "gallery" ? "gallery" : "cover";

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "يرجى اختيار صورة صالحة أولاً." };
  }

  if (file.size > MAX_SITE_MEDIA_BYTES) {
    return {
      ok: false,
      error: "حجم الصورة يتجاوز الحد الأقصى المسموح به (12 ميجابايت).",
    };
  }

  const rawBytes = new Uint8Array(await file.arrayBuffer());
  let finalBytes: Uint8Array = rawBytes;
  let finalMime: string;
  let finalExt: string;
  let originalBytes = rawBytes.byteLength;
  let optimizedBytes = rawBytes.byteLength;
  let width: number | undefined;
  let height: number | undefined;

  if (folder === "portfolio") {
    const optimized = await optimizePortfolioImageBuffer(rawBytes, imageRole);
    if (!optimized.ok) {
      return { ok: false, error: optimized.error };
    }
    finalBytes = optimized.data.bytes;
    finalMime = optimized.data.mime;
    finalExt = optimized.data.ext;
    originalBytes = optimized.data.originalBytes;
    optimizedBytes = optimized.data.optimizedBytes;
    width = optimized.data.width;
    height = optimized.data.height;
  } else {
    const detectedMime = detectImageMimeFromBytes(rawBytes);
    if (!detectedMime) {
      return {
        ok: false,
        error: "صيغة الملف غير مدعومة. يرجى رفع صورة JPG أو PNG أو WebP.",
      };
    }
    finalMime = detectedMime;
    finalExt =
      detectedMime === "image/png"
        ? "png"
        : detectedMime === "image/webp"
          ? "webp"
          : "jpg";
  }

  const storagePath = `${folder}/${crypto.randomUUID()}.${finalExt}`;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.storage
    .from(SITE_MEDIA_BUCKET)
    .upload(storagePath, finalBytes, {
      contentType: finalMime,
      cacheControl: "31536000",
      upsert: false,
    });

  if (error) {
    return { ok: false, error: "تعذّر رفع الصورة. يرجى المحاولة مرة أخرى." };
  }

  const { data: urlData } = supabase.storage
    .from(SITE_MEDIA_BUCKET)
    .getPublicUrl(storagePath);

  return {
    ok: true,
    publicUrl: urlData.publicUrl,
    path: storagePath,
    originalBytes,
    optimizedBytes,
    width,
    height,
  };
}

/**
 * Cleans up newly uploaded temporary portfolio images when the admin cancels
 * the modal or removes a newly uploaded file before saving.
 */
export async function cleanupTempPortfolioMediaAction(
  urlsOrPaths: string[],
): Promise<{ ok: boolean }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false };
  }

  const candidatePaths = urlsOrPaths
    .map((item) =>
      item.startsWith("portfolio/") ? item : extractSiteMediaPathFromUrl(item),
    )
    .filter((p): p is string => Boolean(p));

  if (candidatePaths.length === 0) return { ok: true };

  const supabase = await createSupabaseServerClient();
  await deleteUnreferencedPortfolioPaths(supabase, candidatePaths);
  return { ok: true };
}

export async function saveHeroImageAction(
  imageUrl: string,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdminAccess();

  const clean = imageUrl.trim();
  if (
    !clean ||
    (!clean.startsWith("https://") && !clean.startsWith("/images/"))
  ) {
    return { ok: false, error: "رابط صورة الـ Hero غير صالح." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("site_content").upsert(
    {
      key: "hero_image_url",
      value: clean,
      value_en: clean,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "key" },
  );

  if (error) {
    return { ok: false, error: "تعذر حفظ صورة الـ Hero." };
  }

  revalidatePath("/ar");
  revalidatePath("/en");
  revalidatePath("/admin/content");
  return { ok: true };
}

export async function savePortfolioStoryAction(formData: FormData): Promise<{
  ok: boolean;
  error?: string;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بحفظ أعمال المعرض." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const titleAr = String(formData.get("titleAr") ?? "").trim();
  const titleEn = String(formData.get("titleEn") ?? "").trim() || titleAr;
  const shortSummaryAr = String(formData.get("shortSummaryAr") ?? "").trim();
  const shortSummaryEn =
    String(formData.get("shortSummaryEn") ?? "").trim() || shortSummaryAr;
  const storyInterestsAr = String(formData.get("storyInterestsAr") ?? "").trim();
  const storyInterestsEn =
    String(formData.get("storyInterestsEn") ?? "").trim() || storyInterestsAr;
  const storyIdeaAr = String(formData.get("storyIdeaAr") ?? "").trim();
  const storyIdeaEn =
    String(formData.get("storyIdeaEn") ?? "").trim() || storyIdeaAr;
  const storyHeroAr = String(formData.get("storyHeroAr") ?? "").trim();
  const storyHeroEn =
    String(formData.get("storyHeroEn") ?? "").trim() || storyHeroAr;
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  const published = formData.get("published") === "true";
  const rawHomeSortOrder = String(formData.get("homeSortOrder") ?? "").trim();
  const rawGalleryJson = String(formData.get("galleryImages") ?? "[]").trim();

  let galleryImages: string[] = [];
  try {
    const parsedGallery = JSON.parse(rawGalleryJson);
    if (Array.isArray(parsedGallery)) {
      galleryImages = Array.from(
        new Set(
          parsedGallery
            .filter(
              (u): u is string =>
                typeof u === "string" &&
                u.trim().startsWith("https://") &&
                u.trim() !== imageUrl,
            )
            .map((u) => u.trim()),
        ),
      ).slice(0, 12);
    }
  } catch {
    galleryImages = [];
  }

  if (!titleAr || titleAr.length < 2) {
    return { ok: false, error: "يرجى إدخال اسم الكتاب بالعربية." };
  }
  if (!imageUrl || !imageUrl.startsWith("https://")) {
    return {
      ok: false,
      error: "يرجى رفع صورة غلاف للكتاب أولاً.",
    };
  }

  const supabase = await createSupabaseServerClient();

  if (id) {
    // Load existing record to keep old cover intact until save succeeds & check cleanup safely
    const { data: existing } = await supabase
      .from("portfolio")
      .select("image_url, gallery_images, show_on_home, home_sort_order")
      .eq("id", id)
      .single();

    const parsedOrder = Number.parseInt(rawHomeSortOrder, 10);
    const shouldKeepOnHome = published && Boolean(existing?.show_on_home);
    const nextHomeOrder = shouldKeepOnHome
      ? Number.isInteger(parsedOrder) && parsedOrder >= 1 && parsedOrder <= 99
        ? parsedOrder
        : Number(existing?.home_sort_order ?? 1) || 1
      : 0;

    const payload = {
      title: titleAr,
      title_ar: titleAr,
      title_en: titleEn,
      description_ar: shortSummaryAr || null,
      description_en: shortSummaryEn || null,
      short_summary_ar: shortSummaryAr || null,
      short_summary_en: shortSummaryEn || null,
      story_interests_ar: storyInterestsAr || null,
      story_interests_en: storyInterestsEn || null,
      story_idea_ar: storyIdeaAr || null,
      story_idea_en: storyIdeaEn || null,
      story_hero_ar: storyHeroAr || null,
      story_hero_en: storyHeroEn || null,
      image_url: imageUrl,
      gallery_images: galleryImages,
      published,
      // Unpublishing a book automatically hides it from the Homepage shelf too
      show_on_home: shouldKeepOnHome,
      home_sort_order: nextHomeOrder,
    };

    const { error } = await supabase
      .from("portfolio")
      .update(payload)
      .eq("id", id);
    if (error) {
      return { ok: false, error: "تعذّر حفظ التغييرات. حاول مرة أخرى." };
    }

    // Safely clean up any replaced/removed images that are no longer referenced anywhere
    const removedUrls: string[] = [];
    if (existing?.image_url && existing.image_url !== imageUrl) {
      removedUrls.push(existing.image_url);
    }
    if (Array.isArray(existing?.gallery_images)) {
      for (const oldUrl of existing.gallery_images) {
        if (
          typeof oldUrl === "string" &&
          oldUrl !== imageUrl &&
          !galleryImages.includes(oldUrl)
        ) {
          removedUrls.push(oldUrl);
        }
      }
    }
    const pathsToClean = removedUrls
      .map(extractSiteMediaPathFromUrl)
      .filter((p): p is string => Boolean(p));
    if (pathsToClean.length > 0) {
      await deleteUnreferencedPortfolioPaths(supabase, pathsToClean);
    }
  } else {
    const slug = `story-${Date.now().toString(36)}-${crypto.randomBytes(2).toString("hex")}`;
    const { error } = await supabase.from("portfolio").insert({
      title: titleAr,
      title_ar: titleAr,
      title_en: titleEn,
      description_ar: shortSummaryAr || null,
      description_en: shortSummaryEn || null,
      short_summary_ar: shortSummaryAr || null,
      short_summary_en: shortSummaryEn || null,
      story_interests_ar: storyInterestsAr || null,
      story_interests_en: storyInterestsEn || null,
      story_idea_ar: storyIdeaAr || null,
      story_idea_en: storyIdeaEn || null,
      story_hero_ar: storyHeroAr || null,
      story_hero_en: storyHeroEn || null,
      image_url: imageUrl,
      gallery_images: galleryImages,
      kind: "sample" as const,
      guardian_consent_verified: true,
      published,
      show_on_home: false,
      home_sort_order: 0,
      slug,
    });
    if (error) {
      return { ok: false, error: "تعذّر إضافة الكتاب. حاول مرة أخرى." };
    }
  }

  revalidatePortfolioRoutes();
  return { ok: true };
}

export async function togglePortfolioHomeAction(formData: FormData): Promise<{
  ok: boolean;
  error?: string;
}> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتعديل عرض الرئيسية." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const showOnHome = formData.get("showOnHome") === "true";
  if (!id) return { ok: false, error: "معرّف الكتاب غير صالح." };

  const supabase = await createSupabaseServerClient();

  if (showOnHome) {
    // 1. Draft books cannot be featured on Homepage until published in /works
    const { data: targetRow } = await supabase
      .from("portfolio")
      .select("id, published")
      .eq("id", id)
      .single();

    if (!targetRow) {
      return { ok: false, error: "لم يتم العثور على الكتاب." };
    }
    if (!targetRow.published) {
      return {
        ok: false,
        error: "انشر الكتاب في صفحة أعمالنا أولًا.",
      };
    }

    // 2. Enforce max 3 published books on Homepage server-side (race-safe across tabs)
    const { data: currentHome, error: countErr } = await supabase
      .from("portfolio")
      .select("id, home_sort_order")
      .eq("show_on_home", true)
      .eq("published", true)
      .neq("id", id);

    if (countErr) {
      return {
        ok: false,
        error: "تعذّر التحقق من عدد الكتب المختارة للرئيسية.",
      };
    }

    if ((currentHome?.length ?? 0) >= 3) {
      return {
        ok: false,
        error: "الرئيسية فيها ٣ كتب بالفعل. شيل كتاب من الرئيسية الأول",
      };
    }

    const maxOrder = (currentHome ?? []).reduce(
      (max, row) => Math.max(max, Number(row.home_sort_order ?? 0)),
      0,
    );

    const { error } = await supabase
      .from("portfolio")
      .update({ show_on_home: true, home_sort_order: maxOrder + 1 })
      .eq("id", id);

    if (error) {
      if (error.message.includes("MAX_HOME_PORTFOLIO_REACHED")) {
        return {
          ok: false,
          error: "الرئيسية فيها ٣ كتب بالفعل. شيل كتاب من الرئيسية الأول",
        };
      }
      return { ok: false, error: "تعذّر تفعيل العرض في الصفحة الرئيسية." };
    }
  } else {
    const { error } = await supabase
      .from("portfolio")
      .update({ show_on_home: false, home_sort_order: 0 })
      .eq("id", id);

    if (error) {
      return { ok: false, error: "تعذّر إزالة الكتاب من الصفحة الرئيسية." };
    }
  }

  revalidatePortfolioRoutes();
  return { ok: true };
}

export async function updatePortfolioHomeOrderAction(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتعديل الترتيب." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const order = Number(formData.get("homeSortOrder") ?? 1);
  if (!id || !Number.isInteger(order) || order < 1 || order > 99) {
    return { ok: false, error: "ترتيب غير صالح." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("portfolio")
    .update({ home_sort_order: order })
    .eq("id", id);

  if (error) {
    return { ok: false, error: "تعذّر تحديث الترتيب." };
  }

  revalidatePortfolioRoutes();
  return { ok: true };
}

export async function updatePortfolioCoverImageAction(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتحديث الغلاف." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const imageUrl = String(formData.get("imageUrl") ?? "").trim();
  if (!id || !imageUrl.startsWith("https://")) {
    return { ok: false, error: "يرجى رفع صورة غلاف صالحة." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("portfolio")
    .update({ image_url: imageUrl })
    .eq("id", id);

  if (error) {
    return { ok: false, error: "تعذّر تحديث صورة الغلاف." };
  }

  revalidatePortfolioRoutes();
  return { ok: true };
}

export async function togglePortfolioPublishAction(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتعديل حالة النشر." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const published = formData.get("published") === "true";
  if (!id) return { ok: false, error: "معرّف غير صالح." };

  const supabase = await createSupabaseServerClient();
  const updatePayload = published
    ? { published: true }
    : { published: false, show_on_home: false, home_sort_order: 0 };

  const { error } = await supabase
    .from("portfolio")
    .update(updatePayload)
    .eq("id", id);

  if (error) return { ok: false, error: "تعذّر تحديث حالة النشر." };

  revalidatePortfolioRoutes();
  return { ok: true };
}

export async function deletePortfolioItemAction(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بحذف أعمال المعرض." };
  }

  const id = String(formData.get("id") ?? "").trim();
  if (!id) return { ok: false, error: "معرّف الكتاب غير صالح." };

  const supabase = await createSupabaseServerClient();
  const { data: existing } = await supabase
    .from("portfolio")
    .select("image_url, gallery_images")
    .eq("id", id)
    .single();

  const { error } = await supabase.from("portfolio").delete().eq("id", id);

  if (error) return { ok: false, error: "تعذّر حذف الكتاب." };

  // Clean up unreferenced storage files after DB delete succeeds
  const candidateUrls: string[] = [];
  if (existing?.image_url) candidateUrls.push(existing.image_url);
  if (Array.isArray(existing?.gallery_images)) {
    for (const u of existing.gallery_images) {
      if (typeof u === "string") candidateUrls.push(u);
    }
  }
  const paths = candidateUrls
    .map(extractSiteMediaPathFromUrl)
    .filter((p): p is string => Boolean(p));
  if (paths.length > 0) {
    await deleteUnreferencedPortfolioPaths(supabase, paths);
  }

  revalidatePortfolioRoutes();
  return { ok: true };
}

export async function updatePortfolioGalleryAction(
  formData: FormData,
): Promise<{ ok: boolean; error?: string }> {
  const access = await verifyAdminAccess();
  if (!access.authorized) {
    return { ok: false, error: "غير مصرح لك بتعديل صور الكتاب." };
  }

  const id = String(formData.get("id") ?? "").trim();
  const rawGalleryJson = String(formData.get("galleryImages") ?? "[]").trim();
  if (!id) return { ok: false, error: "معرّف الكتاب غير صالح." };

  let galleryImages: string[] = [];
  try {
    const parsed = JSON.parse(rawGalleryJson);
    if (Array.isArray(parsed)) {
      galleryImages = Array.from(
        new Set(
          parsed
            .filter(
              (u): u is string =>
                typeof u === "string" && u.trim().startsWith("https://"),
            )
            .map((u) => u.trim()),
        ),
      ).slice(0, 12);
    }
  } catch {
    return { ok: false, error: "تنسيق قائمة الصور غير صالح." };
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("portfolio")
    .update({ gallery_images: galleryImages })
    .eq("id", id);

  if (error) {
    return { ok: false, error: "تعذّر حفظ الصور الإضافية للكتاب." };
  }

  revalidatePortfolioRoutes();
  return { ok: true };
}
