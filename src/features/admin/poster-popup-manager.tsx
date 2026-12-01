"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  ImagePlus,
  Link2,
  Loader2,
  Maximize2,
  Megaphone,
  RotateCcw,
  Save,
  X,
} from "lucide-react";
import type { PosterPopupSettings } from "@/lib/supabase/types";
import { compressImageForUpload } from "@/lib/image-compression";
import { useToast } from "@/components/shared/toast-provider";
import {
  uploadPublicSiteMediaAction,
  type UploadPublicMediaResult,
} from "./media-actions";
import { savePosterPopupSettingsAction } from "@/features/social/actions";
import { cn } from "@/lib/utils";

const ALLOWED_POSTER_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_POSTER_BYTES = 12 * 1024 * 1024; // Matches server media-actions limit (12 MB)

interface PosterPopupManagerProps {
  initialPoster: PosterPopupSettings;
  uploadHandler?: (fd: FormData) => Promise<UploadPublicMediaResult>;
  saveHandler?: typeof savePosterPopupSettingsAction;
}

function inferDownloadFilename(url: string): string {
  const clean = url.split("?")[0]?.toLowerCase() ?? "";
  if (clean.endsWith(".png")) return "raqeem-poster.png";
  if (clean.endsWith(".webp")) return "raqeem-poster.webp";
  return "raqeem-poster.jpg";
}

