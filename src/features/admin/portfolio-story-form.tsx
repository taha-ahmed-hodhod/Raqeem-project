"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Images,
  Loader2,
  PlusCircle,
  Trash2,
} from "lucide-react";
import { compressImageForUpload } from "@/lib/image-compression";
import { useToast } from "@/components/shared/toast-provider";
import {
  savePortfolioStoryAction,
  uploadPublicSiteMediaAction,
} from "./media-actions";

export function PortfolioStoryForm() {
  const router = useRouter();
  const { showToast } = useToast();
  const [imageUrl, setImageUrl] = useState("");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [shortSummaryAr, setShortSummaryAr] = useState("");
  const [storyInterestsAr, setStoryInterestsAr] = useState("");
  const [storyIdeaAr, setStoryIdeaAr] = useState("");
  const [storyHeroAr, setStoryHeroAr] = useState("");
  const [published, setPublished] = useState(true);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);
  const [isPending, startTransition] = useTransition();

  async function handleCoverSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingCover(true);
    try {
      const compressed = await compressImageForUpload(file, {
        maxDimension: 1400,
        quality: 0.84,
      });
      const fd = new FormData();
      fd.append("folder", "portfolio");
      fd.append("file", compressed);

      const res = await uploadPublicSiteMediaAction(fd);
      if (!res.ok) {
        showToast({ variant: "error", title: res.error });
        return;
      }

      setImageUrl(res.publicUrl);
      showToast({
        variant: "success",
        title: "تم رفع غلاف الكتاب بنجاح",
      });
    } finally {
      setIsUploadingCover(false);
      e.target.value = "";
    }
  }

  async function handleExtraImagesSelect(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    setIsUploadingGallery(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        if (galleryImages.length + uploadedUrls.length >= 12) break;
        const compressed = await compressImageForUpload(file, {
          maxDimension: 1400,
          quality: 0.84,
        });
        const fd = new FormData();
        fd.append("folder", "portfolio");
        fd.append("file", compressed);

        const res = await uploadPublicSiteMediaAction(fd);
        if (res.ok) {
          uploadedUrls.push(res.publicUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        setGalleryImages((prev) =>
          Array.from(new Set([...prev, ...uploadedUrls])).slice(0, 12),
        );
        showToast({
          variant: "success",
          title: `تم رفع ${uploadedUrls.length} صورة إضافية بنجاح`,
        });
      }
    } finally {
      setIsUploadingGallery(false);
      e.target.value = "";
    }
  }

  function moveExtraImage(idx: number, direction: -1 | 1) {
    setGalleryImages((prev) => {
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = temp;
      return next;
    });
  }

  function removeExtraImage(idx: number) {
    setGalleryImages((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    startTransition(async () => {
      const fd = new FormData();
      fd.append("titleAr", titleAr);
      fd.append("titleEn", titleEn);
      fd.append("shortSummaryAr", shortSummaryAr);
      fd.append("storyInterestsAr", storyInterestsAr);
      fd.append("storyIdeaAr", storyIdeaAr);
      fd.append("storyHeroAr", storyHeroAr);
      fd.append("imageUrl", imageUrl);
      fd.append("galleryImages", JSON.stringify(galleryImages));
      fd.append("published", String(published));

      const res = await savePortfolioStoryAction(fd);
      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذر حفظ القصة.",
        });
        return;
      }

      showToast({
        variant: "success",
        title: "تمت إضافة الكتاب بنجاح!",
      });
      setImageUrl("");
      setGalleryImages([]);
      setTitleAr("");
      setTitleEn("");
      setShortSummaryAr("");
      setStoryInterestsAr("");
      setStoryIdeaAr("");
      setStoryHeroAr("");
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-6 shadow-2xs"
    >
      <div className="flex items-center gap-2 border-b border-border/70 pb-3">
        <PlusCircle className="h-5 w-5 text-primary-500" aria-hidden="true" />
        <h2 className="text-lg font-extrabold text-foreground">
          إضافة كتاب جديد لمعرض الأعمال (أعمالنا)
        </h2>
      </div>

      {/* 1. Book Cover (Always #1 on shelf & inside open book modal) */}
      <div className="flex flex-col gap-2 rounded-xl border border-border/70 bg-background p-4">
        <span className="text-sm font-extrabold text-foreground">
          غلاف الكتاب * (يظهر على الرف وكأول صورة داخل الكتاب)
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-28 w-36 overflow-hidden rounded-xl border border-border bg-surface">
            {imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={imageUrl}
                alt="معاينة غلاف الكتاب"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
                لا يوجد غلاف
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-primary-500/40 bg-primary-50 px-4 py-2 text-xs font-extrabold text-primary-700 hover:bg-primary-100">
              {isUploadingCover ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isUploadingCover ? "جاري رفع الغلاف..." : "رفع غلاف الكتاب"}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCoverSelect}
                disabled={isUploadingCover || isPending}
                className="sr-only"
              />
            </label>
            <span className="text-[11px] text-muted-foreground">
              المقاس الإرشادي للغلاف 1200×900 بكسل بنسبة 4:3 (JPG / PNG / WebP)
            </span>
          </div>
        </div>
      </div>

      {/* 2. Optional Extra Book Images (multi-upload, preview, reorder, delete) */}
      <div className="flex flex-col gap-3 rounded-xl border border-border/70 bg-background p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="flex items-center gap-1.5 text-sm font-extrabold text-foreground">
              <Images className="h-4 w-4 text-primary-500" aria-hidden="true" />
              <span>صور إضافية للكتاب (اختياري)</span>
            </span>
            <p className="text-[11px] text-muted-foreground">
              صفحات تلوين أو لقطات إضافية تظهر بعد الغلاف داخل نافذة الكتاب
              المفتوح بالترتيب الذي تختاره.
            </p>
          </div>

          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-extrabold text-foreground hover:bg-primary-50">
            {isUploadingGallery ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-4 w-4 text-primary-500" aria-hidden="true" />
            )}
            <span>
              {isUploadingGallery ? "جاري الرفع..." : "إضافة صور للكتاب"}
            </span>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleExtraImagesSelect}
              disabled={isUploadingGallery || isPending}
              className="sr-only"
            />
          </label>
        </div>

        {galleryImages.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {galleryImages.map((url, idx) => (
              <div
                key={url}
                className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-surface p-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  alt={`صورة إضافية ${idx + 1}`}
                  className="h-20 w-24 rounded-lg object-cover"
                />
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveExtraImage(idx, -1)}
                    aria-label="تقديم الصورة"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-primary-50 disabled:opacity-40"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === galleryImages.length - 1}
                    onClick={() => moveExtraImage(idx, 1)}
                    aria-label="تأخير الصورة"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-background text-foreground hover:bg-primary-50 disabled:opacity-40"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeExtraImage(idx)}
                    aria-label="حذف الصورة"
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md bg-error/10 text-error hover:bg-error/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-foreground">
            اسم الكتاب / العمل (بالعربية) *
          </label>
          <input
            type="text"
            required
            value={titleAr}
            onChange={(e) => setTitleAr(e.target.value)}
            placeholder="مثال: كتاب تلوين عالم أنوشة"
            className="h-11 rounded-xl border border-border bg-surface-muted/60 px-3 text-sm text-foreground"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-foreground">
            اسم الكتاب بالإنجليزية (اختياري)
          </label>
          <input
            type="text"
            dir="ltr"
            value={titleEn}
            onChange={(e) => setTitleEn(e.target.value)}
            placeholder="e.g. Anousha's Coloring World"
            className="h-11 rounded-xl border border-border bg-surface-muted/60 px-3 text-start text-sm text-foreground"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-bold text-foreground">
          نبذة قصيرة (تظهر تحت الكتاب على الرف وفي بداية النافذة)
        </label>
        <input
          type="text"
          value={shortSummaryAr}
          onChange={(e) => setShortSummaryAr(e.target.value)}
          placeholder="مثال: رحلة مبهجة بين القطط والأميرات والفضاء"
          className="h-11 rounded-xl border border-border bg-surface-muted/60 px-3 text-sm text-foreground"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-foreground">
            اهتمامات بطل القصة (اختياري)
          </label>
          <textarea
            rows={3}
            value={storyInterestsAr}
            onChange={(e) => setStoryInterestsAr(e.target.value)}
            placeholder="ماذا يحب بطل الكتاب؟"
            className="rounded-xl border border-border bg-surface-muted/60 p-3 text-sm text-foreground"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-foreground">
            إزاي حوّلنا اهتماماته لفكرة؟ (اختياري)
          </label>
          <textarea
            rows={3}
            value={storyIdeaAr}
            onChange={(e) => setStoryIdeaAr(e.target.value)}
            placeholder="كيف صممنا سيناريو الصفحات؟"
            className="rounded-xl border border-border bg-surface-muted/60 p-3 text-sm text-foreground"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-bold text-foreground">
            إزاي بقى بطل الحكاية؟ (اختياري)
          </label>
          <textarea
            rows={3}
            value={storyHeroAr}
            onChange={(e) => setStoryHeroAr(e.target.value)}
            placeholder="كيف ظهرت شخصيته في الكتاب؟"
            className="rounded-xl border border-border bg-surface-muted/60 p-3 text-sm text-foreground"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-foreground">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="h-4 w-4 accent-primary-500"
          />
          <span>نشر العمل مباشرةً في صفحة أعمالنا</span>
        </label>

        <button
          type="submit"
          disabled={isPending || isUploadingCover || isUploadingGallery}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-primary-500 px-6 py-2.5 text-sm font-extrabold text-white shadow-xs hover:bg-primary-600 disabled:opacity-60"
        >
          {isPending && (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          )}
          <span>حفظ ونشر الكتاب</span>
        </button>
      </div>
    </form>
  );
}
