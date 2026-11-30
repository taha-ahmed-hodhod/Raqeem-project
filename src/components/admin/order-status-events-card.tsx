"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Clock, Loader2 } from "lucide-react";
import type { OrderLifecycleStage, OrderStatusEventRow } from "@/lib/supabase/types";
import { toArabicDigits } from "@/features/admin/whatsapp-draft";
import { cn } from "@/lib/utils";
import { getStageMeta } from "./order-status-dropdown";

interface OrderStatusEventsCardProps {
  orderId: string;
  initialEvents: OrderStatusEventRow[];
  initialTotalCount: number;
  pageSize?: number;
  refreshNonce?: number;
  fetchEventsPage?: (
    page: number,
    pageSize: number,
  ) => Promise<{
    events: OrderStatusEventRow[];
    page: number;
    pageSize: number;
    totalCount: number;
    totalPages: number;
  }>;
}

function stageLabel(stage: string | null): string {
  if (!stage) return "";
  return getStageMeta(stage as OrderLifecycleStage).label;
}

export function OrderStatusEventsCard({
  orderId,
  initialEvents,
  initialTotalCount,
  pageSize = 5,
  refreshNonce = 0,
  fetchEventsPage,
}: OrderStatusEventsCardProps) {
  const [events, setEvents] = useState<OrderStatusEventRow[]>(initialEvents);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const loadPage = useCallback(
    async (targetPage: number) => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const data = fetchEventsPage
          ? await fetchEventsPage(targetPage, pageSize)
          : await fetch(
              `/api/admin/orders/${orderId}/events?page=${targetPage}&limit=${pageSize}`,
              {
                method: "GET",
                credentials: "same-origin",
                cache: "no-store",
              },
            ).then(async (res) => {
              if (!res.ok) throw new Error("Failed to load status events");
              return (await res.json()) as {
                events: OrderStatusEventRow[];
                page: number;
                pageSize: number;
                totalCount: number;
                totalPages: number;
              };
            });

        setEvents(data.events);
        setPage(data.page);
        setTotalCount(data.totalCount);
      } catch {
        setErrorMsg("تعذّر تحميل صفحة السجل الآن.");
      } finally {
        setIsLoading(false);
      }
    },
    [fetchEventsPage, orderId, pageSize],
  );

  // Jump back to Page 1 automatically when a real status transition is saved
  useEffect(() => {
    if (refreshNonce <= 0) return;
    let cancelled = false;

    const fetcher = fetchEventsPage
      ? fetchEventsPage(1, pageSize)
      : fetch(`/api/admin/orders/${orderId}/events?page=1&limit=${pageSize}`, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        }).then(async (res) => {
          if (!res.ok) throw new Error("Failed to load status events");
          return (await res.json()) as {
            events: OrderStatusEventRow[];
            page: number;
            pageSize: number;
            totalCount: number;
            totalPages: number;
          };
        });

    fetcher
      .then((data) => {
        if (cancelled) return;
        setEvents(data.events);
        setPage(data.page);
        setTotalCount(data.totalCount);
        setErrorMsg(null);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMsg("تعذّر تحميل صفحة السجل الآن.");
      });

    return () => {
      cancelled = true;
    };
  }, [refreshNonce, fetchEventsPage, orderId, pageSize]);

  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalCount, (page - 1) * pageSize + events.length);

  const visiblePages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <section
      aria-label="سجل تغييرات حالة الطلب"
      className="flex flex-col gap-3.5 rounded-2xl border border-[#EAE0F6] bg-white p-5 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)]"
    >
      <div className="flex items-center justify-between border-b border-[#F1EAF9] pb-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-[#6324C5]" aria-hidden="true" />
          <h2 className="text-base font-black text-[#241747]">
            سجل تغييرات حالة الطلب ({toArabicDigits(totalCount)})
          </h2>
        </div>
        {isLoading && (
          <Loader2
            className="h-4 w-4 animate-spin text-[#6324C5]"
            aria-hidden="true"
          />
        )}
      </div>

      {errorMsg && (
        <p role="alert" className="text-xs font-bold text-[#D92D4B]">
          {errorMsg}
        </p>
      )}

      {events.length === 0 ? (
        <p className="py-4 text-center text-xs font-medium text-[#625B75]">
          لا توجد تغييرات مسجلة بعد.
        </p>
      ) : (
        <ol className="flex flex-col gap-2">
          {events.map((ev) => {
            const isCreation = !ev.old_status;
            const transitionText = isCreation
              ? "تم إنشاء الطلب"
              : `${stageLabel(ev.old_status)} ← ${stageLabel(ev.new_status)}`;

            return (
              <li
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F1EAF9] bg-[#FAF7FF] px-3.5 py-2.5 text-xs"
              >
                <span className="font-extrabold text-[#241747]">
                  {transitionText}
                </span>
                <span className="text-[11px] font-medium text-[#625B75]">
                  {new Date(ev.created_at).toLocaleString("ar-EG", {
                    timeZone: "Africa/Cairo",
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {totalCount > 0 && (
        <div className="flex flex-col items-center justify-between gap-2.5 border-t border-[#F1EAF9] pt-3 sm:flex-row">
          <p className="text-xs font-bold text-[#625B75]">
            عرض {toArabicDigits(startItem)}–{toArabicDigits(endItem)} من{" "}
            {toArabicDigits(totalCount)} تغييرًا
          </p>

          {totalPages > 1 && (
            <nav
              aria-label="ترقيم سجل الحالة"
              className="flex flex-wrap items-center gap-1"
            >
              <button
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => void loadPage(page - 1)}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-0.5 rounded-lg border border-[#E6DAF5] bg-white px-2.5 text-xs font-extrabold text-[#43158C] hover:bg-[#F3EAFF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>السابق</span>
              </button>

              {visiblePages.map((p) => (
                <button
                  key={p}
                  type="button"
                  disabled={isLoading}
                  onClick={() => void loadPage(p)}
                  aria-current={p === page ? "page" : undefined}
                  className={cn(
                    "flex h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-extrabold",
                    p === page
                      ? "bg-[#6324C5] text-white"
                      : "border border-[#E6DAF5] bg-white text-[#43158C] hover:bg-[#F3EAFF]",
                  )}
                >
                  {toArabicDigits(p)}
                </button>
              ))}

              <button
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => void loadPage(page + 1)}
                className="inline-flex min-h-[34px] cursor-pointer items-center gap-0.5 rounded-lg border border-[#E6DAF5] bg-white px-2.5 text-xs font-extrabold text-[#43158C] hover:bg-[#F3EAFF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>التالي</span>
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </nav>
          )}
        </div>
      )}
    </section>
  );
}
