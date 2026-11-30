import sharp, { type Metadata, type WebpOptions } from "sharp";
import { detectImageMimeFromBytes } from "@/lib/security/upload-validation";

export type PortfolioImageRole = "cover" | "gallery";

export interface OptimizedPortfolioImage {
  bytes: Uint8Array;
  mime: "image/webp" | "image/jpeg" | "image/png";
  ext: "webp" | "jpg" | "png";
  originalBytes: number;
  optimizedBytes: number;
  originalWidth: number;
  originalHeight: number;
  width: number;
  height: number;
  wasOptimized: boolean;
}

const MAX_DIMENSION_BY_ROLE: Record<PortfolioImageRole, number> = {
  // Covers: crisp Arabic title + vibrant artwork at 1400px max edge
  cover: 1400,
  // Interior coloring pages: preserve fine black-and-white outlines at 1600px max edge
  gallery: 1600,
};

const MAX_INPUT_PIXELS = 12000;
const MIN_INPUT_PIXELS = 32;

/**
 * Server-side image compression and validation strictly for public portfolio
 * images (`site-media/portfolio`).
 * - Validates real file signature & decoded pixel dimensions
 * - Preserves EXIF orientation and aspect ratio (never crops, never upscales)
 * - Preserves transparency (WebP supports full alpha channel)
 * - Uses crisp settings suited for Arabic cover typography & B&W coloring lines
 * - Never replaces an already-optimized image with a larger file
 */
export async function optimizePortfolioImageBuffer(
  inputBytes: Uint8Array,
  role: PortfolioImageRole,
): Promise<
  | { ok: true; data: OptimizedPortfolioImage }
  | { ok: false; error: string }
> {
  const detectedMime = detectImageMimeFromBytes(inputBytes);
  if (!detectedMime) {
    return {
      ok: false,
      error: "صيغة الملف غير مدعومة. يرجى رفع صورة JPG أو PNG أو WebP.",
    };
  }

  let metadata: Metadata;
  try {
    metadata = await sharp(inputBytes, { failOn: "error" }).metadata();
  } catch {
    return {
      ok: false,
      error: "تعذّر قراءة الصورة. تأكد أن الملف صورة سليمة غير تالفة.",
    };
  }

  const rawWidth = metadata.width ?? 0;
  const rawHeight = metadata.height ?? 0;

  if (
    rawWidth < MIN_INPUT_PIXELS ||
    rawHeight < MIN_INPUT_PIXELS ||
    rawWidth > MAX_INPUT_PIXELS ||
    rawHeight > MAX_INPUT_PIXELS
  ) {
    return {
      ok: false,
      error: "أبعاد الصورة غير صالحة. يرجى اختيار صورة واضحة بمقاس مناسب.",
    };
  }

  // Account for EXIF rotation (orientations 5..8 swap width & height)
  const isRotated =
    typeof metadata.orientation === "number" &&
    metadata.orientation >= 5 &&
    metadata.orientation <= 8;
  const orientedWidth = isRotated ? rawHeight : rawWidth;
  const orientedHeight = isRotated ? rawWidth : rawHeight;

  const maxEdge = MAX_DIMENSION_BY_ROLE[role];
  const needsResize = Math.max(orientedWidth, orientedHeight) > maxEdge;

  try {
    // Detect low-saturation line-art (e.g., B&W coloring pages) using channel stats
    let isLikelyLineArt = false;
    if (role === "gallery") {
      const stats = await sharp(inputBytes).stats();
      if (stats.channels.length >= 3) {
        const meanR = stats.channels[0]!.mean;
        const meanG = stats.channels[1]!.mean;
        const meanB = stats.channels[2]!.mean;
        const maxDiff = Math.max(
          Math.abs(meanR - meanG),
          Math.abs(meanG - meanB),
          Math.abs(meanR - meanB),
        );
        // Near-grayscale with bright white page background -> crisp B&W coloring page
        if (maxDiff < 12 && (meanR + meanG + meanB) / 3 > 165) {
          isLikelyLineArt = true;
        }
      }
    }

    let pipeline = sharp(inputBytes).rotate();

    if (needsResize) {
      pipeline = pipeline.resize({
        width: maxEdge,
        height: maxEdge,
        fit: "inside",
        withoutEnlargement: true,
        kernel: sharp.kernel.lanczos3,
      });
    }

    const webpOptions: WebpOptions = isLikelyLineArt
      ? {
          quality: 84,
          nearLossless: true,
          alphaQuality: 95,
          effort: 5,
        }
      : {
          quality: role === "cover" ? 84 : 82,
          alphaQuality: 90,
          smartSubsample: false, // keeps Arabic text & fine lines crisp
          effort: 5,
        };

    const { data: webpBuffer, info } = await pipeline
      .webp(webpOptions)
      .toBuffer({ resolveWithObject: true });

    // Never replace an already-optimized, correctly-sized file with a larger output
    if (!needsResize && webpBuffer.byteLength >= inputBytes.byteLength) {
      const origExt =
        detectedMime === "image/png"
          ? "png"
          : detectedMime === "image/webp"
            ? "webp"
            : "jpg";
      return {
        ok: true,
        data: {
          bytes: inputBytes,
          mime: detectedMime,
          ext: origExt,
          originalBytes: inputBytes.byteLength,
          optimizedBytes: inputBytes.byteLength,
          originalWidth: orientedWidth,
          originalHeight: orientedHeight,
          width: orientedWidth,
          height: orientedHeight,
          wasOptimized: false,
        },
      };
    }

    return {
      ok: true,
      data: {
        bytes: new Uint8Array(webpBuffer),
        mime: "image/webp",
        ext: "webp",
        originalBytes: inputBytes.byteLength,
        optimizedBytes: webpBuffer.byteLength,
        originalWidth: orientedWidth,
        originalHeight: orientedHeight,
        width: info.width,
        height: info.height,
        wasOptimized: true,
      },
    };
  } catch {
    return {
      ok: false,
      error: "تعذّر معالجة وضغط الصورة. يرجى المحاولة مرة أخرى.",
    };
  }
}
