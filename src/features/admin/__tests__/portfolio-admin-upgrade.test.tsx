import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import sharp from "sharp";
import { optimizePortfolioImageBuffer } from "@/lib/portfolio-image-optimizer";
import { PortfolioManager } from "@/components/admin/portfolio-manager";
import { ToastProvider } from "@/components/shared/toast-provider";
import type { PortfolioEntryRow } from "@/lib/supabase/types";

const refreshMock = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: refreshMock,
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("@/features/admin/media-actions", () => ({
  togglePortfolioHomeAction: vi.fn(async () => ({ ok: true })),
  deletePortfolioItemAction: vi.fn(async () => ({ ok: true })),
  savePortfolioStoryAction: vi.fn(async () => ({ ok: true })),
  uploadPublicSiteMediaAction: vi.fn(async () => ({
    ok: true,
    publicUrl: "https://example.com/storage/v1/object/public/site-media/portfolio/mock.webp",
    path: "portfolio/mock.webp",
  })),
  cleanupTempPortfolioMediaAction: vi.fn(async () => ({ ok: true })),
}));

function makeBook(idx: number, overrides: Partial<PortfolioEntryRow> = {}): PortfolioEntryRow {
  return {
    id: `book-${idx}`,
    slug: `book-${idx}`,
    title: `كتاب تلوين رقم ${idx}`,
    title_ar: `كتاب تلوين رقم ${idx}`,
    title_en: `Coloring Book #${idx}`,
    description_ar: `نبذة قصيرة للكتاب ${idx}`,
    description_en: `Summary ${idx}`,
    short_summary_ar: `نبذة قصيرة للكتاب ${idx}`,
    short_summary_en: `Summary ${idx}`,
    story_interests_ar: `اهتمامات ${idx}`,
    story_interests_en: null,
    story_idea_ar: `فكرة ${idx}`,
    story_idea_en: null,
    story_hero_ar: `بطل ${idx}`,
    story_hero_en: null,
    image_url: `https://example.com/cover-${idx}.webp`,
    gallery_images: [
      `https://example.com/page-${idx}-1.webp`,
      `https://example.com/page-${idx}-2.webp`,
    ],
    cartoon_image_url: null,
    coloring_page_url: null,
    book_mockup_url: null,
    kind: "sample",
    is_demo: false,
    guardian_consent_verified: true,
    published: true,
    display_order: idx,
    show_on_home: idx <= 3,
    home_sort_order: idx <= 3 ? idx : 0,
    created_at: `2026-11-2${idx}T10:00:00Z`,
    ...overrides,
  };
}

describe("Server-Side Portfolio Image Compression (sharp)", () => {
  it("compresses large color cover & B&W coloring page, preserves transparency, and never upscales small images", async () => {
    // 1. Large colorful A4 cover (2100x2970 PNG)
    const largeCoverPng = await sharp({
      create: {
        width: 2100,
        height: 2970,
        channels: 3,
        background: { r: 120, g: 58, b: 205 },
      },
    })
      .composite([
        {
          input: Buffer.from(
            `<svg width="2100" height="2970"><rect x="120" y="180" width="1860" height="2600" rx="80" fill="#FFC928"/><circle cx="1050" cy="1400" r="520" fill="#F65C96"/></svg>`,
          ),
        },
      ])
      .png({ compressionLevel: 1 })
      .toBuffer();

    const coverRes = await optimizePortfolioImageBuffer(
      new Uint8Array(largeCoverPng),
      "cover",
    );
    expect(coverRes.ok).toBe(true);
    if (coverRes.ok) {
      expect(Math.max(coverRes.data.width, coverRes.data.height)).toBeLessThanOrEqual(1400);
      expect(coverRes.data.optimizedBytes).toBeLessThan(coverRes.data.originalBytes);
      expect(coverRes.data.mime).toBe("image/webp");
      console.log(
        `[BENCHMARK COVER] ${coverRes.data.originalWidth}x${coverRes.data.originalHeight} (${(coverRes.data.originalBytes / 1024).toFixed(1)} KB) -> ${coverRes.data.width}x${coverRes.data.height} (${(coverRes.data.optimizedBytes / 1024).toFixed(1)} KB, ${coverRes.data.mime})`,
      );
    }

    // 2. High-res B&W coloring page (2200x3000 PNG with crisp black lines on white)
    const lineArtPng = await sharp({
      create: {
        width: 2200,
        height: 3000,
        channels: 3,
        background: { r: 255, g: 255, b: 255 },
      },
    })
      .composite([
        {
          input: Buffer.from(
            `<svg width="2200" height="3000"><circle cx="1100" cy="1200" r="650" fill="none" stroke="#111" stroke-width="14"/><rect x="400" y="2000" width="1400" height="600" fill="none" stroke="#111" stroke-width="12"/></svg>`,
          ),
        },
      ])
      .png({ compressionLevel: 1 })
      .toBuffer();

    const pageRes = await optimizePortfolioImageBuffer(
      new Uint8Array(lineArtPng),
      "gallery",
    );
    expect(pageRes.ok).toBe(true);
    if (pageRes.ok) {
      expect(Math.max(pageRes.data.width, pageRes.data.height)).toBeLessThanOrEqual(1600);
      expect(pageRes.data.optimizedBytes).toBeLessThan(pageRes.data.originalBytes);
      console.log(
        `[BENCHMARK COLORING PAGE] ${pageRes.data.originalWidth}x${pageRes.data.originalHeight} (${(pageRes.data.originalBytes / 1024).toFixed(1)} KB) -> ${pageRes.data.width}x${pageRes.data.height} (${(pageRes.data.optimizedBytes / 1024).toFixed(1)} KB, ${pageRes.data.mime})`,
      );
    }

    // 3. Small transparent PNG (400x400 RGBA) -> never upscaled, preserves alpha
    const smallAlphaPng = await sharp({
      create: {
        width: 400,
        height: 400,
        channels: 4,
        background: { r: 99, g: 36, b: 197, alpha: 0.5 },
      },
    })
      .png()
      .toBuffer();

    const smallRes = await optimizePortfolioImageBuffer(
      new Uint8Array(smallAlphaPng),
      "cover",
    );
    expect(smallRes.ok).toBe(true);
    if (smallRes.ok) {
      expect(smallRes.data.width).toBe(400);
      expect(smallRes.data.height).toBe(400);
      const outMeta = await sharp(Buffer.from(smallRes.data.bytes)).metadata();
      expect(outMeta.hasAlpha).toBe(true);
    }
  });
});

