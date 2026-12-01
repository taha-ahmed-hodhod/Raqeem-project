"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  MessageSquareHeart,
  Pencil,
  Save,
  Star,
  Trash2,
  User,
  X,
  XCircle,
} from "lucide-react";
import type { CustomerReviewRow } from "@/lib/supabase/types";
import { useToast } from "@/components/shared/toast-provider";
import { cn } from "@/lib/utils";
import {
  deleteCustomerReviewAction,
  moderateCustomerReviewAction,
} from "./actions";

interface ReviewDraft {
  reviewerName: string;
  reviewerAge: string;
  rating: number;
  comment: string;
}

interface ReviewActionResult {
  ok: boolean;
  error?: string;
  requiresLogin?: boolean;
}

interface AdminReviewsManagerProps {
  initialReviews: CustomerReviewRow[];
  moderateHandler?: (fd: FormData) => Promise<ReviewActionResult>;
  deleteHandler?: (fd: FormData) => Promise<ReviewActionResult>;
}

const STATUS_META: Record<
  CustomerReviewRow["status"],
  {
    label: string;
    badgeClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  approved: {
    label: "منشور للزوار",
    badgeClass: "bg-[#DDF3E5] text-[#168347] border-[#BBE5CA]",
    Icon: CheckCircle2,
  },
  pending: {
    label: "بانتظار المراجعة",
    badgeClass: "bg-[#FFF6D6] text-[#B76B00] border-[#FFE394]",
    Icon: Clock,
  },
  hidden: {
    label: "مخفي",
    badgeClass: "bg-[#F3EDFC] text-[#625B75] border-[#DFD2F2]",
    Icon: EyeOff,
  },
  rejected: {
    label: "مرفوض",
    badgeClass: "bg-[#FDE8EF] text-[#DC2455] border-[#F9C6D7]",
    Icon: XCircle,
  },
};

function isDraftDirty(review: CustomerReviewRow, draft: ReviewDraft): boolean {
  return (
    draft.reviewerName.trim() !== review.reviewer_name.trim() ||
    draft.reviewerAge.trim() !== review.reviewer_age.trim() ||
    draft.rating !== review.rating ||
    draft.comment.trim() !== review.comment.trim()
  );
}

