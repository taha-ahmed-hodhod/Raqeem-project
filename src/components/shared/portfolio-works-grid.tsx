"use client";

import { useCallback, useRef, useState } from "react";
import { useLocale } from "next-intl";
import type { Locale } from "@/lib/i18n/routing";
import type { PortfolioShowcaseItem } from "@/features/portfolio/portfolio-data";
import { LibraryArchUnit } from "./portfolio-bookshelf-section";
import { PortfolioCaseStudyModal } from "./portfolio-case-study-modal";
import { cn } from "@/lib/utils";

interface PortfolioWorksGridProps {
  items: PortfolioShowcaseItem[];
}

function chunkItems<T>(arr: T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    rows.push(arr.slice(i, i + size));
  }
  return rows;
}

/**
 * Full "أعمالنا" (/works) gallery displaying ALL published works using the
 * exact same carved lavender arched storybook-library style and vertical A4 (210:297)
 * book template as the Homepage ("أبطال من عالم رقيم").
 */
export function PortfolioWorksGrid({ items }: PortfolioWorksGridProps) {
  const locale = useLocale() as Locale;
  const isAr = locale === "ar";

  const [selectedItem, setSelectedItem] =
    useState<PortfolioShowcaseItem | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  const openItem = useCallback(
    (item: PortfolioShowcaseItem, el: HTMLElement | null) => {
      triggerRef.current = el;
      setSelectedItem(item);
    },
    [],
  );

  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-[#E8E1F2] bg-[#FFFDF7] p-12 text-center shadow-xs">
        <p className="text-base font-bold text-[#625B75]">
          {isAr
            ? "سيتم إضافة أحدث أعمال رقيم هنا قريباً."
            : "Raqeem's latest works will appear here soon."}
        </p>
      </div>
    );
  }

  // Group all published works into library cabinets of up to 3 connected arches per row on desktop
  const libraryRows = chunkItems(items, 3);

  return (
    <div className="flex flex-col gap-10 sm:gap-12">
      {libraryRows.map((rowItems, rowIdx) => {
        const rowColsClass =
          rowItems.length === 1
            ? "md:grid-cols-1 md:max-w-sm"
            : rowItems.length === 2
              ? "md:grid-cols-2 md:max-w-3xl"
              : "md:grid-cols-3 md:max-w-6xl";

        return (
          <div
            key={`library-row-${rowIdx}`}
            className="flex w-full justify-center"
          >
            {/* Desktop & Tablet: Connected Carved Lavender Library Row (1–3 arches) */}
            <div className={cn("hidden w-full md:block", rowColsClass)}>
              <div className="relative rounded-[28px] border-[3px] border-[#B68CE8] bg-gradient-to-b from-[#E5D4FA] via-[#DCC5F7] to-[#D1B5F4] p-4 shadow-[0_22px_48px_-14px_rgba(88,42,148,0.28)] ring-2 ring-inset ring-white/50 lg:p-5">
                <div
                  className={cn(
                    "grid items-stretch gap-4 lg:gap-5",
                    rowItems.length === 1
                      ? "grid-cols-1"
                      : rowItems.length === 2
                        ? "grid-cols-2"
                        : "grid-cols-3",
                  )}
                >
                  {rowItems.map((item, colIdx) => (
                    <LibraryArchUnit
                      key={item.id}
                      item={item}
                      alcoveIndex={colIdx}
                      isAr={isAr}
                      onOpen={openItem}
                      isCenterArch={
                        rowItems.length === 3 ? colIdx === 1 : colIdx === 0
                      }
                    />
                  ))}
                </div>

                {/* Bottom Library Base Molding */}
                <div
                  aria-hidden="true"
                  className="mt-4 h-3 w-full rounded-full bg-gradient-to-b from-[#CAAAF0] to-[#B68EE6] shadow-inner"
                />
              </div>
            </div>

            {/* Mobile: Individual Carved Lavender Arch Cards stacked cleanly */}
            <div className="flex w-full flex-col items-center gap-6 md:hidden">
              {rowItems.map((item, colIdx) => (
                <div
                  key={`mobile-${item.id}`}
                  className="w-full max-w-[330px] rounded-[24px] border-[3px] border-[#B68CE8] bg-gradient-to-b from-[#E5D4FA] via-[#DCC5F7] to-[#D1B5F4] p-3 shadow-[0_16px_32px_-10px_rgba(88,42,148,0.24)]"
                >
                  <LibraryArchUnit
                    item={item}
                    alcoveIndex={(rowIdx * 3 + colIdx) % 3}
                    isAr={isAr}
                    onOpen={openItem}
                    isCenterArch
                  />
                </div>
              ))}
            </div>
          </div>
        );
      })}

      {/* Shared 3D Open-Book Details Modal */}
      <PortfolioCaseStudyModal
        item={selectedItem}
        isAr={isAr}
        onClose={() => setSelectedItem(null)}
        restoreFocusRef={triggerRef}
      />
    </div>
  );
}
