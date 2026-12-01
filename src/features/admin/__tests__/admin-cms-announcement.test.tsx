// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockRefresh = vi.fn();
const mockPush = vi.fn();
const mockShowToast = vi.fn();
const mockToggleAnnouncementBarAction = vi.fn();
const mockUpdateSiteContentAction = vi.fn();
const mockSaveHeroImageAction = vi.fn();
const mockUploadPublicSiteMediaAction = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: mockRefresh,
    push: mockPush,
  }),
}));

vi.mock("next-intl", () => ({
  useLocale: () => "ar",
  useTranslations: () => (key: string) =>
    key === "text" ? "نص افتراضي للشريط" : key,
}));

vi.mock("@/components/shared/toast-provider", () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => {
    throw new Error("no browser supabase in jsdom unit test");
  },
}));

vi.mock("@/features/admin/actions", () => ({
  toggleAnnouncementBarAction: (...args: unknown[]) =>
    mockToggleAnnouncementBarAction(...args),
  updateSiteContentAction: (...args: unknown[]) =>
    mockUpdateSiteContentAction(...args),
}));

vi.mock("@/features/admin/media-actions", () => ({
  saveHeroImageAction: (...args: unknown[]) => mockSaveHeroImageAction(...args),
  uploadPublicSiteMediaAction: (...args: unknown[]) =>
    mockUploadPublicSiteMediaAction(...args),
}));

import { AnnouncementBar } from "@/components/shared/announcement-bar";
import { AnnouncementBarCmsCard } from "@/features/admin/announcement-bar-cms-card";
import { HeroImageManager } from "@/features/admin/hero-image-manager";
import { CmsContentEditorForm } from "@/features/admin/cms-content-editor-form";

describe("Public AnnouncementBar (zero static icons + realtime)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders exact plain admin text with ZERO static SVG icons and no | splitting", () => {
    const { container } = render(
      <AnnouncementBar
        initialEnabled={true}
        customTextAr="خصم خاص لفترة محدودة | توصيل لجميع المحافظات"
        customTextEn="Special discount | Delivery across Egypt"
      />,
    );

    const region = screen.getByRole("region", { name: "شريط الإعلان" });
    expect(region.getAttribute("data-announcement-visible")).toBe("true");
    expect(
      screen.getByText("خصم خاص لفترة محدودة | توصيل لجميع المحافظات"),
    ).toBeTruthy();
    // Zero static icons rendered inside the announcement bar
    expect(container.querySelectorAll("svg").length).toBe(0);
  });

  it("preserves emojis explicitly typed by the admin", () => {
    render(
      <AnnouncementBar
        initialEnabled={true}
        customTextAr="🎁 هدية مجانية مع كل طلب"
      />,
    );

    expect(screen.getByText("🎁 هدية مجانية مع كل طلب")).toBeTruthy();
  });

  it("hides cleanly when initialEnabled is false", () => {
    const { container } = render(
      <AnnouncementBar
        initialEnabled={false}
        customTextAr="إعلان مخفي"
      />,
    );

    const region = container.querySelector("[data-announcement-visible]");
    expect(region?.getAttribute("data-announcement-visible")).toBe("false");
    expect(region?.getAttribute("aria-hidden")).toBe("true");
  });

  it("updates visibility live without reload when online resync fetches updated state", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        enabled: false,
        ar: "نص جديد",
        en: "New text",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { container } = render(
      <AnnouncementBar initialEnabled={true} customTextAr="نص قديم" />,
    );

    expect(
      container
        .querySelector("[data-announcement-visible]")
        ?.getAttribute("data-announcement-visible"),
    ).toBe("true");

    fireEvent(window, new Event("online"));

    await waitFor(() => {
      expect(
        container
          .querySelector("[data-announcement-visible]")
          ?.getAttribute("data-announcement-visible"),
      ).toBe("false");
    });

    vi.unstubAllGlobals();
  });
});

