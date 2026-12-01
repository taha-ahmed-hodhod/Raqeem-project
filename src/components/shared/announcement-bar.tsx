"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface AnnouncementBarProps {
  initialEnabled?: boolean;
  customTextAr?: string | null;
  customTextEn?: string | null;
}

interface AnnouncementState {
  enabled: boolean;
  ar: string | null;
  en: string | null;
}

/**
 * Top public announcement bar.
 * - Renders ONLY the exact text saved by the admin (zero static/hardcoded icons or auto-splitting).
 * - Preserves any emojis the admin explicitly typed and shows zero emojis if none were typed.
 * - Subscribes to Supabase Realtime + browser online/visibility events so toggling visibility
 *   or saving new text in `/admin/content` updates open visitor tabs smoothly without reload.
 */
export function AnnouncementBar({
  initialEnabled = true,
  customTextAr,
  customTextEn,
}: AnnouncementBarProps) {
  const t = useTranslations("announcement");
  const locale = useLocale();
  const isAr = locale === "ar";

  const [state, setState] = useState<AnnouncementState>({
    enabled: initialEnabled,
    ar: customTextAr ?? null,
    en: customTextEn ?? null,
  });

  // Sync if SSR props update (e.g., via Next.js router.refresh)
  const [prevPropsKey, setPrevPropsKey] = useState(
    `${initialEnabled}|${customTextAr ?? ""}|${customTextEn ?? ""}`,
  );
  const nextPropsKey = `${initialEnabled}|${customTextAr ?? ""}|${customTextEn ?? ""}`;
  if (nextPropsKey !== prevPropsKey) {
    setPrevPropsKey(nextPropsKey);
    setState({
      enabled: initialEnabled,
      ar: customTextAr ?? null,
      en: customTextEn ?? null,
    });
  }

  const fetchLatestAnnouncement = useCallback(async () => {
    try {
      const res = await fetch("/api/public/announcement", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<AnnouncementState>;
      if (typeof data.enabled === "boolean") {
        setState({
          enabled: data.enabled,
          ar: typeof data.ar === "string" ? data.ar : null,
          en: typeof data.en === "string" ? data.en : null,
        });
      }
    } catch {
      // Network offline or transient error — keep last known good state
    }
  }, []);

  useEffect(() => {
    let active = true;
    const syncIfActive = () => {
      if (active) {
        void fetchLatestAnnouncement();
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        syncIfActive();
      }
    };

    window.addEventListener("online", syncIfActive);
    document.addEventListener("visibilitychange", handleVisibility);

    let cleanupRealtime: (() => void) | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      const channel = supabase
        .channel("raqeem-announcement-bar-live")
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "site_settings",
          },
          () => {
            syncIfActive();
          },
        )
        .subscribe();

      cleanupRealtime = () => {
        supabase.removeChannel(channel);
      };
    } catch {
      // Realtime unavailable in test/offline environment
    }

    return () => {
      active = false;
      window.removeEventListener("online", syncIfActive);
      document.removeEventListener("visibilitychange", handleVisibility);
      cleanupRealtime?.();
    };
  }, [fetchLatestAnnouncement]);

  const rawText = isAr ? state.ar : state.en;
  const fallbackText = t("text");
  const displayText = (rawText && rawText.trim().length > 0 ? rawText.trim() : fallbackText).trim();
  const isVisible = state.enabled && displayText.length > 0;

  return (
    <div
      role="region"
      aria-label={isAr ? "شريط الإعلان" : "Announcement bar"}
      aria-hidden={!isVisible}
      data-announcement-visible={isVisible ? "true" : "false"}
      className={`w-full overflow-hidden bg-gradient-to-l from-[#6324C5] via-[#6D28D9] to-[#4F1D9E] text-white transition-[max-height,opacity] duration-300 ease-out motion-reduce:transition-none ${
        isVisible
          ? "max-h-24 opacity-100"
          : "pointer-events-none max-h-0 opacity-0"
      }`}
    >
      <div className="mx-auto flex min-h-9 max-w-[1200px] items-center justify-center px-3 py-1.5 text-center sm:px-6">
        <p
          dir={isAr ? "rtl" : "ltr"}
          className="text-[12px] font-bold leading-snug text-white/95 sm:text-[13px]"
        >
          {displayText}
        </p>
      </div>
    </div>
  );
}
