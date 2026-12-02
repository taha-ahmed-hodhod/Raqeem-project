import type { HomeSectionVisibility } from "@/features/settings/section-visibility";

export type HomeSectionKey = keyof HomeSectionVisibility;
export type SectionSurfaceTone = "light" | "lavender";

/**
 * Canonical vertical order of sections on the Raqeem Homepage.
 */
export const HOME_SECTION_ORDER: readonly HomeSectionKey[] = [
  "hero",
  "benefits",
  "featuredWorks",
  "packages",
  "reviews",
  "orderForm",
  "socialFollow",
] as const;

export const SECTION_SURFACE_CLASS: Record<SectionSurfaceTone, string> = {
  light: "section-light",
  lavender: "section-lavender",
};

/**
 * Computes alternating section background tones (`light` <-> `lavender`) dynamically
 * based ONLY on the sections that are currently visible on the Homepage.
 *
 * Guarantees that two adjacent visible sections NEVER share the same background tone,
 * even when an Admin hides any combination of sections in System Settings.
 */
export function computeVisibleSectionBackgrounds(
  visibility: HomeSectionVisibility,
  options?: { hasSocialLinks?: boolean },
): Partial<Record<HomeSectionKey, SectionSurfaceTone>> {
  const result: Partial<Record<HomeSectionKey, SectionSurfaceTone>> = {};
  let visibleIndex = 0;

  for (const key of HOME_SECTION_ORDER) {
    const isVisible =
      key === "socialFollow"
        ? Boolean(visibility.socialFollow) && (options?.hasSocialLinks ?? true)
        : Boolean(visibility[key]);

    if (!isVisible) continue;

    result[key] = visibleIndex % 2 === 0 ? "light" : "lavender";
    visibleIndex += 1;
  }

  return result;
}

export function getSectionSurfaceClass(
  tone: SectionSurfaceTone | undefined,
  fallback: SectionSurfaceTone = "light",
): string {
  return SECTION_SURFACE_CLASS[tone ?? fallback];
}