describe("Admin AnnouncementBarCmsCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("toggles visibility immediately without publishing unsaved draft text", async () => {
    mockToggleAnnouncementBarAction.mockResolvedValue({
      ok: true,
      enabled: false,
    });

    render(
      <AnnouncementBarCmsCard
        initialEnabled={true}
        initialAr="النص المحفوظ"
        initialEn="Saved text"
      />,
    );

    // Edit Arabic text into an unsaved draft
    const arInput = screen.getByLabelText("النص باللغة العربية (RTL)");
    fireEvent.change(arInput, { target: { value: "مسودة لم تُحفظ بعد" } });

    // Live preview immediately reflects draft text with zero SVG icons
    const preview = screen.getByTestId("cms-announcement-live-preview");
    expect(preview.textContent).toContain("مسودة لم تُحفظ بعد");
    expect(preview.querySelectorAll("svg").length).toBe(0);

    // Toggle OFF
    const toggle = screen.getByRole("switch");
    fireEvent.click(toggle);

    await waitFor(() => {
      expect(mockToggleAnnouncementBarAction).toHaveBeenCalledWith(false);
    });

    // Must NOT publish the unsaved text draft
    expect(mockUpdateSiteContentAction).not.toHaveBeenCalled();
    expect(screen.getByText("شريط الإعلان مخفي")).toBeTruthy();
    expect(screen.getByText("غير ظاهر للزوار حاليًا")).toBeTruthy();
    expect(mockShowToast).toHaveBeenCalledWith({
      title: "تم إخفاء شريط الإعلان من الموقع",
      variant: "success",
    });
  });

  it("switches live preview between Arabic and English", () => {
    render(
      <AnnouncementBarCmsCard
        initialEnabled={true}
        initialAr="عرض عربي"
        initialEn="English Offer"
      />,
    );

    const preview = screen.getByTestId("cms-announcement-live-preview");
    expect(preview.textContent).toContain("عرض عربي");

    fireEvent.click(screen.getByRole("button", { name: "English" }));
    expect(preview.textContent).toContain("English Offer");
  });
});

describe("Admin HeroImageManager & SEO Editor", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("opens full-size zoom dialog and requires confirmation before resetting Hero image", async () => {
    mockSaveHeroImageAction.mockResolvedValue({ ok: true });

    render(
      <HeroImageManager initialImageUrl="https://example.com/custom-hero.png" />,
    );

    // Zoom modal
    fireEvent.click(
      screen.getByRole("button", { name: "تكبير معاينة صورة القسم الرئيسي" }),
    );
    expect(
      screen.getByRole("dialog", { name: "معاينة كاملة لصورة القسم الرئيسي" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "إغلاق المعاينة" }));

    // Reset confirmation modal
    fireEvent.click(
      screen.getByRole("button", { name: "استعادة الصورة الافتراضية" }),
    );
    expect(screen.getByText("استعادة الصورة الافتراضية؟")).toBeTruthy();
    expect(mockSaveHeroImageAction).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "تأكيد الاستعادة" }));

    await waitFor(() => {
      expect(mockSaveHeroImageAction).toHaveBeenCalledWith(
        "/images/stitch/hero-main.png",
      );
    });
  });

  it("shows SEO character counter and advisory warning above 160 chars without blocking save", () => {
    render(
      <CmsContentEditorForm
        contentKey="seo_description"
        label="وصف محركات البحث (SEO Meta Description)"
        initialAr="وصف قصير"
        initialEn="Short desc"
        multiline={true}
        showCharCount={true}
      />,
    );

    const arField = screen.getByLabelText("النص باللغة العربية (RTL)");
    fireEvent.change(arField, { target: { value: "أ".repeat(170) } });

    expect(screen.getByText("170 / 160 حرف")).toBeTruthy();
    expect(
      screen.getByText("يفضّل ألا يتجاوز 160 حرفًا لمحركات البحث"),
    ).toBeTruthy();

    const saveBtn = screen.getByRole("button", { name: "حفظ ونشر النص" });
    expect((saveBtn as HTMLButtonElement).disabled).toBe(false);
  });
});
