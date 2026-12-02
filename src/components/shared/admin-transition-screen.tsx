"use client";

import React from "react";
import { RaqeemLoadingScreen } from "@/components/shared/raqeem-loading-screen";

interface AdminTransitionScreenProps {
  message?: string;
  error?: string | null;
  onRetry?: () => void;
  onClose?: () => void;
  isAr?: boolean;
}

/**
 * Full-screen lavender transition overlay shown immediately upon clicking
 * "تسجيل الدخول" in the public navbar (and during Next.js /admin route loading).
 * Delegates directly to the shared `RaqeemLoadingScreen` component so the
 * Admin Dashboard and Public Website always share the exact same identity.
 */
export function AdminTransitionScreen({
  message,
  error = null,
  onRetry,
  onClose,
  isAr = true,
}: AdminTransitionScreenProps) {
  const displayMessage =
    message ?? (isAr ? "جارٍ فتح لوحة التحكم…" : "Opening dashboard…");

  return (
    <RaqeemLoadingScreen
      message={displayMessage}
      error={error}
      onRetry={onRetry}
      onClose={onClose}
      isAr={isAr}
      source="admin"
    />
  );
}
