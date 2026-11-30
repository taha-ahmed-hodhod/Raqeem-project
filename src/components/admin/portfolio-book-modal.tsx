"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronDown,
  ImagePlus,
  Images,
  Loader2,
  RefreshCw,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import type { PortfolioEntryRow } from "@/lib/supabase/types";
import { compressImageForUpload } from "@/lib/image-compression";
import { useToast } from "@/components/shared/toast-provider";
import {
  cleanupTempPortfolioMediaAction,
  savePortfolioStoryAction,
  uploadPublicSiteMediaAction,
  type UploadPublicMediaResult,
} from "@/features/admin/media-actions";
import { cn } from "@/lib/utils";

type UploadStatus = "ready" | "preparing" | "uploading" | "error";

interface GallerySlot {
  slotId: string;
  previewUrl: string;
  uploadedUrl: string | null;
  storagePath: string | null;
  isNewTemp: boolean;
  status: UploadStatus;
  error?: string;
  file?: File;
}

interface CoverState {
  previewUrl: string;
  uploadedUrl: string;
  storagePath: string | null;
  isNewTemp: boolean;
  status: UploadStatus;
  error?: string;
  file?: File;
}

interface PortfolioBookModalProps {
  open: boolean;
  mode: "create" | "edit";
  book: PortfolioEntryRow | null;
  onClose: () => void;
  onSaved: () => void;
  uploadHandler?: (fd: FormData) => Promise<UploadPublicMediaResult>;
  saveHandler?: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
  cleanupHandler?: (paths: string[]) => Promise<{ ok: boolean }>;
}

