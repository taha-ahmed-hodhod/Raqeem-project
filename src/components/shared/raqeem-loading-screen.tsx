"use client";

import React from "react";
import { AlertCircle, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface RaqeemLoadingScreenProps {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
  onClose?: () => void;
  isAr?: boolean;
  /**
   * Marker attribute used so Next.js `loading.tsx` and the client navigation
   * observer never stack two full-screen overlays on top of each other.
   */
  source?: "route-boundary" | "navigation" | "admin";
  className?: string;
}

/**
 * Shared Raqeem | رقيم full-screen loading & transition screen.
 *
 * Used identically across both the Admin Dashboard and the Public Website:
 * - Soft lavender dotted storybook paper background (`#F4ECFE`)
 * - Official Raqeem logo
 * - Animated purple pencil drawing a golden-yellow crayon line (`#FFC928`)
 * - Full `prefers-reduced-motion` & screen-reader (`role="status"`, `aria-busy`) support
 * - Built-in error / offline recovery card with Retry & Close actions
 */
export function RaqeemLoadingScreen({
  message,
  error = null,
  onRetry,
  onClose,
  isAr = true,
  source = "navigation",
  className,
}: RaqeemLoadingScreenProps) {
  const displayMessage =
    message ?? (isAr ? "جارٍ تحميل الصفحة…" : "Loading page…");

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy={!error}
      dir={isAr ? "rtl" : "ltr"}
      data-raqeem-loading-source={source}
      data-raqeem-route-loading={source === "route-boundary" ? "true" : undefined}
      className={cn(
        "raqeem-loading-fade-in fixed inset-0 flex min-h-dvh w-full flex-col items-center justify-center bg-[#F4ECFE] px-6 text-center",
        source === "admin" ? "z-[200]" : "z-[190]",
        className,
      )}
      style={{
        backgroundImage:
          "radial-gradient(rgba(130, 88, 198, 0.08) 1px, transparent 1px)",
        backgroundSize: "24px 24px",
      }}
    >
      <div className="flex w-full max-w-sm flex-col items-center">
        {/* Raqeem Official Logo */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/logo-raqeem.png"
          alt={isAr ? "رقيم" : "Raqeem"}
          className="mb-6 h-12 w-auto object-contain sm:h-14"
        />

        {!error ? (
          <>
            {/* Animated Purple Pencil Drawing a Short Yellow Line */}
            <div
              aria-hidden="true"
              className="relative mb-5 flex h-24 w-44 items-end justify-center"
            >
              <svg
                viewBox="0 0 180 90"
                className="h-full w-full overflow-visible"
              >
                <style>{`
                  @keyframes raqeemDrawLine {
                    0% { stroke-dashoffset: 112; opacity: 0.35; }
                    55% { stroke-dashoffset: 0; opacity: 1; }
                    85% { stroke-dashoffset: 0; opacity: 1; }
                    100% { stroke-dashoffset: 112; opacity: 0.35; }
                  }
                  @keyframes raqeemPencilGlide {
                    0% { transform: translate(0px, 0px) rotate(0deg); }
                    55% { transform: translate(-86px, 2px) rotate(-4deg); }
                    85% { transform: translate(-86px, 2px) rotate(-4deg); }
                    100% { transform: translate(0px, 0px) rotate(0deg); }
                  }
                  .raqeem-yellow-stroke {
                    stroke-dasharray: 112;
                    animation: raqeemDrawLine 1.8s cubic-bezier(0.45, 0, 0.25, 1) infinite;
                  }
                  .raqeem-pencil-group {
                    transform-origin: 132px 66px;
                    animation: raqeemPencilGlide 1.8s cubic-bezier(0.45, 0, 0.25, 1) infinite;
                  }
                  @media (prefers-reduced-motion: reduce) {
                    .raqeem-yellow-stroke,
                    .raqeem-pencil-group {
                      animation: none;
                      stroke-dashoffset: 0;
                    }
                  }
                `}</style>

                {/* Short golden-yellow drawn crayon line (Right -> Left in RTL) */}
                <path
                  d="M 134,74 C 102,71 70,73 34,75"
                  fill="none"
                  stroke="#FFC928"
                  strokeWidth="7"
                  strokeLinecap="round"
                  className="raqeem-yellow-stroke"
                />

                {/* Purple Raqeem Pencil */}
                <g className="raqeem-pencil-group">
                  <g transform="translate(132, 72) rotate(-48)">
                    {/* Tip */}
                    <polygon
                      points="0,0 14,-7 14,7"
                      fill="#F8D8B0"
                      stroke="#6B3FA0"
                      strokeWidth="1.4"
                      strokeLinejoin="round"
                    />
                    <polygon points="0,0 5,-2.5 5,2.5" fill="#43158C" />
                    {/* Purple Body */}
                    <rect
                      x="14"
                      y="-7.5"
                      width="48"
                      height="15"
                      rx="2"
                      fill="#7D3AD4"
                      stroke="#4B127A"
                      strokeWidth="1.5"
                    />
                    <line
                      x1="16"
                      y1="-2.5"
                      x2="60"
                      y2="-2.5"
                      stroke="#B68DF2"
                      strokeWidth="2"
                      strokeLinecap="round"
                      opacity="0.65"
                    />
                    {/* Metal Ferrule */}
                    <rect
                      x="62"
                      y="-7.5"
                      width="7"
                      height="15"
                      fill="#E6DDF2"
                      stroke="#4B127A"
                      strokeWidth="1.3"
                    />
                    {/* Soft Pink Eraser */}
                    <rect
                      x="69"
                      y="-7.5"
                      width="9"
                      height="15"
                      rx="3"
                      fill="#F68BB2"
                      stroke="#4B127A"
                      strokeWidth="1.3"
                    />
                  </g>
                </g>
              </svg>
            </div>

            <p className="text-[18px] font-black text-[#4B127A] sm:text-[20px]">
              {displayMessage}
            </p>
          </>
        ) : (
          <div className="mt-2 flex w-full flex-col items-center gap-4 rounded-2xl border border-[#E5D5F7] bg-white p-6 shadow-[0_14px_34px_-12px_rgba(75,18,122,0.18)]">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFF0F3] text-[#D92D4B]">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <p className="text-sm leading-relaxed font-bold text-[#2B1447]">
              {error}
            </p>
            <div className="flex w-full items-center justify-center gap-2.5">
              {onRetry && (
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#6324C5] px-4 py-2 text-sm font-extrabold text-white transition-colors hover:bg-[#541CA9]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{isAr ? "إعادة المحاولة" : "Try Again"}</span>
                </button>
              )}
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E5D5F7] bg-[#F8F5FF] px-4 py-2 text-sm font-bold text-[#4B127A] transition-colors hover:bg-[#EFE6FD]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>{isAr ? "إغلاق" : "Close"}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