export function PosterPopupManager({
  initialPoster,
  uploadHandler,
  saveHandler,
}: PosterPopupManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [enabled, setEnabled] = useState(initialPoster.enabled);
  const [imageUrl, setImageUrl] = useState(initialPoster.imageUrl ?? "");
  const [previewUrl, setPreviewUrl] = useState(initialPoster.imageUrl ?? "");
  const [buttonTextAr, setButtonTextAr] = useState(initialPoster.buttonTextAr);
  const [buttonTextEn, setButtonTextEn] = useState(initialPoster.buttonTextEn);
  const [buttonUrl, setButtonUrl] = useState(initialPoster.buttonUrl);

  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [lastSelectedFile, setLastSelectedFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const blobUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  useEffect(() => {
    if (!zoomOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setZoomOpen(false);
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [zoomOpen]);

  async function processPosterFile(file: File) {
    setUploadError(null);
    setSaveError(null);

    if (!ALLOWED_POSTER_MIMES.has(file.type)) {
      setUploadError("صيغة الملف غير مدعومة. يرجى اختيار صورة JPG أو PNG أو WebP.");
      return;
    }

    if (file.size > MAX_POSTER_BYTES) {
      setUploadError("حجم الصورة يتجاوز الحد المسموح به في النظام.");
      return;
    }

    setLastSelectedFile(file);

    // Immediate local preview without overwriting saved `imageUrl` until upload+save succeed
    if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const localUrl = URL.createObjectURL(file);
      blobUrlRef.current = localUrl;
      setPreviewUrl(localUrl);
    }

    setIsUploading(true);
    setUploadProgress(28);

    try {
      const compressed = await compressImageForUpload(file, {
        maxDimension: 1400,
        quality: 0.85,
      });
      setUploadProgress(64);

      const fd = new FormData();
      fd.set("folder", "poster");
      fd.set("file", compressed);

      const uploader = uploadHandler ?? uploadPublicSiteMediaAction;
      const res = await uploader(fd);

      if (!res.ok) {
        setUploadError(res.error || "تعذّر رفع صورة البوستر. يمكنك إعادة المحاولة.");
        setPreviewUrl(imageUrl);
        return;
      }

      setUploadProgress(100);
      setImageUrl(res.publicUrl);
      setPreviewUrl(res.publicUrl);
      setLastSelectedFile(null);
      showToast({
        variant: "info",
        title: "تم تجهيز البوستر للمعاينة",
        description: "اضغط «حفظ إعدادات البوستر» لتفعيل التغييرات على الموقع.",
      });
    } catch {
      setUploadError("حدث خطأ أثناء رفع الصورة. يمكنك إعادة المحاولة دون فقدان النصوص.");
      setPreviewUrl(imageUrl);
    } finally {
      setIsUploading(false);
      setTimeout(() => setUploadProgress(0), 600);
    }
  }

  async function handleDownloadPoster() {
    const src = previewUrl || imageUrl;
    if (!src || isDownloading) return;
    setIsDownloading(true);
    try {
      const res = await fetch(src);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = inferDownloadFilename(src);
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      // Fallback direct download link
      window.open(src, "_blank", "noopener,noreferrer");
    } finally {
      setIsDownloading(false);
    }
  }

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving || isUploading) return;
    setSaveError(null);

    if (enabled && !imageUrl) {
      setSaveError("يرجى رفع صورة البوستر أولًا قبل تفعيل عرضه للزوار.");
      return;
    }

    setIsSaving(true);
    try {
      const saver = saveHandler ?? savePosterPopupSettingsAction;
      const res = await saver({
        enabled,
        imageUrl: imageUrl || null,
        buttonTextAr,
        buttonTextEn,
        buttonUrl,
      });

      if (!res.ok) {
        setSaveError(res.error ?? "تعذّر حفظ إعدادات البوستر.");
        if (res.requiresLogin) router.push("/admin/login");
        return;
      }

      showToast({
        variant: "success",
        title: "تم حفظ إعدادات البوستر بنجاح",
      });
      router.refresh();
    } catch {
      setSaveError("حدث خطأ أثناء الاتصال. حاول مرة أخرى.");
    } finally {
      setIsSaving(false);
    }
  }

  const activePreview = previewUrl || imageUrl;

  return (
    <section
      aria-label="البوستر الترويجي المنبثق"
      className="rounded-[24px] border border-[#E3D6F5] bg-white p-5 shadow-[0_8px_28px_-14px_rgba(54,16,92,0.14)] sm:p-6"
    >
      {/* Card Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#EFE8F8] pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EDFC] text-[#7020D8]">
            <Megaphone className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-black text-[#36105C] sm:text-xl">
            البوستر الترويجي المنبثق
          </h2>
        </div>

        {/* Status Pill Reflecting Current Toggle */}
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-extrabold",
            enabled
              ? "bg-[#DDF3E5] text-[#168347]"
              : "bg-[#F3EDFC] text-[#746780]",
          )}
        >
          <span
            className={cn(
              "h-2 w-2 rounded-full",
              enabled ? "bg-[#168347]" : "bg-[#9E8FB5]",
            )}
          />
          <span>{enabled ? "مفعّل للزوار" : "متوقف حاليًا"}</span>
        </span>
      </div>

      <form
        onSubmit={handleSave}
        noValidate
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
      >
        {/* ================= RIGHT ON DESKTOP (RTL): Poster Settings (7 cols) ================= */}
        <div className="order-2 flex flex-col gap-4 lg:order-1 lg:col-span-7">
          {/* Toggle + Upload Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Toggle: عرض البوستر للزوار */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E3D6F5] bg-[#FAF7FF] px-4 py-3">
              <span className="text-sm font-extrabold text-[#28143F]">
                عرض البوستر للزوار
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label="عرض البوستر للزوار"
                onClick={() => setEnabled((prev) => !prev)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#7020D8] focus-visible:outline-none",
                  enabled ? "bg-[#7020D8]" : "bg-[#D8CBEB]",
                )}
              >
                <span
                  className={cn(
                    "inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform duration-200",
                    enabled ? "-translate-x-5.5" : "-translate-x-1",
                  )}
                />
              </button>
            </div>

            {/* Upload Poster Button */}
            <label className="flex min-h-[50px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-[#C6A7F2] bg-[#F3EDFC] px-4 py-2.5 text-sm font-extrabold text-[#36105C] transition-colors hover:bg-[#E9DCFA]">
              {isUploading ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#7020D8]" />
              ) : (
                <ImagePlus
                  className="h-4 w-4 text-[#7020D8]"
                  aria-hidden="true"
                />
              )}
              <span>
                {isUploading ? "جارٍ تجهيز البوستر…" : "رفع صورة البوستر"}
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={isUploading || isSaving}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void processPosterFile(f);
                }}
                className="sr-only"
              />
            </label>
          </div>

          {/* Progress Bar while uploading */}
          {isUploading && (
            <div className="flex flex-col gap-1.5 rounded-xl bg-[#FAF7FF] p-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#7020D8]">
                <span>جارٍ تجهيز ورفع صورة البوستر…</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E3D6F5]">
                <div
                  className="h-full rounded-full bg-[#7020D8] transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* Upload / Save Errors with Retry */}
          {(uploadError || saveError) && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DC2455]/35 bg-[#FDE8EF] px-4 py-3 text-xs font-bold text-[#B41E46]"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{uploadError || saveError}</span>
              </span>
              {uploadError && lastSelectedFile && (
                <button
                  type="button"
                  onClick={() => void processPosterFile(lastSelectedFile)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#DC2455] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#B81D46]"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>إعادة المحاولة</span>
                </button>
              )}
            </div>
          )}

          {/* Arabic & English Button Text Side-by-Side on Desktop */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="poster-btn-ar"
                className="text-xs font-extrabold text-[#36105C]"
              >
                نص الزر بالعربية
              </label>
              <input
                id="poster-btn-ar"
                type="text"
                value={buttonTextAr}
                onChange={(e) => setButtonTextAr(e.target.value)}
                placeholder="اطلب كتابك الآن"
                className="h-11 rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3.5 text-sm font-bold text-[#28143F] focus:border-[#7020D8] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="poster-btn-en"
                className="text-xs font-extrabold text-[#36105C]"
              >
                نص الزر بالإنجليزية
              </label>
              <input
                id="poster-btn-en"
                type="text"
                dir="ltr"
                value={buttonTextEn}
                onChange={(e) => setButtonTextEn(e.target.value)}
                placeholder="Order Your Book Now"
                className="h-11 rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3.5 text-left text-sm font-semibold text-[#28143F] focus:border-[#7020D8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Redirect URL */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="poster-btn-url"
              className="flex items-center gap-1.5 text-xs font-extrabold text-[#36105C]"
            >
              <Link2 className="h-3.5 w-3.5 text-[#7020D8]" aria-hidden="true" />
              <span>رابط التوجيه عند الضغط على الزر</span>
            </label>
            <input
              id="poster-btn-url"
              type="text"
              dir="ltr"
              value={buttonUrl}
              onChange={(e) => setButtonUrl(e.target.value)}
              placeholder="/ar/order"
              className="h-11 rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3.5 text-left font-mono text-xs font-semibold text-[#28143F] focus:border-[#7020D8] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Save Poster Button */}
          <div className="pt-1">
            <button
              type="submit"
              disabled={isSaving || isUploading}
              className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#7020D8] px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(112,32,216,0.45)] transition-colors hover:bg-[#5B18B5] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              <span>حفظ إعدادات البوستر</span>
            </button>
          </div>
        </div>

        {/* ================= LEFT ON DESKTOP (RTL) / TOP ON MOBILE: Poster Preview (5 cols) ================= */}
        <div className="order-1 flex flex-col items-center gap-3 lg:order-2 lg:col-span-5">
          {activePreview ? (
            <>
              <div className="relative flex aspect-[4/4.3] w-full max-w-[320px] items-center justify-center overflow-hidden rounded-2xl border border-[#E3D6F5] bg-[#F3EDFC] p-3">
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="تكبير معاينة البوستر"
                  className="flex h-full w-full cursor-zoom-in items-center justify-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activePreview}
                    alt="معاينة البوستر الترويجي"
                    className="h-full w-full rounded-xl object-contain"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="عرض البوستر بالحجم الكبير"
                  className="absolute top-3 left-3 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/95 text-[#36105C] shadow-sm ring-1 ring-[#E3D6F5] transition-transform hover:scale-105"
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={isDownloading}
                onClick={() => void handleDownloadPoster()}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[#E3D6F5] bg-[#F3EDFC] px-4 py-2 text-xs font-extrabold text-[#36105C] transition-colors hover:bg-[#E7DAFA] disabled:opacity-60"
              >
                {isDownloading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4 text-[#7020D8]" />
                )}
                <span>تنزيل البوستر</span>
              </button>
            </>
          ) : (
            <div className="flex aspect-[4/4.3] w-full max-w-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#D3C0F0] bg-[#FAF7FF] p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3EDFC] text-[#7020D8]">
                <ImageIcon className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="text-xs font-extrabold text-[#28143F]">
                لم يتم رفع بوستر ترويجي بعد
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#7020D8] px-4 py-1.5 text-xs font-extrabold text-white hover:bg-[#5B18B5]"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>رفع صورة البوستر</span>
              </button>
            </div>
          )}
        </div>
      </form>

      {/* ================= Full-Size Poster Preview Dialog ================= */}
      {zoomOpen &&
        activePreview &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex items-center justify-center bg-[#28143F]/60 p-4 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setZoomOpen(false);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="معاينة البوستر الترويجي بالحجم الكبير"
              dir="rtl"
              className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E3D6F5] bg-white shadow-[0_28px_70px_-14px_rgba(40,20,63,0.42)]"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#EFE8F8] bg-[#FAF6FF] px-5 py-3.5">
                <h3 className="text-base font-black text-[#36105C]">
                  معاينة البوستر الترويجي
                </h3>
                <button
                  type="button"
                  onClick={() => setZoomOpen(false)}
                  aria-label="إغلاق المعاينة"
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white text-[#36105C] ring-1 ring-[#E3D6F5] hover:bg-[#F3EDFC]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#F8F5FF] p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePreview}
                  alt="البوستر الترويجي بالحجم الكبير"
                  className="max-h-[70dvh] w-auto max-w-full rounded-2xl object-contain shadow-md"
                />
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
