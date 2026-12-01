"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ExternalLink,
  Globe,
  Loader2,
  Pencil,
  Plus,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import type { SocialLinkRow } from "@/lib/supabase/types";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { useToast } from "@/components/shared/toast-provider";
import {
  deleteSocialLinkAction,
  saveSocialLinkAction,
} from "@/features/social/actions";
import { cn } from "@/lib/utils";

const CORE_PLATFORMS = new Set(["whatsapp", "facebook", "instagram", "tiktok"]);

interface SocialLinksManagerProps {
  initialLinks: SocialLinkRow[];
  saveHandler?: typeof saveSocialLinkAction;
  deleteHandler?: typeof deleteSocialLinkAction;
}

function PlatformBrandIcon({
  iconKey,
}: {
  iconKey: SocialLinkRow["icon_key"];
}) {
  if (iconKey === "whatsapp") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-white shadow-2xs">
        <WhatsAppIcon className="h-5 w-5" />
      </span>
    );
  }
  if (iconKey === "facebook") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1877F2] text-white shadow-2xs">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5">
          <path d="M13.5 22v-8h2.7l.4-3h-3.1V9.1c0-.9.3-1.5 1.6-1.5h1.7V4.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2V11H7.5v3h2.7v8h3.3Z" />
        </svg>
      </span>
    );
  }
  if (iconKey === "instagram") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-2xs">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5">
          <path d="M12 2.2c3.2 0 3.6 0 4.9.1 1.2.1 1.8.2 2.2.4.6.2 1 .5 1.4.9.4.4.7.8.9 1.4.2.4.4 1.1.4 2.2.1 1.3.1 1.6.1 4.8s0 3.6-.1 4.9c-.1 1.2-.2 1.8-.4 2.2-.2.6-.5 1-.9 1.4-.4.4-.8.7-1.4.9-.4.2-1.1.4-2.2.4-1.3.1-1.6.1-4.9.1s-3.6 0-4.9-.1c-1.2-.1-1.8-.2-2.2-.4a3.9 3.9 0 0 1-1.4-.9 3.9 3.9 0 0 1-.9-1.4c-.2-.4-.4-1.1-.4-2.2-.1-1.3-.1-1.6-.1-4.9s0-3.6.1-4.9c.1-1.2.2-1.8.4-2.2.2-.6.5-1 .9-1.4.4-.4.8-.7 1.4-.9.4-.2 1.1-.4 2.2-.4 1.3-.1 1.6-.1 4.9-.1Zm0 3.6a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4Zm0 10.2a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.4-11.8a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z" />
        </svg>
      </span>
    );
  }
  if (iconKey === "tiktok") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#161224] text-white shadow-2xs">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5">
          <path d="M19.6 7.5a5.3 5.3 0 0 1-3.1-1 5.3 5.3 0 0 1-2.1-3.3h-3.1v12.5a2.6 2.6 0 1 1-1.8-2.5V10a5.8 5.8 0 1 0 4.9 5.7V9.4a8.4 8.4 0 0 0 5.2 1.8V7.5Z" />
        </svg>
      </span>
    );
  }
  if (iconKey === "youtube") {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FF0000] text-white shadow-2xs">
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-5 w-5">
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28.4 28.4 0 0 0 2 12a28.4 28.4 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A28.4 28.4 0 0 0 22 12a28.4 28.4 0 0 0-.4-4.8ZM10 15.2V8.8L15.5 12 10 15.2Z" />
        </svg>
      </span>
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#7020D8] text-white shadow-2xs">
      <Globe className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

interface DialogDraft {
  id?: string;
  platform?: string;
  labelAr: string;
  labelEn: string;
  iconKey: SocialLinkRow["icon_key"];
  url: string;
  active: boolean;
}