function makeSlotId(): string {
  return `slot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function PortfolioBookModal({
  open,
  mode,
  book,
  onClose,
  onSaved,
  uploadHandler,
  saveHandler,
  cleanupHandler,
}: PortfolioBookModalProps) {
  const { showToast } = useToast();
  const isEdit = mode === "edit" && Boolean(book);

  const [titleAr, setTitleAr] = useState(book?.title_ar ?? book?.title ?? "");
  const [titleEn, setTitleEn] = useState(
    book?.title_en && book.title_en !== (book.title_ar ?? book.title)
      ? book.title_en
      : "",
  );
  const [shortSummaryAr, setShortSummaryAr] = useState(
    book?.short_summary_ar ?? book?.description_ar ?? "",
  );
  const [storyInterestsAr, setStoryInterestsAr] = useState(
    book?.story_interests_ar ?? "",
  );
  const [storyIdeaAr, setStoryIdeaAr] = useState(book?.story_idea_ar ?? "");
  const [storyHeroAr, setStoryHeroAr] = useState(book?.story_hero_ar ?? "");
  const [published, setPublished] = useState(
    book ? Boolean(book.published) : true,
  );
  const [homeSortOrder, setHomeSortOrder] = useState<number>(
    book?.home_sort_order && book.home_sort_order > 0
      ? book.home_sort_order
      : 1,
  );
  const [storyExpanded, setStoryExpanded] = useState(
    Boolean(
      book?.story_interests_ar ||
        book?.story_idea_ar ||
        book?.story_hero_ar ||
        book?.show_on_home,
    ),
  );

  const [cover, setCover] = useState<CoverState>(() => ({
    previewUrl: book?.image_url ?? "",
    uploadedUrl: book?.image_url ?? "",
    storagePath: null,
    isNewTemp: false,
    status: "ready",
  }));

  const [gallery, setGallery] = useState<GallerySlot[]>(() => {
    const existing = Array.isArray(book?.gallery_images)
      ? book.gallery_images.filter(
          (u): u is string => typeof u === "string" && u.trim().length > 0,
        )
      : [];
    return existing.map((url, idx) => ({
      slotId: `existing-${idx}-${url.slice(-8)}`,
      previewUrl: url,
      uploadedUrl: url,
      storagePath: null,
      isNewTemp: false,
      status: "ready",
    }));
  });

  const [fieldErrors, setFieldErrors] = useState<{
    titleAr?: string;
    shortSummaryAr?: string;
    cover?: string;
    form?: string;
  }>({});
  const [isSaving, setIsSaving] = useState(false);

  // Track all newly uploaded temp storage paths during this modal session for safe cancel cleanup
  const tempUploadedPathsRef = useRef<string[]>([]);
  const blobUrlsRef = useRef<string[]>([]);

  // Lock background scroll and preserve scrollY on open/close
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const scrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !isSaving) {
        void handleCancel();
      }
    }
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      window.scrollTo({ top: scrollY, behavior: "instant" });
      for (const blobUrl of blobUrlsRef.current) {
        URL.revokeObjectURL(blobUrl);
      }
      blobUrlsRef.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isSaving]);

  async function processAndUploadCover(file: File) {
    const localPreview =
      typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
        ? URL.createObjectURL(file)
        : "";
    if (localPreview) blobUrlsRef.current.push(localPreview);

    setFieldErrors((prev) => ({ ...prev, cover: undefined }));
    setCover((prev) => ({
      previewUrl: localPreview || prev.previewUrl,
      uploadedUrl: prev.uploadedUrl,
      storagePath: prev.storagePath,
      isNewTemp: prev.isNewTemp,
      status: "preparing",
      error: undefined,
      file,
    }));

    try {
      const prepared = await compressImageForUpload(file, {
        maxDimension: 1400,
        quality: 0.84,
      });

      setCover((prev) => ({ ...prev, status: "uploading" }));

      const fd = new FormData();
      fd.set("folder", "portfolio");
      fd.set("imageRole", "cover");
      fd.set("file", prepared);

      const uploader = uploadHandler ?? uploadPublicSiteMediaAction;
      const res = await uploader(fd);

      if (!res.ok) {
        setCover((prev) => ({
          ...prev,
          status: "error",
          error: res.error || "تعذّر رفع صورة الغلاف.",
        }));
        return;
      }

      tempUploadedPathsRef.current.push(res.path);
      setCover({
        previewUrl: res.publicUrl,
        uploadedUrl: res.publicUrl,
        storagePath: res.path,
        isNewTemp: true,
        status: "ready",
      });
    } catch {
      setCover((prev) => ({
        ...prev,
        status: "error",
        error: "تعذّر تجهيز أو رفع صورة الغلاف. يمكنك إعادة المحاولة.",
      }));
    }
  }

  async function uploadSingleGallerySlot(slotId: string, file: File) {
    setGallery((prev) =>
      prev.map((s) =>
        s.slotId === slotId
          ? { ...s, status: "preparing", error: undefined, file }
          : s,
      ),
    );

    try {
      const prepared = await compressImageForUpload(file, {
        maxDimension: 1600,
        quality: 0.84,
      });

      setGallery((prev) =>
        prev.map((s) =>
          s.slotId === slotId ? { ...s, status: "uploading" } : s,
        ),
      );

      const fd = new FormData();
      fd.set("folder", "portfolio");
      fd.set("imageRole", "gallery");
      fd.set("file", prepared);

      const uploader = uploadHandler ?? uploadPublicSiteMediaAction;
      const res = await uploader(fd);

      if (!res.ok) {
        setGallery((prev) =>
          prev.map((s) =>
            s.slotId === slotId
              ? {
                  ...s,
                  status: "error",
                  error: res.error || "تعذّر رفع الصورة.",
                }
              : s,
          ),
        );
        return;
      }

      tempUploadedPathsRef.current.push(res.path);
      setGallery((prev) =>
        prev.map((s) =>
          s.slotId === slotId
            ? {
                ...s,
                previewUrl: res.publicUrl,
                uploadedUrl: res.publicUrl,
                storagePath: res.path,
                isNewTemp: true,
                status: "ready",
                error: undefined,
              }
            : s,
        ),
      );
    } catch {
      setGallery((prev) =>
        prev.map((s) =>
          s.slotId === slotId
            ? {
                ...s,
                status: "error",
                error: "فشل تجهيز أو رفع هذه الصورة.",
              }
            : s,
        ),
      );
    }
  }

  function handleAddGalleryFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (files.length === 0) return;

    const available = Math.max(0, 12 - gallery.length);
    const selected = files.slice(0, available);
    if (selected.length === 0) {
      showToast({
        variant: "error",
        title: "الحد الأقصى للصور الإضافية هو ١٢ صورة.",
      });
      return;
    }

    // Pre-allocate slots in EXACT selection order before async uploads begin!
    const newSlots: GallerySlot[] = selected.map((file) => {
      const localPreview =
        typeof URL !== "undefined" && typeof URL.createObjectURL === "function"
          ? URL.createObjectURL(file)
          : "";
      if (localPreview) blobUrlsRef.current.push(localPreview);
      return {
        slotId: makeSlotId(),
        previewUrl: localPreview,
        uploadedUrl: null,
        storagePath: null,
        isNewTemp: true,
        status: "preparing",
        file,
      };
    });

    setGallery((prev) => [...prev, ...newSlots]);

    // Upload concurrently; each slot updates in place so selection order never shifts
    for (const slot of newSlots) {
      if (slot.file) {
        void uploadSingleGallerySlot(slot.slotId, slot.file);
      }
    }
  }

  function moveGallerySlot(idx: number, direction: -1 | 1) {
    setGallery((prev) => {
      const target = idx + direction;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const temp = next[idx]!;
      next[idx] = next[target]!;
      next[target] = temp;
      return next;
    });
  }

  function removeGallerySlot(slotId: string) {
    setGallery((prev) => prev.filter((s) => s.slotId !== slotId));
  }

  async function handleCancel() {
    if (isSaving) return;
    const tempPaths = [...tempUploadedPathsRef.current];
    tempUploadedPathsRef.current = [];
    if (tempPaths.length > 0) {
      const cleaner = cleanupHandler ?? cleanupTempPortfolioMediaAction;
      void cleaner(tempPaths);
    }
    onClose();
  }

  const hasPendingUploads =
    cover.status === "preparing" ||
    cover.status === "uploading" ||
    gallery.some((s) => s.status === "preparing" || s.status === "uploading");

  const hasUploadErrors =
    cover.status === "error" || gallery.some((s) => s.status === "error");

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving || hasPendingUploads || hasUploadErrors) return;

    const nextErrors: typeof fieldErrors = {};
    if (!titleAr.trim() || titleAr.trim().length < 2) {
      nextErrors.titleAr = "يرجى إدخال اسم الكتاب بالعربية (حرفان على الأقل).";
    }
    if (!shortSummaryAr.trim()) {
      nextErrors.shortSummaryAr = "يرجى كتابة نبذة قصيرة عن الكتاب.";
    }
    if (!cover.uploadedUrl || !cover.uploadedUrl.startsWith("https://")) {
      nextErrors.cover = "يرجى رفع صورة غلاف للكتاب قبل الحفظ.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setIsSaving(true);

    try {
      const finalGalleryUrls = gallery
        .map((s) => s.uploadedUrl)
        .filter((u): u is string => Boolean(u && u.startsWith("https://")));

      const fd = new FormData();
      if (isEdit && book) {
        fd.set("id", book.id);
      }
      fd.set("titleAr", titleAr.trim());
      fd.set("titleEn", titleEn.trim());
      fd.set("shortSummaryAr", shortSummaryAr.trim());
      fd.set("storyInterestsAr", storyInterestsAr.trim());
      fd.set("storyIdeaAr", storyIdeaAr.trim());
      fd.set("storyHeroAr", storyHeroAr.trim());
      fd.set("imageUrl", cover.uploadedUrl);
      fd.set("galleryImages", JSON.stringify(finalGalleryUrls));
      fd.set("published", String(published));
      if (isEdit && book?.show_on_home && published) {
        fd.set("homeSortOrder", String(homeSortOrder));
      }

      const saver = saveHandler ?? savePortfolioStoryAction;
      const res = await saver(fd);

      if (!res.ok) {
        setFieldErrors({
          form: res.error ?? "تعذّر حفظ الكتاب. يرجى المحاولة مرة أخرى.",
        });
        setIsSaving(false);
        return;
      }

      // Clean up any temp files uploaded during this session that were NOT kept in final save
      const keptUrls = new Set([cover.uploadedUrl, ...finalGalleryUrls]);
      const unusedTempPaths = tempUploadedPathsRef.current.filter((p) => {
        for (const u of keptUrls) {
          if (u.includes(p)) return false;
        }
        return true;
      });
      tempUploadedPathsRef.current = [];
      if (unusedTempPaths.length > 0) {
        const cleaner = cleanupHandler ?? cleanupTempPortfolioMediaAction;
        void cleaner(unusedTempPaths);
      }

      showToast({
        variant: "success",
        title: isEdit ? "تم حفظ التغييرات بنجاح" : "تمت إضافة الكتاب بنجاح",
      });
      setIsSaving(false);
      onSaved();
    } catch {
      setFieldErrors({
        form: "حدث خطأ أثناء الاتصال. تم الاحتفاظ بتعديلاتك، حاول مرة أخرى.",
      });
      setIsSaving(false);
    }
  }

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-[#241747]/50 p-2.5 backdrop-blur-[2px] sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) void handleCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="portfolio-modal-title"
        dir="rtl"
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E6DAF5] bg-white shadow-[0_28px_70px_-14px_rgba(36,23,71,0.38)]"
      >
        {/* ================= Fixed Modal Header ================= */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#EFE8F8] bg-[#FAF6FF] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3EAFF] text-[#6324C5]">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2
              id="portfolio-modal-title"
              className="text-lg font-black text-[#241747] sm:text-xl"
            >
              {isEdit ? "تعديل الكتاب" : "إضافة كتاب جديد"}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void handleCancel()}
            disabled={isSaving}
            aria-label="إغلاق النافذة"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-[#43158C] shadow-2xs ring-1 ring-[#E8E1F2] hover:bg-[#F3EAFF] disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* ================= Scrollable Form Body ================= */}
        <form
          id="portfolio-book-form"
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
            {fieldErrors.form && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-2xl border border-[#D92D4B]/35 bg-[#FFF5F7] px-4 py-3 text-xs font-bold text-[#B4233C]"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{fieldErrors.form}</span>
              </div>
            )}

            {/* Top Split: Right = Book Info, Left = Cover & Gallery */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Right Column: Book Metadata */}
              <div className="flex flex-col gap-4 lg:col-span-6">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="book-title-ar"
                    className="text-xs font-extrabold text-[#43158C]"
                  >
                    اسم الكتاب (بالعربية) *
                  </label>
                  <input
                    id="book-title-ar"
                    type="text"
                    value={titleAr}
                    onChange={(e) => {
                      setTitleAr(e.target.value);
                      if (fieldErrors.titleAr) {
                        setFieldErrors((p) => ({ ...p, titleAr: undefined }));
                      }
                    }}
                    placeholder="مثال: كتاب تلوين طه"
                    className={cn(
                      "h-11 rounded-xl border bg-[#FAF7FF] px-3.5 text-sm font-bold text-[#241747] focus:bg-white focus:outline-none",
                      fieldErrors.titleAr
                        ? "border-[#D92D4B] focus:border-[#D92D4B]"
                        : "border-[#E6DAF5] focus:border-[#6324C5]",
                    )}
                  />
                  {fieldErrors.titleAr && (
                    <span className="text-xs font-bold text-[#D92D4B]">
                      {fieldErrors.titleAr}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="book-title-en"
                    className="text-xs font-extrabold text-[#43158C]"
                  >
                    اسم الكتاب (بالإنجليزية) (اختياري)
                  </label>
                  <input
                    id="book-title-en"
                    type="text"
                    dir="ltr"
                    value={titleEn}
                    onChange={(e) => setTitleEn(e.target.value)}
                    placeholder="Taha's Coloring Book"
                    className="h-11 rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] px-3.5 text-left text-sm font-semibold text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="book-summary-ar"
                    className="text-xs font-extrabold text-[#43158C]"
                  >
                    نبذة قصيرة *
                  </label>
                  <textarea
                    id="book-summary-ar"
                    rows={4}
                    value={shortSummaryAr}
                    onChange={(e) => {
                      setShortSummaryAr(e.target.value);
                      if (fieldErrors.shortSummaryAr) {
                        setFieldErrors((p) => ({
                          ...p,
                          shortSummaryAr: undefined,
                        }));
                      }
                    }}
                    placeholder="وصف قصير يظهر للزائر تحت اسم الكتاب..."
                    className={cn(
                      "rounded-xl border bg-[#FAF7FF] p-3.5 text-sm leading-relaxed text-[#241747] focus:bg-white focus:outline-none",
                      fieldErrors.shortSummaryAr
                        ? "border-[#D92D4B] focus:border-[#D92D4B]"
                        : "border-[#E6DAF5] focus:border-[#6324C5]",
                    )}
                  />
                  {fieldErrors.shortSummaryAr && (
                    <span className="text-xs font-bold text-[#D92D4B]">
                      {fieldErrors.shortSummaryAr}
                    </span>
                  )}
                </div>
              </div>

              {/* Left Column: Cover Image + Extra Interior Images */}
              <div className="flex flex-col gap-4 lg:col-span-6">
                {/* Cover Upload Box */}
                <div className="flex flex-col gap-2.5 rounded-2xl border border-[#EAE0F6] bg-[#FAF7FF] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#43158C]">
                      غلاف الكتاب *
                    </span>
                    <span className="text-[11px] font-semibold text-[#7D7096]">
                      ١٢٠٠ × ٩٠٠ بكسل (٤:٣)
                    </span>
                  </div>

                  <div className="flex flex-col items-center gap-3 sm:flex-row">
                    <div className="relative flex h-36 w-28 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#DFD2F2] bg-white p-1">
                      {cover.previewUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={cover.previewUrl}
                          alt="معاينة غلاف الكتاب"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="px-2 text-center text-[11px] font-bold text-[#9A8BB0]">
                          لا يوجد غلاف
                        </span>
                      )}

                      {(cover.status === "preparing" ||
                        cover.status === "uploading") && (
                        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/85 px-1 text-center">
                          <Loader2 className="h-5 w-5 animate-spin text-[#6324C5]" />
                          <span className="text-[10px] font-extrabold text-[#43158C]">
                            {cover.status === "preparing"
                              ? "تجهيز الصورة…"
                              : "رفع الصورة…"}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col items-center gap-2 text-center sm:items-start sm:text-right">
                      <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#CBB1F5] bg-white px-4 py-2 text-xs font-extrabold text-[#43158C] shadow-2xs transition-colors hover:bg-[#F3EAFF]">
                        <ImagePlus className="h-4 w-4 text-[#6324C5]" />
                        <span>
                          {cover.uploadedUrl
                            ? "استبدال الغلاف"
                            : "اختيار غلاف الكتاب"}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = "";
                            if (f) void processAndUploadCover(f);
                          }}
                          disabled={
                            cover.status === "preparing" ||
                            cover.status === "uploading" ||
                            isSaving
                          }
                          className="sr-only"
                        />
                      </label>

                      <p className="text-[11px] leading-relaxed text-[#625B75]">
                        يُضغط الغلاف تلقائيًا مع الحفاظ على وضوح العنوان والألوان
                        ونسبة الأبعاد.
                      </p>

                      {cover.status === "error" && (
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#D92D4B]">
                          <span>{cover.error}</span>
                          {cover.file && (
                            <button
                              type="button"
                              onClick={() =>
                                void processAndUploadCover(cover.file!)
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#D92D4B] px-2.5 py-1 text-[11px] font-extrabold text-white"
                            >
                              <RotateCcw className="h-3 w-3" />
                              <span>إعادة المحاولة</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {fieldErrors.cover && (
                    <span className="text-xs font-bold text-[#D92D4B]">
                      {fieldErrors.cover}
                    </span>
                  )}
                </div>

                {/* Extra Interior Images */}
                <div className="flex flex-col gap-2.5 rounded-2xl border border-[#EAE0F6] bg-[#FAF7FF] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold text-[#43158C]">
                      <Images className="h-4 w-4 text-[#6324C5]" />
                      <span>صور إضافية ({gallery.length})</span>
                    </span>

                    <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-xl bg-white px-3 py-1 text-xs font-extrabold text-[#43158C] ring-1 ring-[#DFD2F2] hover:bg-[#F3EAFF]">
                      <ImagePlus className="h-3.5 w-3.5 text-[#6324C5]" />
                      <span>إضافة صور</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleAddGalleryFiles}
                        disabled={isSaving}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {gallery.length === 0 ? (
                    <p className="text-[11px] text-[#7D7096]">
                      صفحات تلوين داخلية تظهر بعد الغلاف بالترتيب الذي تختاره.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2.5">
                      {gallery.map((slot, idx) => (
                        <div
                          key={slot.slotId}
                          className={cn(
                            "flex w-[92px] flex-col items-center gap-1.5 rounded-xl border bg-white p-1.5",
                            slot.status === "error"
                              ? "border-[#D92D4B]"
                              : "border-[#E6DAF5]",
                          )}
                        >
                          <div className="relative flex h-20 w-full items-center justify-center overflow-hidden rounded-lg bg-[#FAF7FF]">
                            {slot.previewUrl && (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={slot.previewUrl}
                                alt={`صورة داخلية ${idx + 1}`}
                                className="h-full w-full object-contain"
                              />
                            )}
                            {(slot.status === "preparing" ||
                              slot.status === "uploading") && (
                              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/85 text-center">
                                <Loader2 className="h-4 w-4 animate-spin text-[#6324C5]" />
                                <span className="mt-0.5 text-[9px] font-extrabold text-[#43158C]">
                                  {slot.status === "preparing"
                                    ? "تجهيز…"
                                    : "رفع…"}
                                </span>
                              </div>
                            )}
                            {slot.status === "error" && (
                              <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#FFF0F3]/95 p-1 text-center">
                                <AlertCircle className="h-4 w-4 text-[#D92D4B]" />
                                <span className="text-[9px] font-extrabold text-[#B4233C]">
                                  فشل الرفع
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex w-full items-center justify-between gap-0.5">
                            {slot.status === "error" && slot.file ? (
                              <button
                                type="button"
                                onClick={() =>
                                  void uploadSingleGallerySlot(
                                    slot.slotId,
                                    slot.file!,
                                  )
                                }
                                aria-label="إعادة محاولة رفع الصورة"
                                className="flex h-6 flex-1 cursor-pointer items-center justify-center rounded-md bg-[#D92D4B] text-[10px] font-bold text-white"
                              >
                                <RefreshCw className="h-3 w-3" />
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => moveGallerySlot(idx, -1)}
                                  aria-label="تقديم الصورة"
                                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[#E6DAF5] text-[#43158C] hover:bg-[#F3EAFF] disabled:opacity-35"
                                >
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === gallery.length - 1}
                                  onClick={() => moveGallerySlot(idx, 1)}
                                  aria-label="تأخير الصورة"
                                  className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[#E6DAF5] text-[#43158C] hover:bg-[#F3EAFF] disabled:opacity-35"
                                >
                                  <ArrowLeft className="h-3 w-3" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => removeGallerySlot(slot.slotId)}
                              aria-label="إزالة الصورة"
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md bg-[#FFF0F3] text-[#D92D4B] hover:bg-[#FDE2E7]"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ================= Full-Width Story Details Section ================= */}
            <div className="mt-5 overflow-hidden rounded-2xl border border-[#EAE0F6] bg-[#FAF7FF]">
              <button
                type="button"
                onClick={() => setStoryExpanded((p) => !p)}
                aria-expanded={storyExpanded}
                className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-right"
              >
                <span className="flex items-center gap-2 text-sm font-extrabold text-[#43158C]">
                  <BookOpen className="h-4 w-4 text-[#6324C5]" />
                  <span>تفاصيل القصة</span>
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-[#6324C5] transition-transform",
                    storyExpanded && "rotate-180",
                  )}
                />
              </button>

              {storyExpanded && (
                <div className="grid grid-cols-1 gap-4 border-t border-[#EFE8F8] bg-white p-4 sm:grid-cols-3">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="story-interests"
                      className="text-xs font-extrabold text-[#43158C]"
                    >
                      اهتمامات بطل القصة
                    </label>
                    <textarea
                      id="story-interests"
                      rows={3}
                      value={storyInterestsAr}
                      onChange={(e) => setStoryInterestsAr(e.target.value)}
                      placeholder="مثال: الفضاء، الديناصورات، الرسم..."
                      className="rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] p-3 text-xs leading-relaxed text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="story-idea"
                      className="text-xs font-extrabold text-[#43158C]"
                    >
                      إزاي حوّلنا اهتماماته لفكرة؟
                    </label>
                    <textarea
                      id="story-idea"
                      rows={3}
                      value={storyIdeaAr}
                      onChange={(e) => setStoryIdeaAr(e.target.value)}
                      placeholder="كيف صممنا المشاهد والرحلة..."
                      className="rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] p-3 text-xs leading-relaxed text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="story-hero"
                      className="text-xs font-extrabold text-[#43158C]"
                    >
                      إزاي بقى بطل الحكاية؟
                    </label>
                    <textarea
                      id="story-hero"
                      rows={3}
                      value={storyHeroAr}
                      onChange={(e) => setStoryHeroAr(e.target.value)}
                      placeholder="كيف ظهر بملامحه كبطل الكتاب..."
                      className="rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] p-3 text-xs leading-relaxed text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Home Shelf Order (shown ONLY when editing a book currently featured on Homepage) */}
                  {isEdit && book?.show_on_home && (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] px-3.5 py-2.5 sm:col-span-3">
                      <label
                        htmlFor="book-home-order"
                        className="text-xs font-extrabold text-[#43158C]"
                      >
                        الترتيب في الرئيسية:
                      </label>
                      <select
                        id="book-home-order"
                        value={homeSortOrder}
                        onChange={(e) =>
                          setHomeSortOrder(Number(e.target.value))
                        }
                        disabled={!published}
                        className="h-9 cursor-pointer rounded-lg border border-[#D8C5F5] bg-white px-3 text-xs font-extrabold text-[#43158C] disabled:opacity-50"
                      >
                        <option value={1}>الأول في الرف (#١)</option>
                        <option value={2}>الثاني في الرف (#٢)</option>
                        <option value={3}>الثالث في الرف (#٣)</option>
                      </select>
                      {!published && (
                        <span className="text-[11px] font-bold text-[#B76B00]">
                          إلغاء النشر سيخفي الكتاب من الرئيسية وصفحة «أعمالنا» معًا.
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ================= Fixed Modal Footer ================= */}
          <div className="flex shrink-0 flex-col gap-3 border-t border-[#EFE8F8] bg-[#FAF6FF] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-extrabold text-[#241747]">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="h-4 w-4 rounded accent-[#6324C5]"
              />
              <span>نشر في صفحة أعمالنا</span>
            </label>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => void handleCancel()}
                disabled={isSaving}
                className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E2D4F5] bg-white px-4 py-2 text-sm font-bold text-[#43158C] hover:bg-[#F3EAFF] disabled:opacity-50"
              >
                إلغاء
              </button>

              <button
                type="submit"
                disabled={isSaving || hasPendingUploads || hasUploadErrors}
                className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6324C5] px-6 py-2 text-sm font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(99,36,197,0.45)] transition-colors hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>جارٍ الحفظ…</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>{isEdit ? "حفظ التغييرات" : "حفظ الكتاب"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
