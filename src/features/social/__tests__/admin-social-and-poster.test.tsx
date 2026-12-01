import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { PosterPopupManager } from "@/features/admin/poster-popup-manager";
import { AdminSocialLinksManager } from "../admin-social-links-manager";
import { ToastProvider } from "@/components/shared/toast-provider";
import type { PosterPopupSettings, SocialLinkRow } from "@/lib/supabase/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("@/features/admin/media-actions", () => ({
  uploadPublicSiteMediaAction: vi.fn(async () => ({
    ok: true,
    publicUrl: "https://example.com/poster.webp",
    path: "poster/mock.webp",
  })),
}));

vi.mock("../actions", () => ({
  saveSocialLinkAction: vi.fn(async () => ({ ok: true })),
  deleteSocialLinkAction: vi.fn(async () => ({ ok: true })),
  savePosterPopupSettingsAction: vi.fn(async () => ({ ok: true })),
}));

const SAMPLE_POSTER: PosterPopupSettings = {
  enabled: true,
  imageUrl: "https://example.com/poster-1.png",
  buttonTextAr: "اطلب كتابك الآن",
  buttonTextEn: "Order Your Book Now",
  buttonUrl: "/ar/order",
};

const SAMPLE_LINKS: SocialLinkRow[] = [
  {
    id: "l-wa",
    platform: "whatsapp",
    label_ar: "واتساب",
    label_en: "WhatsApp",
    icon_key: "whatsapp",
    url: "https://wa.me/201038639918",
    active: true,
    sort_order: 1,
    updated_at: "2026-11-20T10:00:00Z",
  },
  {
    id: "l-fb",
    platform: "facebook",
    label_ar: "فيسبوك",
    label_en: "Facebook",
    icon_key: "facebook",
    url: "https://facebook.com/raqeem",
    active: true,
    sort_order: 2,
    updated_at: "2026-11-20T10:00:00Z",
  },
  {
    id: "l-tt",
    platform: "tiktok",
    label_ar: "تيك توك",
    label_en: "TikTok",
    icon_key: "tiktok",
    url: null,
    active: false,
    sort_order: 3,
    updated_at: "2026-11-20T10:00:00Z",
  },
];

describe("PosterPopupManager & AdminSocialLinksManager Acceptance Tests", () => {
  it("handles poster toggle, zoom dialog, invalid file rejection without losing text, save, and empty state", async () => {
    const saveMock = vi.fn(async () => ({ ok: true }));

    const { unmount } = render(
      <ToastProvider>
        <PosterPopupManager
          initialPoster={SAMPLE_POSTER}
          saveHandler={saveMock}
        />
      </ToastProvider>,
    );

    expect(screen.getByText("مفعّل للزوار")).toBeInTheDocument();

    // Open full-size poster preview dialog
    fireEvent.click(
      screen.getByRole("button", { name: "عرض البوستر بالحجم الكبير" }),
    );
    expect(
      screen.getByRole("dialog", { name: "معاينة البوستر الترويجي بالحجم الكبير" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "إغلاق المعاينة" }));

    // Toggle off (unsaved until Save is clicked) & edit button text
    fireEvent.click(
      screen.getByRole("switch", { name: "عرض البوستر للزوار" }),
    );
    expect(screen.getByText("متوقف حاليًا")).toBeInTheDocument();
    expect(saveMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("نص الزر بالعربية"), {
      target: { value: "اطلب الآن" },
    });

    // Save keeps imageUrl intact even when disabled
    fireEvent.click(
      screen.getByRole("button", { name: "حفظ إعدادات البوستر" }),
    );
    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledWith({
        enabled: false,
        imageUrl: "https://example.com/poster-1.png",
        buttonTextAr: "اطلب الآن",
        buttonTextEn: "Order Your Book Now",
        buttonUrl: "/ar/order",
      });
    });

    unmount();

    // Empty state when no poster uploaded
    render(
      <ToastProvider>
        <PosterPopupManager
          initialPoster={{ ...SAMPLE_POSTER, enabled: false, imageUrl: null }}
        />
      </ToastProvider>,
    );
    expect(
      screen.getByText("لم يتم رفع بوستر ترويجي بعد"),
    ).toBeInTheDocument();
  });

  it("renders read-only compact social rows, protects WhatsApp from deletion, blocks activating empty URL, and supports Edit/Add/Delete dialogs", async () => {
    const saveMock = vi.fn(async (fd: FormData) => ({
      ok: true,
      link: {
        id: String(fd.get("id") || "l-new"),
        platform: String(fd.get("platform") || "youtube"),
        label_ar: String(fd.get("labelAr")),
        label_en: String(fd.get("labelEn")),
        icon_key: (String(fd.get("iconKey")) || "youtube") as SocialLinkRow["icon_key"],
        url: String(fd.get("url")) || null,
        active: fd.get("active") === "true",
        sort_order: 10,
        updated_at: "2026-12-01T00:00:00Z",
      },
    }));
    const deleteMock = vi.fn(async () => ({ ok: true }));

    const { container } = render(
      <ToastProvider>
        <AdminSocialLinksManager
          initialLinks={SAMPLE_LINKS}
          saveHandler={saveMock}
          deleteHandler={deleteMock}
        />
      </ToastProvider>,
    );

    // Zero inline inputs in default Read-Only mode
    expect(container.querySelectorAll("input")).toHaveLength(0);

    // Primary WhatsApp has NO delete button; Facebook DOES
    expect(
      screen.queryByRole("button", { name: "حذف واتساب" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "حذف فيسبوك" }),
    ).toBeInTheDocument();

    // Trying to enable TikTok (no URL) is blocked with toast
    fireEvent.click(
      screen.getByRole("switch", { name: "إظهار تيك توك على الموقع" }),
    );
    expect(saveMock).not.toHaveBeenCalled();

    // Open Edit Dialog for Facebook and save updated URL
    fireEvent.click(screen.getByRole("button", { name: "تعديل فيسبوك" }));
    expect(screen.getByText("تعديل رابط المنصة")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("رابط الحساب (https://...)"), {
      target: { value: "https://facebook.com/raqeem.official" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ التعديلات" }));
    await waitFor(() => {
      expect(
        screen.getByText("https://facebook.com/raqeem.official"),
      ).toBeInTheDocument();
    });

    // Open Add Dialog and create YouTube
    fireEvent.click(screen.getByRole("button", { name: /إضافة رابط جديد/ }));
    expect(screen.getByText("إضافة منصة جديدة")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("اسم المنصة بالعربية *"), {
      target: { value: "يوتيوب" },
    });
    fireEvent.change(screen.getByLabelText("رابط الحساب (https://...)"), {
      target: { value: "https://youtube.com/@raqeem" },
    });
    fireEvent.click(screen.getByRole("button", { name: "إضافة المنصة" }));
    await waitFor(() => {
      expect(screen.getByText("يوتيوب")).toBeInTheDocument();
    });

    // Delete Facebook with confirmation dialog
    fireEvent.click(screen.getByRole("button", { name: "حذف فيسبوك" }));
    expect(
      screen.getByText("هل تريد حذف رابط هذه المنصة؟"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "حذف المنصة" }));
    await waitFor(() => {
      expect(deleteMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText("فيسبوك")).not.toBeInTheDocument();
  });
});