export function AdminSocialLinksManager({
  initialLinks,
  saveHandler,
  deleteHandler,
}: SocialLinksManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [links, setLinks] = useState<SocialLinkRow[]>(initialLinks);
  const [prevInitial, setPrevInitial] = useState(initialLinks);
  if (initialLinks !== prevInitial) {
    setPrevInitial(initialLinks);
    setLinks(initialLinks);
  }

  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
  const [dialogMode, setDialogMode] = useState<"edit" | "create" | null>(null);
  const [draft, setDraft] = useState<DialogDraft | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [isSavingDialog, setIsSavingDialog] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SocialLinkRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!dialogMode && !deleteTarget) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (dialogMode && !isSavingDialog) {
          setDialogMode(null);
          setDraft(null);
          setDialogError(null);
        }
        if (deleteTarget && !isDeleting) {
          setDeleteTarget(null);
        }
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [dialogMode, isSavingDialog, deleteTarget, isDeleting]);

  function openEditDialog(item: SocialLinkRow) {
    setDialogError(null);
    setDraft({
      id: item.id,
      platform: item.platform,
      labelAr: item.label_ar,
      labelEn: item.label_en,
      iconKey: item.icon_key,
      url: item.url ?? "",
      active: item.active,
    });
    setDialogMode("edit");
  }

  function openCreateDialog() {
    setDialogError(null);
    setDraft({
      labelAr: "",
      labelEn: "",
      iconKey: "youtube",
      url: "",
      active: true,
    });
    setDialogMode("create");
  }

  async function handleToggleVisibility(item: SocialLinkRow) {
    if (togglingIds[item.id]) return;
    const nextActive = !item.active;

    if (nextActive && (!item.url || !item.url.trim())) {
      showToast({
        variant: "error",
        title: "أضف رابط المنصة أولًا",
        description:
          "لا يمكن إظهار منصة للزوار بدون رابط صالح. اضغط تعديل لإضافة الرابط أولًا.",
      });
      return;
    }

    setTogglingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const fd = new FormData();
      fd.set("id", item.id);
      fd.set("platform", item.platform);
      fd.set("labelAr", item.label_ar);
      fd.set("labelEn", item.label_en);
      fd.set("iconKey", item.icon_key);
      fd.set("url", item.url ?? "");
      fd.set("active", String(nextActive));

      const saver = saveHandler ?? saveSocialLinkAction;
      const res = await saver(fd);

      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذّر تحديث حالة ظهور المنصة.",
        });
        if (res.requiresLogin) router.push("/admin/login");
        return;
      }

      setLinks((prev) =>
        prev.map((row) =>
          row.id === item.id ? { ...row, active: nextActive } : row,
        ),
      );
      showToast({
        variant: "success",
        title: nextActive
          ? `تم إظهار ${item.label_ar} على الموقع`
          : `تم إخفاء ${item.label_ar} من الموقع`,
      });
      router.refresh();
    } catch {
      showToast({
        variant: "error",
        title: "حدث خطأ أثناء تحديث الحالة. حاول مرة أخرى.",
      });
    } finally {
      setTogglingIds((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
  }

  async function handleSubmitDialog(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft || isSavingDialog) return;

    setDialogError(null);
    if (draft.labelAr.trim().length < 2) {
      setDialogError("يرجى إدخال اسم المنصة بالعربية.");
      return;
    }
    if (draft.active && !draft.url.trim()) {
      setDialogError("يرجى إضافة رابط صالح أولًا أو إيقاف خيار الظهور للزوار.");
      return;
    }

    setIsSavingDialog(true);
    try {
      const fd = new FormData();
      if (draft.id) fd.set("id", draft.id);
      if (draft.platform) fd.set("platform", draft.platform);
      fd.set("labelAr", draft.labelAr.trim());
      fd.set("labelEn", draft.labelEn.trim() || draft.labelAr.trim());
      fd.set("iconKey", draft.iconKey);
      fd.set("url", draft.url.trim());
      fd.set("active", String(draft.active));

      const saver = saveHandler ?? saveSocialLinkAction;
      const res = await saver(fd);

      if (!res.ok) {
        setDialogError(res.error ?? "تعذّر حفظ بيانات المنصة.");
        if (res.requiresLogin) router.push("/admin/login");
        return;
      }

      if (res.link) {
        if (draft.id) {
          setLinks((prev) =>
            prev.map((r) => (r.id === draft.id ? res.link! : r)),
          );
        } else {
          setLinks((prev) => [...prev, res.link!]);
        }
      } else if (draft.id) {
        setLinks((prev) =>
          prev.map((r) =>
            r.id === draft.id
              ? {
                  ...r,
                  label_ar: draft.labelAr.trim(),
                  label_en: draft.labelEn.trim() || draft.labelAr.trim(),
                  icon_key: draft.iconKey,
                  url: draft.url.trim() || null,
                  active: Boolean(draft.active && draft.url.trim()),
                }
              : r,
          ),
        );
      }

      showToast({
        variant: "success",
        title:
          dialogMode === "edit"
            ? "تم حفظ تعديلات المنصة بنجاح"
            : "تمت إضافة المنصة بنجاح",
      });
      setDialogMode(null);
      setDraft(null);
      router.refresh();
    } catch {
      setDialogError("حدث خطأ في الاتصال. حاول مرة أخرى.");
    } finally {
      setIsSavingDialog(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);

    try {
      const fd = new FormData();
      fd.set("id", deleteTarget.id);
      const deleter = deleteHandler ?? deleteSocialLinkAction;
      const res = await deleter(fd);

      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذّر حذف المنصة.",
        });
        if (res.requiresLogin) router.push("/admin/login");
        setIsDeleting(false);
        return;
      }

      const removedId = deleteTarget.id;
      setLinks((prev) => prev.filter((row) => row.id !== removedId));
      setDeleteTarget(null);
      setIsDeleting(false);
      showToast({
        variant: "success",
        title: "تم حذف المنصة بنجاح",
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
    <section
      aria-label="روابط صفحات السوشيال ميديا"
      className="rounded-[24px] border border-[#E3D6F5] bg-white p-5 shadow-[0_8px_28px_-14px_rgba(54,16,92,0.14)] sm:p-6"
    >
      {/* Header */}
      <div className="mb-5 flex flex-col gap-1 border-b border-[#EFE8F8] pb-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3EDFC] text-[#7020D8]">
            <Share2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="text-lg font-black text-[#36105C] sm:text-xl">
            روابط صفحات السوشيال ميديا
          </h2>
        </div>
        <p className="text-xs font-medium text-[#746780] sm:text-sm">
          أضف أو عدّل روابط حسابات رقيم على منصات التواصل الاجتماعي.
        </p>
      </div>

      {/* Main Split: Right = Compact Rows, Left = Phone Illustration + Add Button */}
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        {/* Compact Read-Only Platform Rows (9 cols) */}
        <div className="flex flex-col gap-3 lg:col-span-9">
          {links.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#DFD2F2] bg-[#FAF7FF] py-10 text-center text-sm font-bold text-[#746780]">
              لا توجد روابط مضافة بعد. اضغط «إضافة رابط جديد» لإضافة أول منصة.
            </div>
          ) : (
            links.map((item) => {
              const isToggling = Boolean(togglingIds[item.id]);
              const canDelete = item.platform !== "whatsapp";
              const hasValidUrl = Boolean(item.url && item.url.trim());

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#EAE0F6] bg-[#F8F4FE] p-3.5 transition-colors hover:border-[#D5BEF5] md:flex-row md:items-center md:justify-between md:gap-4"
                >
                  {/* Right: Brand Icon + Arabic Name */}
                  <div className="flex min-w-0 items-center gap-3 md:w-36 md:shrink-0">
                    <PlatformBrandIcon iconKey={item.icon_key} />
                    <span className="truncate text-sm font-black text-[#28143F]">
                      {item.label_ar}
                    </span>
                  </div>

                  {/* Center: Read-Only LTR URL Pill */}
                  <div className="min-w-0 flex-1 rounded-xl border border-[#E5D8F6] bg-white px-3.5 py-2">
                    <span
                      dir="ltr"
                      className={cn(
                        "block truncate text-left font-mono text-xs font-semibold",
                        hasValidUrl ? "text-[#28143F]" : "text-[#9A8BB0]",
                      )}
                    >
                      {hasValidUrl ? item.url : "لم يتم إضافة رابط بعد"}
                    </span>
                  </div>

                  {/* Left: Open Link, Edit, Toggle, Delete */}
                  <div className="flex flex-wrap items-center justify-end gap-2 md:shrink-0">
                    {hasValidUrl ? (
                      <a
                        href={item.url!}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`فتح ${item.label_ar} في تبويب جديد`}
                        aria-label={`فتح ${item.label_ar} في تبويب جديد`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E3D6F5] bg-white text-[#36105C] transition-colors hover:bg-[#EFE7FA]"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    ) : (
                      <span
                        aria-disabled="true"
                        className="flex h-9 w-9 cursor-not-allowed items-center justify-center rounded-xl border border-[#EFE8F8] bg-white/60 text-[#C2B6D4]"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditDialog(item)}
                      title={`تعديل ${item.label_ar}`}
                      aria-label={`تعديل ${item.label_ar}`}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#C6A7F2] bg-white px-3 text-xs font-extrabold text-[#7020D8] transition-colors hover:bg-[#F3EDFC]"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تعديل</span>
                    </button>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.active}
                      aria-label={
                        item.active
                          ? `إخفاء ${item.label_ar} من الموقع`
                          : `إظهار ${item.label_ar} على الموقع`
                      }
                      title={
                        item.active
                          ? "ظاهر للزوار — اضغط للإخفاء"
                          : "مخفي — اضغط للإظهار"
                      }
                      disabled={isToggling}
                      onClick={() => void handleToggleVisibility(item)}
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-[#7020D8] focus-visible:outline-none disabled:opacity-60",
                        item.active ? "bg-[#7020D8]" : "bg-[#D8CBEB]",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex h-4.5 w-4.5 items-center justify-center rounded-full bg-white shadow-xs transition-transform duration-200",
                          item.active ? "-translate-x-5.5" : "-translate-x-1",
                        )}
                      >
                        {isToggling && (
                          <Loader2 className="h-3 w-3 animate-spin text-[#7020D8]" />
                        )}
                      </span>
                    </button>

                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        title={`حذف ${item.label_ar}`}
                        aria-label={`حذف ${item.label_ar}`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#F7C6D6] bg-[#FDE8EF] text-[#DC2455] transition-colors hover:bg-[#FAD6E2]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Left Column: Purple Phone + Megaphone Artwork & "إضافة رابط جديد +" Button (3 cols) */}
        <div className="flex flex-col items-center justify-center gap-4 lg:col-span-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/social-phone-megaphone.png"
            alt=""
            aria-hidden="true"
            className="hidden h-40 w-auto object-contain select-none lg:block"
          />

          <button
            type="button"
            onClick={openCreateDialog}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#C6A7F2] bg-[#F3EDFC] px-4 py-2.5 text-sm font-extrabold text-[#7020D8] shadow-2xs transition-colors hover:bg-[#7020D8] hover:text-white"
          >
            <span>إضافة رابط جديد</span>
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* ================= Add / Edit Platform Dialog ================= */}
      {dialogMode &&
        draft &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex items-center justify-center bg-[#28143F]/50 p-4 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isSavingDialog) {
                setDialogMode(null);
                setDraft(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="social-dialog-title"
              dir="rtl"
              className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#E3D6F5] bg-white shadow-[0_24px_60px_-12px_rgba(40,20,63,0.4)]"
            >
              <div className="flex shrink-0 items-center justify-between border-b border-[#EFE8F8] bg-[#FAF6FF] px-5 py-4">
                <h3
                  id="social-dialog-title"
                  className="text-base font-black text-[#36105C]"
                >
                  {dialogMode === "edit"
                    ? "تعديل رابط المنصة"
                    : "إضافة منصة جديدة"}
                </h3>
                <button
                  type="button"
                  disabled={isSavingDialog}
                  onClick={() => {
                    setDialogMode(null);
                    setDraft(null);
                  }}
                  aria-label="إغلاق النافذة"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-[#36105C] ring-1 ring-[#E3D6F5] hover:bg-[#F3EDFC]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <form
                onSubmit={handleSubmitDialog}
                noValidate
                className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5"
              >
                <div className="flex flex-col gap-4">
                  {dialogError && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-xl border border-[#DC2455]/35 bg-[#FDE8EF] px-3.5 py-2.5 text-xs font-bold text-[#B41E46]"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{dialogError}</span>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="social-label-ar"
                      className="text-xs font-extrabold text-[#36105C]"
                    >
                      اسم المنصة بالعربية *
                    </label>
                    <input
                      id="social-label-ar"
                      type="text"
                      value={draft.labelAr}
                      onChange={(e) =>
                        setDraft((d) =>
                          d ? { ...d, labelAr: e.target.value } : d,
                        )
                      }
                      placeholder="مثال: يوتيوب"
                      className="h-11 rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3.5 text-sm font-bold text-[#28143F] focus:border-[#7020D8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="social-label-en"
                      className="text-xs font-extrabold text-[#36105C]"
                    >
                      اسم المنصة بالإنجليزية
                    </label>
                    <input
                      id="social-label-en"
                      type="text"
                      dir="ltr"
                      value={draft.labelEn}
                      onChange={(e) =>
                        setDraft((d) =>
                          d ? { ...d, labelEn: e.target.value } : d,
                        )
                      }
                      placeholder="YouTube"
                      className="h-11 rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3.5 text-left text-sm font-semibold text-[#28143F] focus:border-[#7020D8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {(dialogMode === "create" ||
                    !CORE_PLATFORMS.has(draft.platform ?? "")) && (
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="social-icon-key"
                        className="text-xs font-extrabold text-[#36105C]"
                      >
                        أيقونة المنصة
                      </label>
                      <select
                        id="social-icon-key"
                        value={draft.iconKey}
                        onChange={(e) =>
                          setDraft((d) =>
                            d
                              ? {
                                  ...d,
                                  iconKey: e.target
                                    .value as SocialLinkRow["icon_key"],
                                }
                              : d,
                          )
                        }
                        className="h-11 cursor-pointer rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3 text-sm font-bold text-[#28143F] focus:border-[#7020D8] focus:bg-white focus:outline-none"
                      >
                        <option value="whatsapp">WhatsApp</option>
                        <option value="facebook">Facebook</option>
                        <option value="instagram">Instagram</option>
                        <option value="tiktok">TikTok</option>
                        <option value="youtube">YouTube</option>
                        <option value="globe">موقع إلكتروني / أخرى</option>
                      </select>
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="social-url"
                      className="text-xs font-extrabold text-[#36105C]"
                    >
                      رابط الحساب (https://...)
                    </label>
                    <input
                      id="social-url"
                      type="url"
                      dir="ltr"
                      value={draft.url}
                      onChange={(e) =>
                        setDraft((d) => (d ? { ...d, url: e.target.value } : d))
                      }
                      placeholder="https://..."
                      className="h-11 rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3.5 text-left font-mono text-xs font-semibold text-[#28143F] focus:border-[#7020D8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-[#EFE8F8] bg-[#FAF7FF] px-3.5 py-2.5">
                    <span className="text-xs font-extrabold text-[#28143F]">
                      ظهور المنصة للزوار
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={draft.active}
                      aria-label="ظهور المنصة للزوار"
                      onClick={() =>
                        setDraft((d) => (d ? { ...d, active: !d.active } : d))
                      }
                      className={cn(
                        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors",
                        draft.active ? "bg-[#7020D8]" : "bg-[#D8CBEB]",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-block h-4.5 w-4.5 rounded-full bg-white shadow-xs transition-transform",
                          draft.active ? "-translate-x-5.5" : "-translate-x-1",
                        )}
                      />
                    </button>
                  </div>
                </div>

                <div className="mt-6 flex items-center gap-2.5 border-t border-[#EFE8F8] pt-4">
                  <button
                    type="submit"
                    disabled={isSavingDialog}
                    className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#7020D8] px-4 text-sm font-extrabold text-white hover:bg-[#5B18B5] disabled:opacity-60"
                  >
                    {isSavingDialog && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    <span>
                      {dialogMode === "edit" ? "حفظ التعديلات" : "إضافة المنصة"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingDialog}
                    onClick={() => {
                      setDialogMode(null);
                      setDraft(null);
                    }}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E3D6F5] bg-white px-4 text-sm font-bold text-[#36105C] hover:bg-[#FAF7FF]"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* ================= Delete Confirmation Dialog ================= */}
      {deleteTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex items-center justify-center bg-[#28143F]/50 p-4 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget && !isDeleting) {
                setDeleteTarget(null);
              }
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-social-title"
              dir="rtl"
              className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-[#E3D6F5] bg-white p-6 text-center shadow-[0_24px_60px_-12px_rgba(40,20,63,0.4)]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDE8EF] text-[#DC2455]">
                <Trash2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3
                id="delete-social-title"
                className="text-base font-black text-[#28143F]"
              >
                هل تريد حذف رابط هذه المنصة؟
              </h3>
              <p className="text-xs leading-relaxed font-medium text-[#746780]">
                سيتم إزالة رابط «{deleteTarget.label_ar}» من الموقع ولوحة التحكم
                نهائيًا.
              </p>
              <div className="mt-1 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E3D6F5] bg-white px-4 text-sm font-bold text-[#36105C] hover:bg-[#FAF7FF]"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#DC2455] px-4 text-sm font-extrabold text-white hover:bg-[#B81D46] disabled:opacity-65"
                >
                  {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>حذف المنصة</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