export function AdminReviewsManager({
  initialReviews,
  moderateHandler,
  deleteHandler,
}: AdminReviewsManagerProps) {
  const router = useRouter();
  const { showToast } = useToast();

  const [reviews, setReviews] = useState<CustomerReviewRow[]>(initialReviews);
  const [prevInitial, setPrevInitial] = useState(initialReviews);
  if (initialReviews !== prevInitial) {
    setPrevInitial(initialReviews);
    setReviews(initialReviews);
  }

  // Single-card Edit Mode state
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [draftReview, setDraftReview] = useState<ReviewDraft | null>(null);
  const [draftErrors, setDraftErrors] = useState<{
    reviewerName?: string;
    reviewerAge?: string;
    rating?: string;
    comment?: string;
    form?: string;
  }>({});
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  // Unsaved-changes confirmation when switching edit to another card
  const [pendingSwitchTarget, setPendingSwitchTarget] =
    useState<CustomerReviewRow | null>(null);

  // Permanent delete confirmation dialog
  const [deleteTarget, setDeleteTarget] = useState<CustomerReviewRow | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const pendingCount = useMemo(
    () => reviews.filter((r) => r.status === "pending").length,
    [reviews],
  );

  // Escape key closes active confirmation dialogs
  useEffect(() => {
    if (!deleteTarget && !pendingSwitchTarget) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (deleteTarget && !isDeleting) setDeleteTarget(null);
        if (pendingSwitchTarget) setPendingSwitchTarget(null);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [deleteTarget, isDeleting, pendingSwitchTarget]);

  function openEditForReview(target: CustomerReviewRow) {
    setEditingReviewId(target.id);
    setDraftReview({
      reviewerName: target.reviewer_name,
      reviewerAge: target.reviewer_age,
      rating: target.rating,
      comment: target.comment,
    });
    setDraftErrors({});
  }

  function handleRequestEdit(target: CustomerReviewRow) {
    if (editingReviewId === target.id) return;

    if (editingReviewId && draftReview) {
      const currentEditing = reviews.find((r) => r.id === editingReviewId);
      if (currentEditing && isDraftDirty(currentEditing, draftReview)) {
        setPendingSwitchTarget(target);
        return;
      }
    }

    openEditForReview(target);
  }

  function handleCancelEdit() {
    setEditingReviewId(null);
    setDraftReview(null);
    setDraftErrors({});
  }

  async function handleSaveEdit(review: CustomerReviewRow) {
    if (!draftReview || busyIds[review.id]) return;

    const nextErrors: typeof draftErrors = {};
    if (draftReview.reviewerName.trim().length < 2) {
      nextErrors.reviewerName = "يرجى إدخال اسم العميل (حرفان على الأقل).";
    }
    if (!draftReview.reviewerAge.trim()) {
      nextErrors.reviewerAge = "يرجى إدخال عمر الطفل.";
    }
    if (
      !Number.isInteger(draftReview.rating) ||
      draftReview.rating < 1 ||
      draftReview.rating > 5
    ) {
      nextErrors.rating = "اختر تقييمًا بين ١ و٥ نجوم.";
    }
    if (draftReview.comment.trim().length < 5) {
      nextErrors.comment = "يرجى كتابة نص التعليق (٥ أحرف على الأقل).";
    }

    if (Object.keys(nextErrors).length > 0) {
      setDraftErrors(nextErrors);
      return;
    }

    setDraftErrors({});
    setBusyIds((prev) => ({ ...prev, [review.id]: true }));

    try {
      const fd = new FormData();
      fd.set("id", review.id);
      // Preserve existing status — editing text never auto-publishes/hides
      fd.set("status", review.status);
      fd.set("reviewerName", draftReview.reviewerName.trim());
      fd.set("reviewerAge", draftReview.reviewerAge.trim());
      fd.set("rating", String(draftReview.rating));
      fd.set("comment", draftReview.comment.trim());

      const handler = moderateHandler ?? moderateCustomerReviewAction;
      const res = await handler(fd);

      if (!res.ok) {
        setDraftErrors({
          form: res.error ?? "تعذّر حفظ التعديلات. يرجى المحاولة مرة أخرى.",
        });
        if (res.requiresLogin) router.push("/admin/login");
        return;
      }

      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id
            ? {
                ...item,
                reviewer_name: draftReview.reviewerName.trim(),
                reviewer_age: draftReview.reviewerAge.trim(),
                rating: draftReview.rating,
                comment: draftReview.comment.trim(),
              }
            : item,
        ),
      );
      setEditingReviewId(null);
      setDraftReview(null);
      setDraftErrors({});
      showToast({
        variant: "success",
        title: "تم حفظ تعديلات الرأي بنجاح",
      });
      router.refresh();
    } catch {
      setDraftErrors({
        form: "حدث خطأ في الاتصال. تم الاحتفاظ بتعديلاتك، حاول مرة أخرى.",
      });
    } finally {
      setBusyIds((prev) => {
        const copy = { ...prev };
        delete copy[review.id];
        return copy;
      });
    }
  }

  async function handleStatusTransition(
    review: CustomerReviewRow,
    nextStatus: "approved" | "hidden" | "rejected",
  ) {
    if (busyIds[review.id]) return;
    setBusyIds((prev) => ({ ...prev, [review.id]: true }));

    try {
      const fd = new FormData();
      fd.set("id", review.id);
      fd.set("status", nextStatus);
      fd.set("reviewerName", review.reviewer_name);
      fd.set("reviewerAge", review.reviewer_age);
      fd.set("rating", String(review.rating));
      fd.set("comment", review.comment);

      const handler = moderateHandler ?? moderateCustomerReviewAction;
      const res = await handler(fd);

      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذّر تحديث حالة الرأي.",
        });
        if (res.requiresLogin) router.push("/admin/login");
        return;
      }

      setReviews((prev) =>
        prev.map((item) =>
          item.id === review.id
            ? {
                ...item,
                status: nextStatus,
                approved_at:
                  nextStatus === "approved" ? new Date().toISOString() : null,
              }
            : item,
        ),
      );

      const toastTitle =
        nextStatus === "approved"
          ? review.status === "hidden"
            ? "تمت إعادة نشر الرأي للزوار بنجاح"
            : "تم قبول ونشر الرأي للزوار بنجاح"
          : nextStatus === "hidden"
            ? "تم إخفاء الرأي من الموقع الرئيسي"
            : "تم رفض الرأي";

      showToast({ variant: "success", title: toastTitle });
      router.refresh();
    } catch {
      showToast({
        variant: "error",
        title: "حدث خطأ أثناء الاتصال. حاول مرة أخرى.",
      });
    } finally {
      setBusyIds((prev) => {
        const copy = { ...prev };
        delete copy[review.id];
        return copy;
      });
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);

    try {
      const fd = new FormData();
      fd.set("id", deleteTarget.id);

      const handler = deleteHandler ?? deleteCustomerReviewAction;
      const res = await handler(fd);

      if (!res.ok) {
        showToast({
          variant: "error",
          title: res.error ?? "تعذّر حذف الرأي.",
        });
        if (res.requiresLogin) router.push("/admin/login");
        setIsDeleting(false);
        return;
      }

      const deletedId = deleteTarget.id;
      setReviews((prev) => prev.filter((item) => item.id !== deletedId));
      if (editingReviewId === deletedId) {
        setEditingReviewId(null);
        setDraftReview(null);
      }
      setDeleteTarget(null);
      setIsDeleting(false);
      showToast({
        variant: "success",
        title: "تم حذف الرأي بنجاح",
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
    <div className="relative flex flex-col gap-6 pb-8">
      {/* Subtle Decorative Cloud Accent (Desktop only, pointer-events-none, behind content) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 180 60"
        className="pointer-events-none absolute -top-2 left-0 hidden h-12 w-auto opacity-55 lg:block"
      >
        <path
          d="M 18,48 C 8,48 4,38 12,32 C 10,20 26,12 38,20 C 48,8 70,10 76,24 C 88,22 96,34 88,44 C 84,48 76,48 68,48 Z"
          fill="#FFFFFF"
        />
      </svg>

      {/* ================= Page Header ================= */}
      <header className="relative z-10 flex flex-col items-start gap-1.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#7020D8] text-white shadow-[0_8px_20px_-6px_rgba(112,32,216,0.45)]">
            <MessageSquareHeart className="h-5 w-5" aria-hidden="true" />
          </span>

          <h1 className="text-[24px] leading-tight font-black text-[#36105C] sm:text-[30px]">
            آراء العملاء والمراجعة ({pendingCount} بانتظار المراجعة)
          </h1>

          {/* Small decorative yellow sparkles */}
          <svg
            aria-hidden="true"
            viewBox="0 0 22 24"
            className="hidden h-5 w-5 shrink-0 sm:block"
          >
            <line
              x1="4"
              y1="6"
              x2="16"
              y2="10"
              stroke="#FFC52F"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="2"
              y1="14"
              x2="15"
              y2="15"
              stroke="#FFC52F"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="5"
              y1="21"
              x2="16"
              y2="19"
              stroke="#F65C96"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Short Yellow Crayon Underline */}
        <svg
          aria-hidden="true"
          viewBox="0 0 180 12"
          className="ms-12 h-2.5 w-36 sm:w-44"
        >
          <path
            d="M 4,8 C 52,3.5 126,3 176,7.5"
            fill="none"
            stroke="#FFC52F"
            strokeWidth="5.5"
            strokeLinecap="round"
          />
        </svg>

        <p className="text-xs font-medium text-[#746780] sm:text-sm">
          راجع آراء العملاء الجديدة قبل نشرها، وعدّلها عند الحاجة، وتحكّم في
          ظهورها على الموقع.
        </p>
      </header>

      {/* ================= Empty State OR Responsive Reviews Grid ================= */}
      {reviews.length === 0 ? (
        <section className="relative z-10 flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-[#DFD2F2] bg-white px-6 py-16 text-center shadow-2xs">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F3EDFC] text-[#7020D8]">
            <BookOpen className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-black text-[#28143F]">
            لا توجد آراء عملاء حتى الآن
          </h2>
          <p className="max-w-sm text-sm font-medium text-[#746780]">
            ستظهر هنا آراء العملاء بمجرد إرسالها من الموقع.
          </p>
        </section>
      ) : (
        <section
          aria-label="قائمة آراء العملاء"
          className="relative z-10 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3"
        >
          {reviews.map((review) => {
            const isEditing = editingReviewId === review.id && Boolean(draftReview);
            const isBusy = Boolean(busyIds[review.id]);
            const statusMeta = STATUS_META[review.status];
            const StatusIcon = statusMeta.Icon;

            return (
              <article
                key={review.id}
                className={cn(
                  "flex flex-col gap-4 rounded-[20px] border bg-white p-5 transition-all duration-200 motion-reduce:transition-none",
                  isEditing
                    ? "border-[#7020D8] shadow-[0_12px_32px_-10px_rgba(112,32,216,0.22)] ring-2 ring-[#7020D8]/15"
                    : "border-[#E3D6F5] shadow-[0_6px_22px_-12px_rgba(54,16,92,0.12)] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_-12px_rgba(54,16,92,0.18)]",
                )}
              >
                {/* ================= Card Header: Status Badge + Rating (or Edit Badge) ================= */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold",
                        statusMeta.badgeClass,
                      )}
                    >
                      <StatusIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>{statusMeta.label}</span>
                    </span>

                    {isEditing && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#7020D8] px-2.5 py-1 text-[11px] font-extrabold text-white">
                        <Pencil className="h-3 w-3" aria-hidden="true" />
                        <span>وضع التعديل</span>
                      </span>
                    )}
                  </div>

                  {!isEditing && (
                    <span
                      aria-label={`التقييم ${review.rating} من 5`}
                      className="inline-flex items-center gap-1 text-sm font-black text-[#28143F]"
                    >
                      <span dir="ltr">{review.rating}/5</span>
                      <Star
                        className="h-4 w-4 fill-[#FFC52F] text-[#FFC52F]"
                        aria-hidden="true"
                      />
                    </span>
                  )}
                </div>

                {/* ================= READ-ONLY MODE ================= */}
                {!isEditing ? (
                  <>
                    {/* Customer Info Row (Plain Read-Only Pills — NO Inputs, NO Avatars) */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="flex min-w-0 items-center gap-2 rounded-xl bg-[#F3EDFC] px-3 py-2 text-xs font-extrabold text-[#28143F]">
                        <User
                          className="h-3.5 w-3.5 shrink-0 text-[#7020D8]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{review.reviewer_name}</span>
                      </div>

                      <div className="flex min-w-0 items-center gap-2 rounded-xl bg-[#F3EDFC] px-3 py-2 text-xs font-bold text-[#28143F]">
                        <Calendar
                          className="h-3.5 w-3.5 shrink-0 text-[#7020D8]"
                          aria-hidden="true"
                        />
                        <span className="truncate">{review.reviewer_age}</span>
                      </div>
                    </div>

                    {/* Quote Container (Read-Only Blockquote — NO Textarea) */}
                    <blockquote className="relative flex-1 rounded-2xl border border-[#EAE0F6] bg-[#F8F4FE] px-4 py-4">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1.5 right-3 select-none font-serif text-2xl leading-none font-black text-[#7020D8]/45"
                      >
                        ❞
                      </span>
                      <p className="px-2 py-1 text-right text-[13.5px] leading-[1.75] font-semibold break-words whitespace-pre-line text-[#28143F]">
                        {review.comment}
                      </p>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-1 left-3 select-none font-serif text-2xl leading-none font-black text-[#7020D8]/45"
                      >
                        ❝
                      </span>
                    </blockquote>

                    {/* Card Actions Footer */}
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Primary Visibility / Approval Action */}
                        {review.status === "approved" ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusTransition(review, "hidden")
                            }
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E3D6F5] bg-[#F3EDFC] px-3 py-1.5 text-xs font-extrabold text-[#36105C] transition-colors hover:bg-[#E7DAFA] disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>إخفاء</span>
                          </button>
                        ) : review.status === "hidden" ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusTransition(review, "approved")
                            }
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#BBE5CA] bg-[#DDF3E5] px-3 py-1.5 text-xs font-extrabold text-[#168347] transition-colors hover:bg-[#CBEAD6] disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>إعادة النشر</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusTransition(review, "approved")
                            }
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#168347] px-3 py-1.5 text-xs font-extrabold text-white transition-colors hover:bg-[#126D3B] disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                            <span>قبول ونشر</span>
                          </button>
                        )}

                        {/* Edit Button Directly Beside Hide / Publish */}
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleRequestEdit(review)}
                          className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#C6A7F2] bg-[#F3EDFC] px-3 py-1.5 text-xs font-extrabold text-[#7020D8] transition-colors hover:bg-[#E7DAFA] disabled:opacity-60"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>تعديل</span>
                        </button>

                        {review.status === "pending" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleStatusTransition(review, "rejected")
                            }
                            className="inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-xl border border-[#F5C2D3] bg-white px-2.5 py-1.5 text-xs font-bold text-[#DC2455] transition-colors hover:bg-[#FDE8EF] disabled:opacity-60"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>رفض</span>
                          </button>
                        )}
                      </div>

                      {/* Visually Separated Permanent Delete Button */}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(review)}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#F7C6D6] bg-[#FDE8EF] px-3 py-1.5 text-xs font-extrabold text-[#DC2455] transition-colors hover:bg-[#FAD6E2] disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>حذف نهائي</span>
                      </button>
                    </div>
                  </>
                ) : (
                  /* ================= EDIT MODE (Local Draft State) ================= */
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSaveEdit(review);
                    }}
                    noValidate
                    className="flex flex-1 flex-col gap-3"
                  >
                    {draftErrors.form && (
                      <div
                        role="alert"
                        className="flex items-start gap-1.5 rounded-xl border border-[#DC2455]/35 bg-[#FDE8EF] px-3 py-2 text-xs font-bold text-[#B41E46]"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{draftErrors.form}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`review-name-${review.id}`}
                          className="text-[11px] font-extrabold text-[#36105C]"
                        >
                          اسم العميل
                        </label>
                        <input
                          id={`review-name-${review.id}`}
                          type="text"
                          value={draftReview?.reviewerName ?? ""}
                          onChange={(e) =>
                            setDraftReview((d) =>
                              d ? { ...d, reviewerName: e.target.value } : d,
                            )
                          }
                          className="h-10 rounded-xl border border-[#C6A7F2] bg-white px-3 text-xs font-bold text-[#28143F] focus:border-[#7020D8] focus:ring-2 focus:ring-[#7020D8]/20 focus:outline-none"
                        />
                        {draftErrors.reviewerName && (
                          <span className="text-[11px] font-bold text-[#DC2455]">
                            {draftErrors.reviewerName}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`review-age-${review.id}`}
                          className="text-[11px] font-extrabold text-[#36105C]"
                        >
                          عمر الطفل
                        </label>
                        <input
                          id={`review-age-${review.id}`}
                          type="text"
                          value={draftReview?.reviewerAge ?? ""}
                          onChange={(e) =>
                            setDraftReview((d) =>
                              d ? { ...d, reviewerAge: e.target.value } : d,
                            )
                          }
                          className="h-10 rounded-xl border border-[#C6A7F2] bg-white px-3 text-xs font-bold text-[#28143F] focus:border-[#7020D8] focus:ring-2 focus:ring-[#7020D8]/20 focus:outline-none"
                        />
                        {draftErrors.reviewerAge && (
                          <span className="text-[11px] font-bold text-[#DC2455]">
                            {draftErrors.reviewerAge}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Interactive 1–5 Star Rating */}
                    <div className="flex flex-col gap-1">
                      <span className="text-[11px] font-extrabold text-[#36105C]">
                        التقييم ({draftReview?.rating ?? 5}/5)
                      </span>
                      <div
                        role="radiogroup"
                        aria-label="تقييم العميل"
                        className="flex items-center gap-1.5"
                      >
                        {[1, 2, 3, 4, 5].map((starVal) => {
                          const active = (draftReview?.rating ?? 0) >= starVal;
                          return (
                            <button
                              key={starVal}
                              type="button"
                              role="radio"
                              aria-checked={draftReview?.rating === starVal}
                              aria-label={`${starVal} من 5 نجوم`}
                              onClick={() =>
                                setDraftReview((d) =>
                                  d ? { ...d, rating: starVal } : d,
                                )
                              }
                              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-[#E3D6F5] bg-[#FAF7FF] transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-[#7020D8] focus-visible:outline-none"
                            >
                              <Star
                                className={cn(
                                  "h-4.5 w-4.5",
                                  active
                                    ? "fill-[#FFC52F] text-[#FFC52F]"
                                    : "text-[#D3C4E8]",
                                )}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Comment Textarea */}
                    <div className="flex flex-1 flex-col gap-1">
                      <label
                        htmlFor={`review-comment-${review.id}`}
                        className="text-[11px] font-extrabold text-[#36105C]"
                      >
                        نص التعليق
                      </label>
                      <textarea
                        id={`review-comment-${review.id}`}
                        rows={4}
                        maxLength={160}
                        value={draftReview?.comment ?? ""}
                        onChange={(e) =>
                          setDraftReview((d) =>
                            d ? { ...d, comment: e.target.value } : d,
                          )
                        }
                        className="w-full rounded-xl border border-[#C6A7F2] bg-white p-3 text-xs leading-relaxed font-semibold text-[#28143F] focus:border-[#7020D8] focus:ring-2 focus:ring-[#7020D8]/20 focus:outline-none"
                      />
                      {draftErrors.comment && (
                        <span className="text-[11px] font-bold text-[#DC2455]">
                          {draftErrors.comment}
                        </span>
                      )}
                    </div>

                    {/* Edit Mode Actions: Save & Cancel ONLY */}
                    <div className="mt-auto flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="inline-flex min-h-[40px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#7020D8] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-[#5B18B5] disabled:cursor-not-allowed disabled:opacity-65"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Save className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>حفظ التعديلات</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={handleCancelEdit}
                        className="inline-flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#E3D6F5] bg-[#FAF7FF] px-3.5 py-2 text-xs font-bold text-[#36105C] hover:bg-[#EFE7FA] disabled:opacity-50"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span>إلغاء</span>
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </section>
      )}

      {/* ================= Unsaved Changes Confirmation Dialog ================= */}
      {pendingSwitchTarget &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[150] flex items-center justify-center bg-[#28143F]/50 p-4 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) setPendingSwitchTarget(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="unsaved-review-title"
              dir="rtl"
              className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-[#E3D6F5] bg-white p-6 text-center shadow-[0_24px_60px_-12px_rgba(40,20,63,0.38)]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF6D6] text-[#B76B00]">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2
                id="unsaved-review-title"
                className="text-base font-black text-[#28143F]"
              >
                لديك تعديلات غير محفوظة. هل تريد تجاهلها؟
              </h2>
              <div className="mt-1 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPendingSwitchTarget(null)}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border border-[#E3D6F5] bg-white px-3 text-xs font-extrabold text-[#36105C] hover:bg-[#FAF7FF]"
                >
                  متابعة التعديل
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextTarget = pendingSwitchTarget;
                    setPendingSwitchTarget(null);
                    openEditForReview(nextTarget);
                  }}
                  className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl bg-[#7020D8] px-3 text-xs font-extrabold text-white hover:bg-[#5B18B5]"
                >
                  تجاهل التعديلات
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* ================= Permanent Delete Confirmation Dialog ================= */}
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
              aria-labelledby="delete-review-title"
              dir="rtl"
              className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-[#E3D6F5] bg-white p-6 text-center shadow-[0_24px_60px_-12px_rgba(40,20,63,0.38)]"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FDE8EF] text-[#DC2455]">
                <Trash2 className="h-6 w-6" aria-hidden="true" />
              </div>

              <h2
                id="delete-review-title"
                className="text-base font-black text-[#28143F]"
              >
                حذف رأي العميل نهائيًا؟
              </h2>

              <p className="text-xs leading-relaxed font-medium text-[#746780]">
                سيتم حذف هذا الرأي نهائيًا من لوحة التحكم والموقع، ولن تتمكن من
                استعادته.
              </p>

              <div className="mt-1 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border border-[#E3D6F5] bg-white px-4 text-sm font-bold text-[#36105C] hover:bg-[#FAF7FF] disabled:opacity-50"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#DC2455] px-4 text-sm font-extrabold text-white hover:bg-[#B81D46] disabled:opacity-65"
                >
                  {isDeleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  <span>حذف نهائي</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