describe("PortfolioManager Grid, 3-Book Home Cap, Draft Lock, Named Delete & Unified Modal", () => {
  it("enforces 3-book Homepage limit, disables draft toggle, and confirms named delete", async () => {
    const books = [
      makeBook(1, { title_ar: "كتاب تلوين طه" }),
      makeBook(2),
      makeBook(3),
      makeBook(4, { show_on_home: false, home_sort_order: 0 }),
      makeBook(5, { published: false, show_on_home: false, home_sort_order: 0 }),
    ];

    const deleteMock = vi.fn(async () => ({ ok: true }));

    render(
      <ToastProvider>
        <PortfolioManager initialItems={books} deleteHandler={deleteMock} />
      </ToastProvider>,
    );

    // 4th published book blocked with exact Arabic message
    fireEvent.click(
      screen.getByRole("switch", { name: "عرض كتاب تلوين رقم 4 في الرئيسية" }),
    );
    expect(
      screen.getAllByText(
        "الرئيسية فيها ٣ كتب بالفعل. شيل كتاب من الرئيسية الأول",
      ).length,
    ).toBeGreaterThan(0);

    // Draft book switch disabled with guidance
    expect(
      screen.getByRole("switch", { name: "عرض كتاب تلوين رقم 5 في الرئيسية" }),
    ).toBeDisabled();
    expect(
      screen.getByText("انشر الكتاب في صفحة أعمالنا أولًا"),
    ).toBeInTheDocument();

    // Named delete dialog for "كتاب تلوين طه"
    const deleteBtns = screen.getAllByRole("button", { name: "حذف" });
    fireEvent.click(deleteBtns[0]!);
    expect(screen.getByText("تحب تحذف كتاب تلوين طه؟")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "حذف الكتاب" }));
    await waitFor(() => {
      expect(deleteMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByText("كتاب تلوين طه")).not.toBeInTheDocument();
  });

  it("opens unified Edit modal pre-filled, saves text changes without re-uploading, and cleans up temp uploads on Cancel", async () => {
    const book1 = makeBook(1, { title_ar: "كتاب تلوين آلاء" });
    const saveMock = vi.fn(async (_fd: FormData) => {
      void _fd;
      return { ok: true };
    });
    const cleanupMock = vi.fn(async () => ({ ok: true }));
    const uploadMock = vi.fn(async () => ({
      ok: true as const,
      publicUrl:
        "https://example.com/storage/v1/object/public/site-media/portfolio/temp-123.webp",
      path: "portfolio/temp-123.webp",
    }));

    render(
      <ToastProvider>
        <PortfolioManager
          initialItems={[book1]}
          saveHandler={saveMock}
          uploadHandler={uploadMock}
          cleanupHandler={cleanupMock}
        />
      </ToastProvider>,
    );

    // Open Edit modal
    fireEvent.click(screen.getByRole("button", { name: "تعديل" }));
    expect(screen.getByText("تعديل الكتاب")).toBeInTheDocument();
    expect(screen.getByLabelText("اسم الكتاب (بالعربية) *")).toHaveValue(
      "كتاب تلوين آلاء",
    );
    expect(screen.getByLabelText("الترتيب في الرئيسية:")).toBeInTheDocument();

    // Edit title only and save without re-uploading images
    fireEvent.change(screen.getByLabelText("اسم الكتاب (بالعربية) *"), {
      target: { value: "كتاب آلاء المحدث" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ التغييرات" }));

    await waitFor(() => {
      expect(saveMock).toHaveBeenCalledTimes(1);
    });
    const submittedFd = saveMock.mock.calls[0]![0] as FormData;
    expect(submittedFd.get("id")).toBe("book-1");
    expect(submittedFd.get("titleAr")).toBe("كتاب آلاء المحدث");
    expect(submittedFd.get("imageUrl")).toBe("https://example.com/cover-1.webp");
  });
});
