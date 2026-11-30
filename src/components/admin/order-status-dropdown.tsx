"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import type { OrderLifecycleStage } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";

export const ORDER_STAGE_META: Array<{
  value: OrderLifecycleStage;
  label: string;
  pillClass: string;
  dotClass: string;
}> = [
  {
    value: "new",
    label: "جديد",
    pillClass: "bg-[#FFF7DC] text-[#B76B00] border-[#FFE49A]",
    dotClass: "bg-[#F59E0B]",
  },
  {
    value: "contacted",
    label: "تم التواصل",
    pillClass: "bg-[#F3EAFF] text-[#6324C5] border-[#DFC9FA]",
    dotClass: "bg-[#6324C5]",
  },
  {
    value: "confirmed",
    label: "تم التأكيد",
    pillClass: "bg-[#E7F8F0] text-[#16875D] border-[#BCEAD5]",
    dotClass: "bg-[#16875D]",
  },
  {
    value: "designing",
    label: "جاري الرسم",
    pillClass: "bg-[#EEF4FF] text-[#2563EB] border-[#C7DCFF]",
    dotClass: "bg-[#2563EB]",
  },
  {
    value: "printing",
    label: "قيد الطباعة",
    pillClass: "bg-[#FFF0F6] text-[#C42B6E] border-[#FBCFE3]",
    dotClass: "bg-[#F65C96]",
  },
  {
    value: "shipped",
    label: "تم الشحن",
    pillClass: "bg-[#EDF6FF] text-[#1D4ED8] border-[#C6E0FF]",
    dotClass: "bg-[#1D4ED8]",
  },
  {
    value: "delivered",
    label: "تم التسليم",
    pillClass: "bg-[#E7F8F0] text-[#16875D] border-[#BCEAD5]",
    dotClass: "bg-[#16875D]",
  },
  {
    value: "on_hold",
    label: "معلق",
    pillClass: "bg-[#F4F1FA] text-[#625B75] border-[#E0D8EE]",
    dotClass: "bg-[#7D7096]",
  },
  {
    value: "cancelled",
    label: "ملغي",
    pillClass: "bg-[#FFF0F3] text-[#D92D4B] border-[#FAC7D2]",
    dotClass: "bg-[#D92D4B]",
  },
];

export function getStageMeta(stage: OrderLifecycleStage) {
  return (
    ORDER_STAGE_META.find((m) => m.value === stage) ?? ORDER_STAGE_META[0]!
  );
}

interface OrderStatusDropdownProps {
  orderId: string;
  orderReference: string;
  currentStage: OrderLifecycleStage;
  isSaving: boolean;
  onSelectStage: (nextStage: OrderLifecycleStage) => void;
}

export function OrderStatusDropdown({
  orderId,
  orderReference,
  currentStage,
  isSaving,
  onSelectStage,
}: OrderStatusDropdownProps) {
  const [open, setOpen] = useState(false);
  const [focusedIdx, setFocusedIdx] = useState(0);
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const meta = getStageMeta(currentStage);

  const updateMenuPosition = useCallback(() => {
    if (!triggerRef.current || typeof window === "undefined") return;
    const rect = triggerRef.current.getBoundingClientRect();
    const menuWidth = 176;
    const menuHeight = 324;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < menuHeight + 12 && rect.top > spaceBelow;

    // Clamp horizontally within viewport with 12px margin
    const idealLeft = rect.left;
    const clampedLeft = Math.max(
      12,
      Math.min(idealLeft, window.innerWidth - menuWidth - 12),
    );
    const top = openUpward
      ? Math.max(12, rect.top - menuHeight - 6)
      : Math.min(window.innerHeight - menuHeight - 12, rect.bottom + 6);

    setMenuPos({ top, left: clampedLeft, openUpward });
  }, []);

  useEffect(() => {
    if (!open) return;
    updateMenuPosition();

    function handleOutsideClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIdx((prev) => (prev + 1) % ORDER_STAGE_META.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIdx(
          (prev) =>
            (prev - 1 + ORDER_STAGE_META.length) % ORDER_STAGE_META.length,
        );
      } else if (e.key === "Enter" || e.key === " ") {
        const activeOption = ORDER_STAGE_META[focusedIdx];
        if (activeOption) {
          e.preventDefault();
          setOpen(false);
          if (activeOption.value !== currentStage) {
            onSelectStage(activeOption.value);
          }
          triggerRef.current?.focus();
        }
      }
    }

    window.addEventListener("scroll", updateMenuPosition, true);
    window.addEventListener("resize", updateMenuPosition);
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", updateMenuPosition, true);
      window.removeEventListener("resize", updateMenuPosition);
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, focusedIdx, currentStage, onSelectStage, updateMenuPosition]);

  function handleToggle() {
    if (isSaving) return;
    if (!open) {
      const currentIdx = Math.max(
        0,
        ORDER_STAGE_META.findIndex((m) => m.value === currentStage),
      );
      setFocusedIdx(currentIdx);
      updateMenuPosition();
    }
    setOpen((prev) => !prev);
  }

  return (
    <div className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        disabled={isSaving}
        onClick={handleToggle}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`stage-menu-${orderId}`}
        aria-label={`تغيير حالة الطلب ${orderReference}: ${meta.label}`}
        className={cn(
          "inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold transition-all hover:brightness-95 focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:outline-none disabled:cursor-wait disabled:opacity-70",
          meta.pillClass,
        )}
      >
        {isSaving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
        ) : null}
        <span>{meta.label}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 shrink-0 transition-transform duration-150",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open &&
        menuPos &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={menuRef}
            id={`stage-menu-${orderId}`}
            role="listbox"
            dir="rtl"
            aria-label={`حالات الطلب ${orderReference}`}
            style={{
              position: "fixed",
              top: menuPos.top,
              left: menuPos.left,
              width: 176,
            }}
            className="z-[150] max-h-[324px] overflow-y-auto rounded-2xl border border-[#E6DAF5] bg-white p-1.5 shadow-[0_18px_40px_-10px_rgba(36,23,71,0.28)]"
          >
            {ORDER_STAGE_META.map((opt, idx) => {
              const isSelected = opt.value === currentStage;
              const isFocused = idx === focusedIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setFocusedIdx(idx)}
                  onClick={() => {
                    setOpen(false);
                    if (opt.value !== currentStage) {
                      onSelectStage(opt.value);
                    }
                    triggerRef.current?.focus();
                  }}
                  className={cn(
                    "flex min-h-[34px] w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-right text-xs font-extrabold transition-colors",
                    isSelected
                      ? "bg-[#F3EAFF] text-[#43158C]"
                      : isFocused
                        ? "bg-[#FAF7FF] text-[#241747]"
                        : "text-[#4F4368] hover:bg-[#FAF7FF]",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={cn("h-2 w-2 shrink-0 rounded-full", opt.dotClass)}
                      aria-hidden="true"
                    />
                    <span>{opt.label}</span>
                  </span>
                  {isSelected && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[#6324C5]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
