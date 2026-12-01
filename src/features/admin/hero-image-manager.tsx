"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  ImageIcon,
  Info,
  Loader2,
  Maximize2,
  RotateCcw,
  Save,
  Upload,
  X,
} from "lucide-react";
import {
  saveHeroImageAction,
  uploadPublicSiteMediaAction,
} from "@/features/admin/media-actions";
import { useToast } from "@/components/shared/toast-provider";

export const DEFAULT_HERO_IMAGE = "/images/stitch/hero-main.png";
const MAX_HERO_BYTES = 12 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

interface HeroImageManagerProps {
  initialImageUrl: string;
}

export function HeroImageManager({ initialImageUrl }: HeroImageManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [savedUrl, setSavedUrl] = useState(
    initialImageUrl || DEFAULT_HERO_IMAGE,
  );
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const displayUrl = localPreviewUrl || savedUrl;
  const hasPendingUpload = Boolean(stagedFile);
  const isDefaultAlready = savedUrl === DEFAULT_HERO_IMAGE && !stagedFile;

  useEffect(() => {
    return () => {
      if (localPreviewUrl) {
        URL.revokeObjectURL(localPreviewUrl);
      }
    };
  }, [localPreviewUrl]);

  function clearStagedFile() {
    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    setLocalPreviewUrl(null);
    setStagedFile(null);
    setUploadProgress(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (!ALLOWED_TYPES.has(file.type)) {
      setError("صيغة الملف غير مدعومة. يرجى اختيار صورة JPG أو PNG أو WebP.");
      e.target.value = "";
      return;
    }

    if (file.size > MAX_HERO_BYTES) {
      setError("حجم الصورة يتجاوز الحد الأقصى المسموح به (12 ميجابايت).");
      e.target.value = "";
      return;
    }

    if (localPreviewUrl) {
      URL.revokeObjectURL(localPreviewUrl);
    }
    const objectUrl = URL.createObjectURL(file);
    setStagedFile(file);
    setLocalPreviewUrl(objectUrl);
    setUploadProgress(0);
  }

  async function handleSaveHero() {
    if (!stagedFile || saving) return;
    setSaving(true);
    setError(null);
    setUploadProgress(20);

    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => (prev < 82 ? prev + 12 : prev));
    }, 180);

    try {
      const fd = new FormData();
      fd.append("file", stagedFile);
      fd.append("folder", "hero");

      const uploadRes = await uploadPublicSiteMediaAction(fd);
      if (!uploadRes.ok) {
        clearInterval(progressTimer);
        setUploadProgress(0);
        setError(uploadRes.error);
        showToast({ title: uploadRes.error, variant: "error" });
        setSaving(false);
        return;
      }

      setUploadProgress(92);
      const saveRes = await saveHeroImageAction(uploadRes.publicUrl);
      clearInterval(progressTimer);

      if (!saveRes.ok) {
        setUploadProgress(0);
        const msg = saveRes.error ?? "تعذّر حفظ صورة القسم الرئيسي.";
        setError(msg);
        showToast({ title: msg, variant: "error" });
        setSaving(false);
        return;
      }

      setUploadProgress(100);
      setSavedUrl(uploadRes.publicUrl);
      clearStagedFile();
      showToast({ title: "تم تحديث صورة القسم الرئيسي بنجاح", variant: "success" });
      router.refresh();
    } catch {
      clearInterval(progressTimer);
      setUploadProgress(0);
      const msg = "حدث خطأ أثناء رفع الصورة. يرجى المحاولة مرة أخرى.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmReset() {
    if (resetting) return;
    setResetting(true);
    setError(null);

    try {
      const res = await saveHeroImageAction(DEFAULT_HERO_IMAGE);
      if (!res.ok) {
        const msg = res.error ?? "تعذّر استعادة الصورة الافتراضية.";
        setError(msg);
        showToast({ title: msg, variant: "error" });
        setResetting(false);
        return;
      }

      clearStagedFile();
      setSavedUrl(DEFAULT_HERO_IMAGE);
      setConfirmResetOpen(false);
      showToast({ title: "تمت استعادة الصورة الافتراضية بنجاح", variant: "success" });
      router.refresh();
    } catch {
      const msg = "حدث خطأ أثناء استعادة الصورة الافتراضية.";
      setError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setResetting(false);
    }
  }

  return (
    <>
      <section
        aria-labelledby="cms-hero-image-heading"
        className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-7"
      >
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px]">
          {/* Right side in RTL: Title, Specs & Controls */}
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
                  <ImageIcon className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="cms-hero-image-heading"
                    className="text-lg font-black text-[#241747] sm:text-xl"
                  >
                    صورة القسم الرئيسي (Hero Image)
                  </h2>
                  <p className="mt-1 text-xs font-medium text-[#625B75] sm:text-sm">
                    الصورة الكبيرة التي تظهر داخل إطار الكتاب في بداية الصفحة الرئيسية.
                  </p>
                </div>
              </div>

              {hasPendingUpload && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-3 py-1 text-xs font-extrabold text-[#B76B00]">
                  صورة جديدة غير محفوظة
                </span>
              )}
            </div>

            {/* Technical specs strip */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-[#ECE4F8] bg-[#FAF7FF] px-4 py-2.5 text-xs font-bold text-[#625B75]">
              <span className="inline-flex items-center gap-1.5 text-[#6324C5]">
                <Info className="h-4 w-4 shrink-0" />
                الصيغ المدعومة: JPG, PNG, WebP
              </span>
              <span className="hidden text-[#D6C9EC] sm:inline">|</span>
              <span>النسبة المقترحة: 16:10 أو 1:1</span>
              <span className="hidden text-[#D6C9EC] sm:inline">|</span>
              <span>الحد الأقصى: 12MB</span>
            </div>

            {/* Upload progress bar */}
            {saving && (
              <div className="space-y-1.5 rounded-2xl border border-[#E8E1F2] bg-[#FAF7FF] px-4 py-3">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#6324C5]">
                  <span>جاري رفع وحفظ صورة القسم الرئيسي...</span>
                  <span dir="ltr">{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EAE0FA]">
                  <div
                    className="h-full rounded-full bg-[#6324C5] transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-4 py-2.5 text-xs font-extrabold text-[#D92D4B]"
              >
                {error}
              </p>
            )}

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSaveHero}
                disabled={!hasPendingUpload || saving || resetting}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(99,36,197,0.24)] transition hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                حفظ صورة القسم الرئيسي
              </button>

              <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#DCD0F2] bg-[#F6F0FF] px-4 py-2.5 text-sm font-extrabold text-[#6324C5] transition hover:bg-[#EDE3FF]">
                <Upload className="h-4 w-4" />
                اختيار صورة جديدة
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  disabled={saving || resetting}
                  className="hidden"
                />
              </label>

              {hasPendingUpload ? (
                <button
                  type="button"
                  onClick={clearStagedFile}
                  disabled={saving}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[#E8E1F2] bg-white px-4 py-2.5 text-sm font-bold text-[#625B75] transition hover:bg-[#FAF7FF]"
                >
                  <X className="h-4 w-4" />
                  إلغاء الاختيار
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  disabled={isDefaultAlready || saving || resetting}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-[#E8E1F2] bg-white px-4 py-2.5 text-sm font-bold text-[#625B75] transition hover:border-[#D4C6EE] hover:bg-[#FAF7FF] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  استعادة الصورة الافتراضية
                </button>
              )}
            </div>
          </div>

          {/* Left side in RTL: Clean Preview Frame with Zoom */}
          <div className="relative overflow-hidden rounded-[22px] border border-[#E8E1F2] bg-[#FAF7FF] p-2.5 shadow-inner">
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={displayUrl}
                alt="معاينة صورة القسم الرئيسي"
                className="h-full w-full object-contain"
              />
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                aria-label="تكبير معاينة صورة القسم الرئيسي"
                title="تكبير الصورة"
                className="absolute start-2.5 top-2.5 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E8E1F2] bg-white/95 text-[#6324C5] shadow-md backdrop-blur-sm transition hover:scale-105 hover:bg-white"
              >
                <Maximize2 className="h-4 w-4" />
              </button>
              {!hasPendingUpload && (
                <span className="absolute bottom-2.5 end-2.5 inline-flex items-center gap-1 rounded-full bg-[#16875D]/90 px-2.5 py-1 text-[11px] font-extrabold text-white backdrop-blur-sm">
                  <CheckCircle2 className="h-3 w-3" />
                  معروضة حاليًا
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Full-size Image Preview Dialog */}
      {zoomOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="معاينة كاملة لصورة القسم الرئيسي"
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180E30]/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-3xl overflow-hidden rounded-3xl border border-[#E8E1F2] bg-white p-4 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-black text-[#241747]">
                معاينة صورة القسم الرئيسي (Hero Image)
              </p>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="إغلاق المعاينة"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E8E1F2] bg-[#FAF7FF] text-[#625B75] hover:bg-[#F3EAFF] hover:text-[#6324C5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center overflow-hidden rounded-2xl bg-[#FAF7FF] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={displayUrl}
                alt="معاينة كاملة لصورة القسم الرئيسي"
                className="max-h-[72vh] w-auto rounded-xl object-contain"
              />
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Resetting Hero Image */}
      {confirmResetOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-hero-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180E30]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E8E1F2] bg-white p-6 shadow-2xl">
            <h3
              id="reset-hero-dialog-title"
              className="text-lg font-black text-[#241747]"
            >
              استعادة الصورة الافتراضية؟
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#625B75]">
              سيتم استبدال صورة القسم الرئيسي الحالية بالصورة الافتراضية لرقيم على
              الموقع فورًا. هل تريد المتابعة؟
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                disabled={resetting}
                className="inline-flex min-h-[42px] items-center justify-center rounded-2xl border border-[#E8E1F2] bg-white px-4 py-2 text-sm font-bold text-[#625B75] hover:bg-[#FAF7FF]"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmReset}
                disabled={resetting}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2 text-sm font-extrabold text-white hover:bg-[#541CA9] disabled:opacity-60"
              >
                {resetting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="h-4 w-4" />
                )}
                تأكيد الاستعادة
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
