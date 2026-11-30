"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Home,
  Images,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { PortfolioEntryRow } from "@/lib/supabase/types";
import { useToast } from "@/components/shared/toast-provider";
import {
  deletePortfolioItemAction,
  togglePortfolioHomeAction,
  type UploadPublicMediaResult,
} from "@/features/admin/media-actions";
import { toArabicDigits } from "@/features/admin/whatsapp-draft";
import { cn } from "@/lib/utils";
import { PortfolioBookModal } from "./portfolio-book-modal";

interface PortfolioManagerProps {
  initialItems: PortfolioEntryRow[];
  toggleHomeHandler?: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
  deleteHandler?: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
  uploadHandler?: (fd: FormData) => Promise<UploadPublicMediaResult>;
  saveHandler?: (fd: FormData) => Promise<{ ok: boolean; error?: string }>;
  cleanupHandler?: (paths: string[]) => Promise<{ ok: boolean }>;
}

export function PortfolioManager({
  initialItems,
  toggleHomeHandler,
  deleteHandler,
  uploadHandler,
  saveHandler,
  cleanupHandler,
}: PortfolioManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [items, setItems] = useState<PortfolioEntryRow[]>(initialItems);
  const [sortBy, setSortBy] = useState<"newest" | "home_first">("newest");

  // Modal state (Add / Edit)
  const [modalState, setModalState] = useState<{
    open: boolean;
    mode: "create" | "edit";
    book: PortfolioEntryRow | null;
  }>({ open: false, mode: "create", book: null });

  // Delete confirmation dialog state
  const [deleteTarget, setDeleteTarget] = useState<PortfolioEntryRow | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  // Per-card toggle saving & inline error states
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
  const [cardErrors, setCardErrors] = useState<Record<string, string>>({});

  // Sync items if server passes a refreshed array
  const [prevInitial, setPrevInitial] = useState(initialItems);
  if (initialItems !== prevInitial) {
    setPrevInitial(initialItems);
    setItems(initialItems);
  }

  const totalHomeSelected = useMemo(
    () => items.filter((i) => i.show_on_home && i.published).length,
    [items],
  );

  const sortedItems = useMemo(() => {
    const copy = [...items];
    if (sortBy === "home_first") {
      copy.sort((a, b) => {
        const aHome = a.show_on_home && a.published ? 1 : 0;
        const bHome = b.show_on_home && b.published ? 1 : 0;
        if (bHome !== aHome) return bHome - aHome;
        if (aHome && bHome) {
          return (a.home_sort_order || 99) - (b.home_sort_order || 99);
        }
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
    }
    return copy;
  }, [items, sortBy]);

  async function handleToggleHome(item: PortfolioEntryRow) {
    if (togglingIds[item.id]) return;

    if (!item.published) {
      setCardErrors((prev) => ({
        ...prev,
        [item.id]: "انشر الكتاب في صفحة أعمالنا أولًا",
      }));
      return;
    }

    const nextValue = !item.show_on_home;

    if (nextValue && totalHomeSelected >= 3) {
      const limitMsg = "الرئيسية فيها ٣ كتب بالفعل. شيل كتاب من الرئيسية الأول";
      setCardErrors((prev) => ({ ...prev, [item.id]: limitMsg }));
      showToast({ variant: "error", title: limitMsg });
      return;
    }

    setCardErrors((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setTogglingIds((prev) => ({ ...prev, [item.id]: true }));

    try {
      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("showOnHome", String(nextValue));

      const handler = toggleHomeHandler ?? togglePortfolioHomeAction;
      const res = await handler(fd);

      if (!res.ok) {
        const msg = res.error ?? "تعذّر حفظ حالة العرض في الرئيسية.";
        setCardErrors((prev) => ({ ...prev, [item.id]: msg }));
        showToast({ variant: "error", title: msg });
        return;
      }

      setItems((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                show_on_home: nextValue,
                home_sort_order: nextValue
                  ? Math.max(1, totalHomeSelected + 1)
                  : 0,
              }
            : row,
        ),
      );

      showToast({
        variant: "success",
        title: nextValue
          ? "تم عرض الكتاب في الصفحة الرئيسية"
          : "تم إخفاء الكتاب من الرئيسية (لا يزال منشورًا في أعمالنا)",
      });
      router.refresh();
    } catch {
      const msg = "حدث خطأ في الاتصال. تم الاحتفاظ بالحالة السابقة.";
      setCardErrors((prev) => ({ ...prev, [item.id]: msg }));
      showToast({ variant: "error", title: msg });
    } finally {
      setTogglingIds((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  }

  async function confirmDelete() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);

    try {
      const fd = new FormData();
      fd.set("id", deleteTarget.id);
      const handler = deleteHandler ?? deletePortfolioItemAction;
      const res = await handler(fd);

      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذّر حذف الكتاب.",
        });
        setIsDeleting(false);
        return;
      }

      const removedId = deleteTarget.id;
      setItems((prev) => prev.filter((row) => row.id !== removedId));
      setDeleteTarget(null);
      setIsDeleting(false);
      showToast({
        variant: "success",
        title: "تم حذف الكتاب بنجاح",
      });
      router.refresh();
    } catch {
      showToast({
        variant: "error",
        title: "حدث خطأ أثناء الحذف. حاول مرة أخرى.",
      });
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ================= Header: "معرض الأعمال" + Yellow Underline & "+ إضافة كتاب جديد" ================= */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col items-start">
          <div className="flex items-center gap-2">
            <h1 className="text-[26px] leading-tight font-black text-[#241747] sm:text-[32px]">
              معرض الأعمال
            </h1>
            <svg
              aria-hidden="true"
              viewBox="0 0 22 24"
              className="h-5 w-5 shrink-0"
            >
              <line x1="4" y1="6" x2="16" y2="10" stroke="#F65C96" strokeWidth="3" strokeLinecap="round" />
              <line x1="2" y1="14" x2="15" y2="15" stroke="#FFC928" strokeWidth="3" strokeLinecap="round" />
              <line x1="5" y1="21" x2="16" y2="19" stroke="#F65C96" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 130 12"
            className="mt-1 h-2.5 w-28 sm:w-32"
          >
            <path
              d="M 4,8 C 36,3.5 92,3 126,7.5"
              fill="none"
              stroke="#FFC928"
              strokeWidth="5.5"
              strokeLinecap="round"
            />
          </svg>
        </div>

        <button
          type="button"
          onClick={() =>
            setModalState({ open: true, mode: "create", book: null })
          }
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(99,36,197,0.45)] transition-colors hover:bg-[#541CA9]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>إضافة كتاب جديد</span>
        </button>
      </header>

      {/* ================= Summary & Sort Bar ================= */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAE0F6] bg-white px-4 py-3 shadow-[0_4px_18px_-10px_rgba(67,21,140,0.1)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F5FF] px-3.5 py-1 text-xs font-extrabold text-[#241747]">
            <Images className="h-3.5 w-3.5 text-[#6324C5]" aria-hidden="true" />
            <span>إجمالي الكتب {toArabicDigits(items.length)}</span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3EAFF] px-3.5 py-1 text-xs font-extrabold text-[#6324C5]">
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              المختار للرئيسية: {toArabicDigits(totalHomeSelected)} / ٣
            </span>
          </span>
        </div>

        <select
          aria-label="ترتيب الأعمال"
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as "newest" | "home_first")
          }
          className="h-9 cursor-pointer rounded-xl border border-[#E6DAF5] bg-[#FAF7FF] px-3 text-xs font-bold text-[#43158C] focus:border-[#6324C5] focus:outline-none"
        >
          <option value="newest">الأحدث أولًا</option>
          <option value="home_first">المختارة للرئيسية أولًا</option>
        </select>
      </div>

      {/* ================= Books Cards Grid ================= */}
      {sortedItems.length === 0 ? (
        <section className="flex flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-[#DFD2F2] bg-white px-6 py-16 text-center shadow-2xs">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
            <Images className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="text-base font-extrabold text-[#241747]">
            لسه مفيش أعمال في المعرض
          </p>
          <button
            type="button"
            onClick={() =>
              setModalState({ open: true, mode: "create", book: null })
            }
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#541CA9]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إضافة كتاب جديد</span>
          </button>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {sortedItems.map((item) => {
            const title = item.title_ar || item.title;
            const isDraft = !item.published;
            const isHomeActive = Boolean(item.show_on_home && item.published);
            const isToggling = Boolean(togglingIds[item.id]);
            const cardErr = cardErrors[item.id];

            return (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-3xl border border-[#EAE0F6] bg-white p-3.5 shadow-[0_8px_28px_-14px_rgba(67,21,140,0.16)] transition-shadow hover:shadow-[0_14px_34px_-12px_rgba(67,21,140,0.22)]"
              >
                {/* Uniform Full-Cover Display (object-contain on soft backdrop — NEVER crops tall covers!) */}
                <div className="relative flex aspect-[4/4.3] w-full items-center justify-center overflow-hidden rounded-2xl bg-[#F7F2FF] p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={title}
                    loading="lazy"
                    className="h-full w-full object-contain drop-shadow-[0_8px_16px_rgba(36,23,71,0.14)]"
                  />

                  {isDraft && (
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-[#241747]/80 px-3 py-1 text-[11px] font-extrabold text-white backdrop-blur-xs">
                      مسودة
                    </span>
                  )}
                </div>

                {/* Book Title */}
                <h2 className="mt-3.5 line-clamp-1 text-center text-base font-black text-[#241747]">
                  {title}
                </h2>

                {/* Control 1: "عرض في الرئيسية" Toggle */}
                <div className="mt-3 flex flex-col gap-1.5 rounded-2xl border border-[#EFE8F8] bg-[#FAF7FF] px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#43158C]">
                      {isHomeActive ? "معروض في الرئيسية" : "عرض في الرئيسية"}
                    </span>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isHomeActive}
                      aria-label={`عرض ${title} في الرئيسية`}
                      disabled={isDraft || isToggling}
                      onClick={() => void handleToggleHome(item)}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45",
                        isHomeActive ? "bg-[#6324C5]" : "bg-[#D8CBEB]",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white shadow-xs transition-transform",
                          isHomeActive ? "-translate-x-5.5" : "-translate-x-1",
                        )}
                      >
                        {isToggling && (
                          <Loader2 className="h-3 w-3 animate-spin text-[#6324C5]" />
                        )}
                      </span>
                    </button>
                  </div>

                  {isDraft && (
                    <p className="text-[11px] font-bold text-[#B76B00]">
                      انشر الكتاب في صفحة أعمالنا أولًا
                    </p>
                  )}

                  {cardErr && !isDraft && (
                    <p
                      role="alert"
                      className="flex items-start gap-1 text-[11px] leading-snug font-bold text-[#D92D4B]"
                    >
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{cardErr}</span>
                    </p>
                  )}
                </div>

                {/* Controls 2 & 3: "تعديل" & "حذف" */}
                <div className="mt-3 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setModalState({ open: true, mode: "edit", book: item })
                    }
                    className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#F3EAFF] px-3 py-2 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#E5D3FC]"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تعديل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#FFF0F3] px-3 py-2 text-xs font-extrabold text-[#D92D4B] transition-colors hover:bg-[#FDE2E7]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>حذف</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* ================= Unified Add / Edit Book Modal ================= */}
      {modalState.open && (
        <PortfolioBookModal
          key={`${modalState.mode}-${modalState.book?.id ?? "new"}`}
          open={modalState.open}
          mode={modalState.mode}
          book={modalState.book}
          onClose={() =>
            setModalState({ open: false, mode: "create", book: null })
          }
          onSaved={() => {
            setModalState({ open: false, mode: "create", book: null });
            router.refresh();
          }}
          uploadHandler={uploadHandler}
          saveHandler={saveHandler}
          cleanupHandler={cleanupHandler}
        />
      )}

      {/* ================= Named Delete Confirmation Dialog ================= */}
      {deleteTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex items-center justify-center bg-[#241747]/50 p-4 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isDeleting) {
                setDeleteTarget(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-book-title"
              dir="rtl"
              className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-[#EAE0F6] bg-white p-6 text-center shadow-[0_24px_60px_-12px_rgba(36,23,71,0.38)]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF0F3] text-[#D92D4B]">
                <Trash2 className="h-6 w-6" aria-hidden="true" />
              </div>

              <h2
                id="delete-book-title"
                className="text-base leading-relaxed font-black text-[#241747]"
              >
                تحب تحذف {deleteTarget.title_ar || deleteTarget.title}؟
              </h2>

              <p className="text-xs leading-relaxed text-[#625B75]">
                سيتم حذف الكتاب وصوره من معرض الأعمال والصفحة الرئيسية نهائيًا.
              </p>

              <div className="mt-1 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E6DAF5] bg-white px-4 text-sm font-bold text-[#43158C] hover:bg-[#FAF7FF] disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void confirmDelete()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#D92D4B] px-4 text-sm font-extrabold text-white hover:bg-[#B4233C] disabled:opacity-65"
                >
                  {isDeleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>حذف الكتاب</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
