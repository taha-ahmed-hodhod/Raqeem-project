"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, Download, Lock, X } from "lucide-react";

interface OrderPhotoDialogProps {
  open: boolean;
  bookLabel: string;
  viewUrl: string;
  downloadUrl: string;
  onClose: () => void;
}

export function OrderPhotoDialog({
  open,
  bookLabel,
  viewUrl,
  downloadUrl,
  onClose,
}: OrderPhotoDialogProps) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    const scrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      window.scrollTo({ top: scrollY, behavior: "instant" });
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-[#241747]/55 p-3 backdrop-blur-[2px] sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-photo-dialog-title"
        dir="rtl"
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E6DAF5] bg-white shadow-[0_28px_70px_-14px_rgba(36,23,71,0.4)]"
      >
        {/* Fixed Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#EFE8F8] bg-[#FAF6FF] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2
              id="order-photo-dialog-title"
              className="text-base font-black text-[#241747]"
            >
              صورة الكتاب
            </h2>
            <p className="truncate text-xs font-semibold text-[#625B75]">
              {bookLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة الصورة"
            className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#43158C] shadow-2xs ring-1 ring-[#E8E1F2] hover:bg-[#F3EAFF]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Full Aspect Image Body (Fits Mobile Viewport Without Pushing Buttons Off-Screen) */}
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-[#F8F5FF] p-3 sm:p-5">
          {imgError ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-[#DFD2F2] bg-white p-8 text-center">
              <AlertCircle className="h-8 w-8 text-[#D92D4B]" />
              <p className="text-sm font-extrabold text-[#241747]">
                تعذّر عرض الصورة الآن
              </p>
              <p className="text-xs text-[#625B75]">
                يمكنك تجربة زر «تنزيل الصورة» بالأسفل أو إعادة فتح الطلب.
              </p>
            </div>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={viewUrl}
              alt={`صورة ${bookLabel}`}
              onError={() => setImgError(true)}
              className="max-h-[62dvh] w-auto max-w-full rounded-2xl object-contain shadow-md"
            />
          )}
        </div>

        {/* Fixed Footer with Download & Private Indicator */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-[#EFE8F8] bg-white px-4 py-3.5 sm:px-5">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#16875D]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>صورة خاصة محمية بصلاحية الإدارة</span>
          </span>

          <a
            href={downloadUrl}
            download
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#541CA9] sm:w-auto"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>تنزيل الصورة</span>
          </a>
        </div>
      </div>
    </div>,
    document.body,
  );
}
