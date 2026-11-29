"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Home,
  ImagePlus,
  Images,
  Loader2,
  Trash2,
} from "lucide-react";
import type { PortfolioEntryRow } from "@/lib/supabase/types";
import { compressImageForUpload } from "@/lib/image-compression";
import { useToast } from "@/components/shared/toast-provider";
import {
  deletePortfolioItemAction,
  togglePortfolioHomeAction,
  togglePortfolioPublishAction,
  updatePortfolioCoverImageAction,
  updatePortfolioGalleryAction,
  updatePortfolioHomeOrderAction,
  uploadPublicSiteMediaAction,
} from "./media-actions";

interface PortfolioAdminCardProps {
  item: PortfolioEntryRow;
  totalHomeSelected: number;
}

export function PortfolioAdminCard({
  item,
  totalHomeSelected,
}: PortfolioAdminCardProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isPending, startTransition] = useTransition();
  const [showOnHome, setShowOnHome] = useState(Boolean(item.show_on_home));
  const [homeOrder, setHomeOrder] = useState<number>(
    item.home_sort_order && item.home_sort_order > 0 ? item.home_sort_order : 1,
  );
  const [published, setPublished] = useState(Boolean(item.published));
  const [coverUrl, setCoverUrl] = useState(item.image_url);
  const [galleryImages, setGalleryImages] = useState<string[]>(
    Array.isArray(item.gallery_images)
      ? item.gallery_images.filter(
          (u): u is string => typeof u === "string" && u.trim().length > 0,
        )
      : [],
  );
  const [galleryOpen, setGalleryOpen] = useState(false);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const extraInputRef = useRef<HTMLInputElement | null>(null);

  function handleToggleHome() {
    const nextValue = !showOnHome;

    if (nextValue && totalHomeSelected >= 3) {
      showToast({
        variant: "error",
        title: "الحد الأقصى للرئيسية 3 كتب فقط",
        description:
          "يرجى إزالة أحد الكتب الثلاثة المختارة للرئيسية أولاً قبل إضافة كتاب جديد.",
      });
      return;
    }

    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("showOnHome", String(nextValue));
      const res = await togglePortfolioHomeAction(fd);

      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذر تحديث اختيار الصفحة الرئيسية.",
        });
        return;
      }

      setShowOnHome(nextValue);
      showToast({
        variant: "success",
        title: nextValue
          ? "تمت إضافة الكتاب إلى الصفحة الرئيسية"
          : "تمت إزالة الكتاب من الصفحة الرئيسية",
      });
      router.refresh();
    });
  }

  function handleOrderChange(nextOrder: number) {
    setHomeOrder(nextOrder);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("homeSortOrder", String(nextOrder));
      const res = await updatePortfolioHomeOrderAction(fd);
      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذر حفظ الترتيب.",
        });
        return;
      }
      showToast({
        variant: "success",
        title: `تم تحديث الترتيب في الرئيسية إلى #${nextOrder}`,
      });
      router.refresh();
    });
  }

  function handleTogglePublish() {
    const nextPublished = !published;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("published", String(nextPublished));
      const res = await togglePortfolioPublishAction(fd);
      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذر تحديث حالة النشر.",
        });
        return;
      }
      setPublished(nextPublished);
      showToast({
        variant: "success",
        title: nextPublished
          ? "تم نشر العمل في المعرض"
          : "تم تحويل العمل إلى مسودة (مخفي)",
      });
      router.refresh();
    });
  }

  function handleDelete() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", item.id);
      const res = await deletePortfolioItemAction(fd);
      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذر حذف العمل.",
        });
        return;
      }
      showToast({
        variant: "success",
        title: "تم حذف العمل بنجاح",
      });
      router.refresh();
    });
  }

  function handleCoverFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    startTransition(async () => {
      const compressed = await compressImageForUpload(file, {
        maxDimension: 1400,
        quality: 0.84,
      });
      const uploadFd = new FormData();
      uploadFd.set("file", compressed);
      uploadFd.set("folder", "portfolio");
      const uploadRes = await uploadPublicSiteMediaAction(uploadFd);

      if (!uploadRes.ok) {
        showToast({ variant: "error", title: uploadRes.error });
        return;
      }

      const updateFd = new FormData();
      updateFd.set("id", item.id);
      updateFd.set("imageUrl", uploadRes.publicUrl);
      const updateRes = await updatePortfolioCoverImageAction(updateFd);

      if (!updateRes.ok) {
        showToast({
          variant: "error",
          title: updateRes.error ?? "تعذر حفظ صورة الغلاف.",
        });
        return;
      }

      setCoverUrl(uploadRes.publicUrl);
      showToast({
        variant: "success",
        title: "تم تحديث غلاف الكتاب بنجاح",
        description:
          "سيظهر الغلاف الجديد فورًا على الرف وكأول صورة داخل نافذة الكتاب.",
      });
      router.refresh();
    });

    e.target.value = "";
  }

  function persistGallery(nextGallery: string[], successMsg: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("galleryImages", JSON.stringify(nextGallery));
      const res = await updatePortfolioGalleryAction(fd);

      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذر تحديث الصور الإضافية.",
        });
        return;
      }

      setGalleryImages(nextGallery);
      showToast({ variant: "success", title: successMsg });
      router.refresh();
    });
  }

  function handleAddExtraPhotos(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    startTransition(async () => {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        if (galleryImages.length + uploadedUrls.length >= 12) break;
        const compressed = await compressImageForUpload(file, {
          maxDimension: 1400,
          quality: 0.84,
        });
        const uploadFd = new FormData();
        uploadFd.set("file", compressed);
        uploadFd.set("folder", "portfolio");
        const res = await uploadPublicSiteMediaAction(uploadFd);
        if (res.ok) {
          uploadedUrls.push(res.publicUrl);
        }
      }

      if (uploadedUrls.length === 0) {
        showToast({
          variant: "error",
          title: "تعذر رفع الصور الإضافية.",
        });
        return;
      }

      const nextGallery = Array.from(
        new Set([...galleryImages, ...uploadedUrls]),
      ).slice(0, 12);

      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("galleryImages", JSON.stringify(nextGallery));
      const saveRes = await updatePortfolioGalleryAction(fd);

      if (!saveRes.ok) {
        showToast({
          variant: "error",
          title: saveRes.error ?? "تعذر حفظ الصور الإضافية.",
        });
        return;
      }

      setGalleryImages(nextGallery);
      showToast({
        variant: "success",
        title: `تمت إضافة ${uploadedUrls.length} صورة إضافية للكتاب`,
      });
      router.refresh();
    });

    e.target.value = "";
  }

  function moveGalleryImage(idx: number, direction: -1 | 1) {
    const target = idx + direction;
    if (target < 0 || target >= galleryImages.length) return;
    const next = [...galleryImages];
    const temp = next[idx]!;
    next[idx] = next[target]!;
    next[target] = temp;
    persistGallery(next, "تم تحديث ترتيب صور الكتاب");
  }

  function removeGalleryImage(idx: number) {
    const next = galleryImages.filter((_, i) => i !== idx);
    persistGallery(next, "تم حذف الصورة الإضافية");
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-2xs">
      <div className="relative aspect-[4/3] w-full bg-primary-50">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverUrl}
          alt={item.title_ar}
          className="h-full w-full object-cover"
        />

        {/* Status & Home Badges */}
        <div className="absolute top-2.5 end-2.5 flex flex-wrap items-center gap-1.5">
          {showOnHome && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#6324C5] px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
              <Home className="h-3 w-3" aria-hidden="true" />
              <span>الرئيسية #{homeOrder}</span>
            </span>
          )}
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
              published
                ? "bg-success text-white"
                : "bg-foreground/75 text-white"
            }`}
          >
            {published ? "منشور" : "مسودة (مخفي)"}
          </span>
        </div>

        {/* Quick Cover Replace Button */}
        <input
          ref={coverInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={handleCoverFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={isPending}
          onClick={() => coverInputRef.current?.click()}
          className="absolute bottom-2.5 start-2.5 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-white/95 px-3 text-[11px] font-extrabold text-[#241747] shadow-sm backdrop-blur-xs hover:bg-[#F3EAFF] hover:text-[#6324C5] disabled:opacity-60"
        >
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>تغيير غلاف الكتاب</span>
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div>
          <h3 className="text-base font-extrabold text-foreground">
            {item.title_ar}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {item.short_summary_ar || item.description_ar || "—"}
          </p>
        </div>

        {/* Extra Book Images Manager Toggle */}
        <div className="rounded-xl border border-border/70 bg-surface p-2.5">
          <button
            type="button"
            onClick={() => setGalleryOpen((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between gap-2 text-xs font-extrabold text-foreground"
          >
            <span className="inline-flex items-center gap-1.5">
              <Images className="h-3.5 w-3.5 text-primary-500" aria-hidden="true" />
              <span>صور إضافية للكتاب ({galleryImages.length})</span>
            </span>
            {galleryOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>

          {galleryOpen && (
            <div className="mt-3 flex flex-col gap-2.5 border-t border-border/60 pt-2.5">
              <p className="text-[11px] text-muted-foreground">
                غلاف الكتاب يظهر دائمًا في المركز الأول، تليه هذه الصور بنفس
                الترتيب.
              </p>

              <input
                ref={extraInputRef}
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAddExtraPhotos}
                className="hidden"
              />
              <button
                type="button"
                disabled={isPending}
                onClick={() => extraInputRef.current?.click()}
                className="inline-flex h-8 w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-primary-500/40 bg-primary-50 px-3 text-[11px] font-extrabold text-primary-700 hover:bg-primary-100 disabled:opacity-60"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>رفع صور إضافية</span>
              </button>

              {galleryImages.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {galleryImages.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="flex flex-col items-center gap-1 rounded-lg border border-border bg-background p-1.5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={url}
                        alt={`صورة إضافية ${idx + 1}`}
                        className="h-16 w-full rounded object-cover"
                      />
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isPending || idx === 0}
                          onClick={() => moveGalleryImage(idx, -1)}
                          aria-label="تقديم الصورة"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-border bg-surface text-foreground hover:bg-primary-50 disabled:opacity-40"
                        >
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            isPending || idx === galleryImages.length - 1
                          }
                          onClick={() => moveGalleryImage(idx, 1)}
                          aria-label="تأخير الصورة"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-border bg-surface text-foreground hover:bg-primary-50 disabled:opacity-40"
                        >
                          <ArrowLeft className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => removeGalleryImage(idx)}
                          aria-label="حذف الصورة"
                          className="flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-error/10 text-error hover:bg-error/20"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Homepage Featured Toggle & Sort Order */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-surface p-2.5">
          <button
            type="button"
            disabled={isPending}
            onClick={handleToggleHome}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold transition-colors disabled:opacity-60 ${
              showOnHome
                ? "bg-[#6324C5] text-white hover:bg-[#541CA9]"
                : "border border-border bg-background text-foreground hover:bg-primary-50"
            }`}
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {showOnHome ? "معروض في الرئيسية" : "عرض في الرئيسية"}
            </span>
          </button>

          {showOnHome && (
            <label className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground">
              <span>الترتيب:</span>
              <select
                value={homeOrder}
                disabled={isPending}
                onChange={(e) => handleOrderChange(Number(e.target.value))}
                className="h-8 rounded-lg border border-border bg-background px-2 text-xs font-extrabold text-foreground"
              >
                {[1, 2, 3].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Publish & Delete Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <button
            type="button"
            disabled={isPending}
            onClick={handleTogglePublish}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-bold text-foreground hover:bg-primary-50 disabled:opacity-60"
          >
            {published ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إخفاء</span>
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>نشر</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={handleDelete}
            aria-label={`حذف ${item.title_ar}`}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-lg bg-error/10 px-3 text-xs font-bold text-error hover:bg-error/20 disabled:opacity-60"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>حذف</span>
          </button>
        </div>
      </div>
    </article>
  );
}
