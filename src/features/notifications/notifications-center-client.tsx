"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Smartphone,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/shared/toast-provider";
import {
  sendTestNotificationAction,
  toggleEmailNotificationsAction,
} from "@/features/notifications/actions";
import type { EnrichedAdminNotification } from "@/app/api/admin/notifications/route";

export interface NotificationsCenterClientProps {
  initialItems: EnrichedAdminNotification[];
  initialTotalCount: number;
  initialUnreadCount: number;
  initialPage: number;
  initialPageSize: number;
  initialFilter: "all" | "unread" | "read";
  initialQuery: string;
  vapidPublicKey: string | null;
  vapidConfigured: boolean;
  emailConfigured: boolean;
  initialEmailEnabled: boolean;
  adminEmail: string | null;
  initialDevicesCount: number;
  hasRecentDeliveryIssue: boolean;
}

type DevicePushStatus =
  | "checking"
  | "unsupported"
  | "ios_needs_install"
  | "denied"
  | "disabled"
  | "enabled";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function isIosNonStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent || "";
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return isIos && !isStandalone;
}

function formatCairoRelativeDate(iso: string): string {
  try {
    const date = new Date(iso);
    const now = new Date();
    const cairoDayFmt = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Cairo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const timeFmt = new Intl.DateTimeFormat("ar-EG", {
      timeZone: "Africa/Cairo",
      hour: "numeric",
      minute: "2-digit",
    });

    const dateDay = cairoDayFmt.format(date);
    const todayDay = cairoDayFmt.format(now);
    const yesterdayDay = cairoDayFmt.format(
      new Date(now.getTime() - 24 * 60 * 60_000),
    );
    const timeStr = timeFmt.format(date);

    if (dateDay === todayDay) return `اليوم، ${timeStr}`;
    if (dateDay === yesterdayDay) return `أمس، ${timeStr}`;

    const fullDateFmt = new Intl.DateTimeFormat("ar-EG", {
      timeZone: "Africa/Cairo",
      day: "numeric",
      month: "short",
    });
    return `${fullDateFmt.format(date)}، ${timeStr}`;
  } catch {
    return iso;
  }
}

export function NotificationsCenterClient({
  initialItems,
  initialTotalCount,
  initialUnreadCount,
  initialPage,
  initialPageSize,
  initialFilter,
  initialQuery,
  vapidPublicKey,
  vapidConfigured,
  emailConfigured,
  initialEmailEnabled,
  adminEmail,
  initialDevicesCount,
  hasRecentDeliveryIssue,
}: NotificationsCenterClientProps) {
  const router = useRouter();
  const { showToast } = useToast();

  // Settings cards state
  const [pushStatus, setPushStatus] = useState<DevicePushStatus>("checking");
  const [pushBusy, setPushBusy] = useState(false);
  const [devicesCount, setDevicesCount] = useState(initialDevicesCount);
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);

  const [emailEnabled, setEmailEnabled] = useState(initialEmailEnabled);
  const [emailBusy, setEmailBusy] = useState(false);

  // Test notification dialog state
  const [testModalOpen, setTestModalOpen] = useState(false);
  const [testChannel, setTestChannel] = useState<"push" | "email" | "both">(
    "both",
  );
  const [testing, setTesting] = useState(false);
  const [testResults, setTestResults] = useState<{
    pushResult?: { ok: boolean; message: string };
    emailResult?: { ok: boolean; message: string };
  } | null>(null);

  // Paginated notifications list state
  const [items, setItems] = useState<EnrichedAdminNotification[]>(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [filter, setFilter] = useState<"all" | "unread" | "read">(
    initialFilter,
  );
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [hasNewPendingBanner, setHasNewPendingBanner] = useState(false);

  const isFirstMountRef = useRef(true);
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  const broadcastUnreadCount = useCallback((nextUnread: number) => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("raqeem:notifications-updated", {
          detail: { unreadCount: nextUnread },
        }),
      );
    }
  }, []);

  // 1. REAL 3-layer device push verification & silent resync on mount / reconnect
  const verifyDevicePushState = useCallback(async () => {
    if (typeof window === "undefined") return;

    if (isIosNonStandalone()) {
      setPushStatus("ios_needs_install");
      return;
    }

    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setPushStatus("unsupported");
      return;
    }

    if (Notification.permission === "denied") {
      setPushStatus("denied");
      return;
    }

    if (!vapidConfigured || !vapidPublicKey) {
      setPushStatus("disabled");
      return;
    }

    try {
      // Ensure SW is registered cleanly without unregistering an active worker
      let reg = await navigator.serviceWorker.getRegistration("/");
      if (!reg) {
        reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      }
      await navigator.serviceWorker.ready;

      let sub = await reg.pushManager.getSubscription();

      // If browser permission is ALREADY granted and a subscription exists,
      // verify it is saved in DB — if missing, silently resync without prompting!
      if (Notification.permission === "granted") {
        if (!sub) {
          try {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
            });
          } catch {
            setPushStatus("disabled");
            return;
          }
        }

        const json = sub.toJSON();
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          const checkRes = await fetch(
            `/api/admin/notifications/subscription?endpoint=${encodeURIComponent(json.endpoint)}`,
            { cache: "no-store" },
          );
          if (checkRes.ok) {
            const checkData = (await checkRes.json()) as {
              registered?: boolean;
              totalDevices?: number;
            };
            if (typeof checkData.totalDevices === "number") {
              setDevicesCount(checkData.totalDevices);
            }
            if (checkData.registered) {
              setCurrentEndpoint(json.endpoint);
              setPushStatus("enabled");
              return;
            }
          }

          // Silently resync subscription to backend
          const syncRes = await fetch("/api/admin/notifications/subscription", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: json.endpoint,
              expirationTime: json.expirationTime ?? null,
              keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
              userAgent: navigator.userAgent.slice(0, 380),
            }),
          });
          if (syncRes.ok) {
            const syncData = (await syncRes.json()) as { totalDevices?: number };
            if (typeof syncData.totalDevices === "number") {
              setDevicesCount(syncData.totalDevices);
            }
            setCurrentEndpoint(json.endpoint);
            setPushStatus("enabled");
            return;
          }
        }
      }

      setPushStatus("disabled");
    } catch {
      setPushStatus("disabled");
    }
  }, [vapidConfigured, vapidPublicKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void verifyDevicePushState();
    }, 0);
    const handleOnline = () => {
      void verifyDevicePushState();
    };
    window.addEventListener("online", handleOnline);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("online", handleOnline);
    };
  }, [verifyDevicePushState]);

  // 2. Toggle Push on current device
  async function handleToggleDevicePush() {
    if (pushBusy || pushStatus === "checking" || pushStatus === "unsupported") {
      return;
    }

    if (pushStatus === "ios_needs_install") {
      showToast({
        title: "أضف رقيم إلى الشاشة الرئيسية أولًا لتفعيل الإشعارات على جهازك.",
        variant: "info",
      });
      return;
    }

    if (pushStatus === "denied") {
      showToast({
        title: "الإذن محظور من إعدادات المتصفح. اسمح بالإشعارات من إعدادات الموقع ثم حاول مجددًا.",
        variant: "error",
      });
      return;
    }

    setPushBusy(true);
    try {
      if (pushStatus === "enabled") {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const existingSub = reg
          ? await reg.pushManager.getSubscription()
          : null;
        const endpointToDelete = existingSub?.endpoint ?? currentEndpoint;

        if (existingSub) {
          await existingSub.unsubscribe();
        }
        if (endpointToDelete) {
          const delRes = await fetch("/api/admin/notifications/subscription", {
            method: "DELETE",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: endpointToDelete }),
          });
          if (delRes.ok) {
            const delData = (await delRes.json()) as { totalDevices?: number };
            if (typeof delData.totalDevices === "number") {
              setDevicesCount(delData.totalDevices);
            }
          }
        }

        setCurrentEndpoint(null);
        setPushStatus("disabled");
        showToast({
          title: "تم إيقاف الإشعارات الفورية على هذا الجهاز.",
          variant: "success",
        });
      } else {
        if (!vapidConfigured || !vapidPublicKey) {
          showToast({
            title: "خدمة الإشعارات الفورية غير مهيأة حاليًا.",
            variant: "error",
          });
          return;
        }

        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setPushStatus(permission === "denied" ? "denied" : "disabled");
          showToast({
            title:
              permission === "denied"
                ? "تم حظر إذن الإشعارات من المتصفح."
                : "لم يتم منح إذن الإشعارات بعد.",
            variant: "error",
          });
          return;
        }

        const reg =
          (await navigator.serviceWorker.getRegistration("/")) ??
          (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
        await navigator.serviceWorker.ready;

        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
          }));

        const json = sub.toJSON();
        if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
          showToast({
            title: "تعذّر إعداد اشتراك الإشعارات على هذا الجهاز.",
            variant: "error",
          });
          return;
        }

        const saveRes = await fetch("/api/admin/notifications/subscription", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            endpoint: json.endpoint,
            expirationTime: json.expirationTime ?? null,
            keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
            userAgent: navigator.userAgent.slice(0, 380),
          }),
        });

        if (!saveRes.ok) {
          showToast({
            title: "تعذّر حفظ تفعيل الإشعارات. حاول مرة أخرى.",
            variant: "error",
          });
          return;
        }

        const saveData = (await saveRes.json()) as { totalDevices?: number };
        if (typeof saveData.totalDevices === "number") {
          setDevicesCount(saveData.totalDevices);
        }
        setCurrentEndpoint(json.endpoint);
        setPushStatus("enabled");
        showToast({
          title: "تم تفعيل الإشعارات الفورية على هذا الجهاز بنجاح.",
          variant: "success",
        });
      }
    } catch {
      showToast({
        title: "حدث خطأ أثناء تحديث إعدادات إشعارات الجهاز.",
        variant: "error",
      });
    } finally {
      setPushBusy(false);
    }
  }

  // 3. Toggle Email notifications
  async function handleToggleEmail() {
    if (emailBusy || !emailConfigured) return;
    const prev = emailEnabled;
    const next = !prev;
    setEmailEnabled(next);
    setEmailBusy(true);

    try {
      const res = await toggleEmailNotificationsAction(next);
      if (res.ok) {
        showToast({
          title: next
            ? "تم تفعيل إشعارات البريد الإلكتروني."
            : "تم إيقاف إشعارات البريد الإلكتروني.",
          variant: "success",
        });
      } else {
        setEmailEnabled(prev);
        showToast({
          title: res.error ?? "تعذّر تحديث إعدادات البريد الإلكتروني.",
          variant: "error",
        });
      }
    } catch {
      setEmailEnabled(prev);
      showToast({
        title: "حدث خطأ أثناء حفظ إعدادات البريد الإلكتروني.",
        variant: "error",
      });
    } finally {
      setEmailBusy(false);
    }
  }

  // 4. Server-side paginated list fetcher + URL sync
  const buildCurrentListUrl = useCallback(
    (
      nextPage: number,
      nextPageSize: number,
      nextFilter: "all" | "unread" | "read",
      nextQ: string,
    ) => {
      const params = new URLSearchParams();
      if (nextPage > 1) params.set("page", String(nextPage));
      if (nextPageSize !== 10) params.set("pageSize", String(nextPageSize));
      if (nextFilter !== "all") params.set("filter", nextFilter);
      if (nextQ.trim()) params.set("q", nextQ.trim());
      const qs = params.toString();
      return qs ? `/admin/notifications?${qs}` : "/admin/notifications";
    },
    [],
  );

  const fetchNotificationsPage = useCallback(
    async (
      nextPage: number,
      nextPageSize: number,
      nextFilter: "all" | "unread" | "read",
      nextQ: string,
    ) => {
      setLoadingList(true);
      setListError(false);

      const params = new URLSearchParams({
        page: String(nextPage),
        pageSize: String(nextPageSize),
        filter: nextFilter,
      });
      if (nextQ.trim()) {
        params.set("q", nextQ.trim());
      }

      try {
        const res = await fetch(`/api/admin/notifications?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          setListError(true);
          return;
        }
        const data = (await res.json()) as {
          ok: boolean;
          items: EnrichedAdminNotification[];
          totalCount: number;
          unreadCount: number;
          page: number;
          pageSize: number;
        };
        if (!data.ok) {
          setListError(true);
          return;
        }

        setItems(data.items);
        setTotalCount(data.totalCount);
        setUnreadCount(data.unreadCount);
        setPage(data.page);
        setPageSize(data.pageSize);
        setHasNewPendingBanner(false);
        broadcastUnreadCount(data.unreadCount);

        const nextUrl = buildCurrentListUrl(
          data.page,
          data.pageSize,
          nextFilter,
          nextQ,
        );
        window.history.replaceState(null, "", nextUrl);
      } catch {
        setListError(true);
      } finally {
        setLoadingList(false);
      }
    },
    [broadcastUnreadCount, buildCurrentListUrl],
  );

  // Debounced search trigger
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      if (searchInput.trim() !== appliedQuery.trim()) {
        setAppliedQuery(searchInput.trim());
        void fetchNotificationsPage(1, pageSize, filter, searchInput.trim());
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, appliedQuery, pageSize, filter, fetchNotificationsPage]);

  // 5. Supabase Realtime subscription for live new notifications & cross-device read sync
  useEffect(() => {
    let cleanup: (() => void) | null = null;
    try {
      const supabase = createSupabaseBrowserClient();
      const channel = supabase
        .channel("raqeem-admin-notifications-live")
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "admin_notifications",
          },
          () => {
            if (page === 1 && !appliedQuery && filter !== "read") {
              void fetchNotificationsPage(1, pageSize, filter, appliedQuery);
            } else {
              setUnreadCount((prev) => {
                const next = prev + 1;
                broadcastUnreadCount(next);
                return next;
              });
              setHasNewPendingBanner(true);
            }
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "admin_notifications",
          },
          () => {
            void fetchNotificationsPage(page, pageSize, filter, appliedQuery);
          },
        )
        .subscribe();

      cleanup = () => {
        supabase.removeChannel(channel);
      };
    } catch {
      // Realtime unavailable in offline/test environments
    }

    const handleBellSync = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          unreadCount?: number;
          readId?: string;
          markAll?: boolean;
        }>
      ).detail;
      if (detail?.markAll) {
        setItems((prev) =>
          prev.map((n) => ({
            ...n,
            read_at: n.read_at ?? new Date().toISOString(),
          })),
        );
        setUnreadCount(0);
      } else if (detail?.readId) {
        setItems((prev) =>
          prev.map((n) =>
            n.id === detail.readId
              ? { ...n, read_at: n.read_at ?? new Date().toISOString() }
              : n,
          ),
        );
        if (typeof detail.unreadCount === "number") {
          setUnreadCount(detail.unreadCount);
        }
      }
    };

    window.addEventListener("raqeem:notifications-updated", handleBellSync);
    return () => {
      window.removeEventListener(
        "raqeem:notifications-updated",
        handleBellSync,
      );
      cleanup?.();
    };
  }, [
    page,
    pageSize,
    filter,
    appliedQuery,
    fetchNotificationsPage,
    broadcastUnreadCount,
  ]);

  // 6. Auto-mark read on click & navigate directly to order detail
  async function handleOpenNotification(notif: EnrichedAdminNotification) {
    const isUnread = !notif.read_at;
    const nowIso = new Date().toISOString();

    if (isUnread) {
      const nextUnread = Math.max(0, unreadCount - 1);
      setUnreadCount(nextUnread);
      setItems((prev) =>
        prev.map((item) =>
          item.id === notif.id ? { ...item, read_at: nowIso } : item,
        ),
      );
      broadcastUnreadCount(nextUnread);

      void fetch("/api/admin/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: notif.id }),
        keepalive: true,
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { unreadCount?: number } | null) => {
          if (typeof data?.unreadCount === "number") {
            setUnreadCount(data.unreadCount);
            broadcastUnreadCount(data.unreadCount);
          }
        })
        .catch(() => {
          // Will resync on return
        });
    }

    if (notif.order_id) {
      const returnTo = buildCurrentListUrl(page, pageSize, filter, appliedQuery);
      router.push(
        `/admin/orders/${notif.order_id}?notif=${encodeURIComponent(notif.id)}&returnTo=${encodeURIComponent(returnTo)}`,
      );
    }
  }

  // 7. Mark all as read
  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    const prevItems = items;
    const prevUnread = unreadCount;
    const nowIso = new Date().toISOString();

    setUnreadCount(0);
    setItems((prev) =>
      prev.map((item) => ({ ...item, read_at: item.read_at ?? nowIso })),
    );
    broadcastUnreadCount(0);

    try {
      const res = await fetch("/api/admin/notifications/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!res.ok) {
        setItems(prevItems);
        setUnreadCount(prevUnread);
        broadcastUnreadCount(prevUnread);
        showToast({
          title: "تعذّر تحديث حالة الإشعارات. حاول مرة أخرى.",
          variant: "error",
        });
      } else {
        showToast({
          title: "تم تحديد جميع الإشعارات كمقروءة.",
          variant: "success",
        });
        if (filter === "unread") {
          void fetchNotificationsPage(1, pageSize, filter, appliedQuery);
        }
      }
    } catch {
      setItems(prevItems);
      setUnreadCount(prevUnread);
      broadcastUnreadCount(prevUnread);
      showToast({
        title: "حدث خطأ أثناء تحديث الإشعارات.",
        variant: "error",
      });
    } finally {
      setMarkingAll(false);
    }
  }

  // 8. Run real test notification
  async function handleRunTestNotification() {
    if (testing) return;
    setTesting(true);
    setTestResults(null);
    try {
      const res = await sendTestNotificationAction(testChannel);
      setTestResults({
        pushResult: res.pushResult,
        emailResult: res.emailResult,
      });
    } catch {
      setTestResults({
        pushResult: {
          ok: false,
          message: "حدث خطأ أثناء تنفيذ الاختبار. حاول مرة أخرى.",
        },
      });
    } finally {
      setTesting(false);
    }
  }

  const pushStatusLabel: Record<DevicePushStatus, string> = {
    checking: "جارٍ التحقق",
    enabled: "مفعّلة على هذا الجهاز",
    disabled: "غير مفعّلة",
    denied: "الإذن محظور من إعدادات الجهاز",
    unsupported: "الإشعارات غير مدعومة على هذا الجهاز",
    ios_needs_install: "يتطلب التثبيت على الشاشة الرئيسية",
  };

  const systemBannerState: "ready" | "device_needs_action" | "temporary_issue" =
    hasRecentDeliveryIssue
      ? "temporary_issue"
      : pushStatus === "enabled" && emailConfigured && emailEnabled
        ? "ready"
        : pushStatus === "denied" ||
            pushStatus === "disabled" ||
            pushStatus === "ios_needs_install"
          ? "device_needs_action"
          : emailConfigured && emailEnabled
            ? "ready"
            : "temporary_issue";

  const rangeStart = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, totalCount);

  return (
    <div className="flex flex-col gap-5">
      {/* ================= 1. Two Settings Cards ================= */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Card 1: Instant Device Notifications */}
        <section
          aria-labelledby="device-push-card-heading"
          className="flex flex-col justify-between gap-4 rounded-[24px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_24px_rgba(99,36,197,0.05)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="device-push-card-heading"
                  className="text-base font-black text-[#241747] sm:text-lg"
                >
                  الإشعارات الفورية
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed font-medium text-[#625B75]">
                  استقبل إشعارًا عند وصول طلب جديد، حتى عندما لا تكون صفحة
                  الداشبورد مفتوحة.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={pushStatus === "enabled"}
              aria-label="تفعيل أو إيقاف الإشعارات الفورية على هذا الجهاز"
              disabled={
                pushBusy ||
                pushStatus === "checking" ||
                pushStatus === "unsupported"
              }
              onClick={handleToggleDevicePush}
              dir="ltr"
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#6324C5]/30 disabled:cursor-not-allowed disabled:opacity-60 ${
                pushStatus === "enabled" ? "bg-[#6324C5]" : "bg-[#D4CCE3]"
              }`}
            >
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  pushStatus === "enabled" ? "translate-x-5" : "translate-x-0"
                }`}
              >
                {(pushBusy || pushStatus === "checking") && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6324C5]" />
                )}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F4EFFB] pt-3">
            <span
              data-testid="device-push-status-badge"
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                pushStatus === "enabled"
                  ? "border border-[#CBEAD9] bg-[#EEFBF3] text-[#16875D]"
                  : pushStatus === "denied"
                    ? "border border-[#F8C8D2] bg-[#FFF2F5] text-[#D92D4B]"
                    : "border border-[#E2DCEB] bg-[#F5F2FA] text-[#625B75]"
              }`}
            >
              {pushStatus === "enabled" ? (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              ) : pushStatus === "denied" ? (
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : null}
              <span>{pushStatusLabel[pushStatus]}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#625B75]">
              <Smartphone className="h-3.5 w-3.5 text-[#6324C5]" aria-hidden="true" />
              <span>الأجهزة المسجلة: {devicesCount}</span>
            </span>
          </div>

          {pushStatus === "ios_needs_install" && (
            <p className="rounded-xl border border-[#E4D7FA] bg-[#FAF7FF] px-3 py-2 text-[11px] leading-relaxed font-semibold text-[#523970]">
              على iPhone / iPad: اضغط زر المشاركة في المتصفح ثم اختر «إضافة إلى
              الشاشة الرئيسية»، وافتح التطبيق منها لتفعيل الإشعارات.
            </p>
          )}
        </section>

        {/* Card 2: Email Notifications */}
        <section
          aria-labelledby="email-notif-card-heading"
          className="flex flex-col justify-between gap-4 rounded-[24px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_24px_rgba(99,36,197,0.05)]"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="email-notif-card-heading"
                  className="text-base font-black text-[#241747] sm:text-lg"
                >
                  إشعارات البريد الإلكتروني
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed font-medium text-[#625B75]">
                  استقبل بريدًا إلكترونيًا تلقائيًا عند وصول طلب جديد.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={emailConfigured && emailEnabled}
              aria-label="تفعيل أو إيقاف إشعارات البريد الإلكتروني"
              disabled={emailBusy || !emailConfigured}
              onClick={handleToggleEmail}
              dir="ltr"
              className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#6324C5]/30 disabled:cursor-not-allowed disabled:opacity-60 ${
                emailConfigured && emailEnabled ? "bg-[#6324C5]" : "bg-[#D4CCE3]"
              }`}
            >
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  emailConfigured && emailEnabled
                    ? "translate-x-5"
                    : "translate-x-0"
                }`}
              >
                {emailBusy && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6324C5]" />
                )}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F4EFFB] pt-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
                emailConfigured && emailEnabled
                  ? "border border-[#CBEAD9] bg-[#EEFBF3] text-[#16875D]"
                  : "border border-[#E2DCEB] bg-[#F5F2FA] text-[#625B75]"
              }`}
            >
              {emailConfigured && emailEnabled && (
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {!emailConfigured
                  ? "غير مهيأة حاليًا"
                  : emailEnabled
                    ? "مفعّلة"
                    : "متوقفة مؤقتًا"}
              </span>
            </span>

            {adminEmail && (
              <span
                dir="ltr"
                className="truncate text-xs font-bold text-[#625B75]"
              >
                {adminEmail}
              </span>
            )}
          </div>
        </section>
      </div>

      {/* ================= 2. Real System Status Banner + Test Button ================= */}
      <div
        role="status"
        className={`flex flex-wrap items-center justify-between gap-4 rounded-[22px] border px-5 py-4 ${
          systemBannerState === "ready"
            ? "border-[#CBEAD9] bg-[#EEFBF3]"
            : "border-[#F6D58E] bg-[#FFFBEB]"
        }`}
      >
        <div className="flex items-start gap-3">
          {systemBannerState === "ready" ? (
            <CheckCircle2
              className="mt-0.5 h-6 w-6 shrink-0 text-[#16875D]"
              aria-hidden="true"
            />
          ) : (
            <AlertCircle
              className="mt-0.5 h-6 w-6 shrink-0 text-[#B76B00]"
              aria-hidden="true"
            />
          )}
          <div>
            <p
              className={`text-sm font-black ${
                systemBannerState === "ready"
                  ? "text-[#126847]"
                  : "text-[#925400]"
              }`}
            >
              {systemBannerState === "ready"
                ? "خدمات الإشعارات جاهزة"
                : systemBannerState === "device_needs_action"
                  ? "إشعارات هذا الجهاز تحتاج إلى تفعيل"
                  : "هناك مشكلة مؤقتة في إحدى خدمات الإشعارات"}
            </p>
            <p
              className={`mt-0.5 text-xs font-semibold ${
                systemBannerState === "ready"
                  ? "text-[#16875D]"
                  : "text-[#A16207]"
              }`}
            >
              {systemBannerState === "ready"
                ? "الإشعارات الفورية والبريد الإلكتروني جاهزان لاستقبال الطلبات الجديدة."
                : systemBannerState === "device_needs_action"
                  ? "فعّل الإشعارات الفورية من البطاقة أعلاه لاستقبال تنبيهات الطلبات على هذا الجهاز."
                  : "يعمل النظام تلقائيًا على إعادة المحاولة دون الحاجة لتدخلك."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setTestResults(null);
            setTestModalOpen(true);
          }}
          className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-2xl border border-[#D8C9F2] bg-white px-4 py-2 text-xs font-extrabold text-[#6324C5] shadow-2xs transition hover:bg-[#FAF7FF]"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>إرسال إشعار تجريبي</span>
        </button>
      </div>

      {/* ================= 3. Full-Width Notifications Log Card ================= */}
      <section
        aria-labelledby="notifications-feed-heading"
        className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-6"
      >
        {/* Top Row: Title + Filters + Mark All Read */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#F2ECF9] pb-4">
          <div>
            <h2
              id="notifications-feed-heading"
              className="text-lg font-black text-[#241747] sm:text-xl"
            >
              سجل الإشعارات
            </h2>
            <p className="mt-0.5 text-xs font-medium text-[#625B75]">
              تابع آخر الطلبات والتنبيهات الخاصة بمتجرك.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "كل الإشعارات" },
                { id: "unread", label: "غير المقروءة" },
                { id: "read", label: "المقروءة" },
              ] as const
            ).map((tab) => {
              const activeTab = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (filter !== tab.id) {
                      setFilter(tab.id);
                      void fetchNotificationsPage(
                        1,
                        pageSize,
                        tab.id,
                        appliedQuery,
                      );
                    }
                  }}
                  className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold transition ${
                    activeTab
                      ? "bg-[#6324C5] text-white shadow-xs"
                      : "border border-[#E8E1F2] bg-[#FAF7FF] text-[#625B75] hover:bg-[#F3EAFF] hover:text-[#43158C]"
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.id === "unread" && unreadCount > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-black ${
                        activeTab
                          ? "bg-white/20 text-white"
                          : "bg-[#F65C96] text-white"
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search + Mark All Read Bar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[#8C7FA6]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="ابحث في الإشعارات..."
              aria-label="ابحث في الإشعارات"
              className="h-11 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pr-10 pl-4 text-sm font-medium text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
            />
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={markingAll}
              onClick={handleMarkAllRead}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#DCD0F2] bg-[#FAF7FF] px-3.5 py-2 text-xs font-extrabold text-[#6324C5] transition hover:bg-[#F3EAFF] disabled:opacity-60"
            >
              {markingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>تحديد الكل كمقروء</span>
            </button>
          )}
        </div>

        {/* Live New Notifications Banner when viewing an older page */}
        {hasNewPendingBanner && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-[#DCD0F2] bg-[#F6F0FF] px-4 py-2.5 text-xs font-extrabold text-[#541CA9]">
            <span>وصلت إشعارات جديدة لمتجرك.</span>
            <button
              type="button"
              onClick={() =>
                void fetchNotificationsPage(1, pageSize, filter, appliedQuery)
              }
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#6324C5] px-3 py-1.5 text-xs font-extrabold text-white hover:bg-[#541CA9]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>عرض الأحدث</span>
            </button>
          </div>
        )}

        {/* Notifications List / Loading / Error / Empty States */}
        <div className="mt-4">
          {loadingList ? (
            <div aria-busy="true" className="flex flex-col gap-2.5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-[#EFE9F9] bg-[#FAF7FF]/60 p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 animate-pulse rounded-xl bg-[#EAE0FA]" />
                    <div className="space-y-2">
                      <div className="h-3.5 w-44 animate-pulse rounded-full bg-[#EAE0FA]" />
                      <div className="h-3 w-64 animate-pulse rounded-full bg-[#F2ECFA]" />
                    </div>
                  </div>
                  <div className="h-3 w-20 animate-pulse rounded-full bg-[#EFE9F9]" />
                </div>
              ))}
            </div>
          ) : listError ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <AlertCircle
                className="h-9 w-9 text-[#D92D4B]"
                aria-hidden="true"
              />
              <p className="text-sm font-black text-[#241747]">
                تعذر تحميل الإشعارات. حاول مرة أخرى.
              </p>
              <button
                type="button"
                onClick={() =>
                  void fetchNotificationsPage(
                    page,
                    pageSize,
                    filter,
                    appliedQuery,
                  )
                }
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#6324C5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#541CA9]"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
                <Bell className="h-7 w-7 text-[#FFC928]" aria-hidden="true" />
              </span>
              <p className="text-base font-black text-[#241747]">
                {filter === "unread"
                  ? "أنت على اطلاع بكل الإشعارات."
                  : "لا توجد إشعارات حتى الآن"}
              </p>
              <p className="text-xs font-medium text-[#625B75]">
                {filter === "unread"
                  ? "لا توجد تنبيهات غير مقروءة في الوقت الحالي."
                  : "ستظهر هنا التنبيهات عند وصول الطلبات الجديدة."}
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-2.5">
              {items.map((notif) => {
                const isUnread = !notif.read_at;
                const subtitle = notif.customer_name
                  ? `تم استلام طلب جديد من العميل ${notif.customer_name}.`
                  : notif.body_ar || "اضغط لعرض تفاصيل الطلب الكاملة.";
                return (
                  <li key={notif.id}>
                    <button
                      type="button"
                      onClick={() => void handleOpenNotification(notif)}
                      className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-start transition duration-200 hover:border-[#CBB6F0] hover:bg-[#F7F1FF] ${
                        isUnread
                          ? "border-[#D7C3F8] bg-[#F5EEFF]/90"
                          : "border-[#EFEAF8] bg-white"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                            isUnread
                              ? "bg-[#6324C5] text-white"
                              : "bg-[#F3EAFF] text-[#6324C5]"
                          }`}
                        >
                          <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                        </span>

                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-sm ${
                                isUnread
                                  ? "font-black text-[#241747]"
                                  : "font-bold text-[#3C3355]"
                              }`}
                            >
                              {notif.title_ar}
                            </span>
                            {notif.order_reference && (
                              <span
                                dir="ltr"
                                className="rounded-lg bg-[#EFE6FF] px-2 py-0.5 text-[11px] font-extrabold text-[#541CA9]"
                              >
                                {notif.order_reference}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs font-medium text-[#625B75]">
                            {subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span className="hidden text-[11px] font-bold text-[#7A6F94] sm:inline">
                          {formatCairoRelativeDate(notif.created_at)}
                        </span>
                        {isUnread && (
                          <span
                            aria-label="غير مقروء"
                            className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#6324C5]"
                          />
                        )}
                        <ChevronLeft
                          className="h-4 w-4 shrink-0 text-[#9B8DB8] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#6324C5]"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* ================= 4. Server-Side Pagination Footer ================= */}
        {totalCount > 0 && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#F2ECF9] pt-4 text-xs font-bold text-[#625B75]">
            <p data-testid="notifications-pagination-summary">
              عرض {rangeStart}–{rangeEnd} من {totalCount} إشعارًا
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loadingList}
                onClick={() =>
                  void fetchNotificationsPage(
                    page - 1,
                    pageSize,
                    filter,
                    appliedQuery,
                  )
                }
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[#E8E1F2] bg-white px-3 text-xs font-extrabold text-[#43158C] hover:bg-[#FAF7FF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span>السابق</span>
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(
                  (p) =>
                    p === 1 ||
                    p === totalPages ||
                    Math.abs(p - page) <= 1,
                )
                .map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={loadingList}
                    onClick={() =>
                      void fetchNotificationsPage(
                        p,
                        pageSize,
                        filter,
                        appliedQuery,
                      )
                    }
                    className={`inline-flex h-9 min-w-[36px] cursor-pointer items-center justify-center rounded-xl px-2.5 text-xs font-extrabold transition ${
                      p === page
                        ? "bg-[#6324C5] text-white shadow-xs"
                        : "border border-[#E8E1F2] bg-white text-[#43158C] hover:bg-[#FAF7FF]"
                    }`}
                  >
                    {p}
                  </button>
                ))}

              <button
                type="button"
                disabled={page >= totalPages || loadingList}
                onClick={() =>
                  void fetchNotificationsPage(
                    page + 1,
                    pageSize,
                    filter,
                    appliedQuery,
                  )
                }
                className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl border border-[#E8E1F2] bg-white px-3 text-xs font-extrabold text-[#43158C] hover:bg-[#FAF7FF] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>التالي</span>
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="notif-page-size" className="text-xs font-bold">
                عرض لكل صفحة
              </label>
              <select
                id="notif-page-size"
                value={pageSize}
                onChange={(e) => {
                  const nextSize = Number(e.target.value);
                  setPageSize(nextSize);
                  void fetchNotificationsPage(1, nextSize, filter, appliedQuery);
                }}
                className="h-9 rounded-xl border border-[#E8E1F2] bg-[#FAF7FF] px-2.5 text-xs font-extrabold text-[#241747] focus:border-[#6324C5] focus:outline-none"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>
        )}
      </section>

      {/* ================= 5. Test Notification Dialog ================= */}
      {testModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="test-notif-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180E30]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E8E1F2] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h3
                id="test-notif-dialog-title"
                className="text-lg font-black text-[#241747]"
              >
                إرسال إشعار تجريبي
              </h3>
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                aria-label="إغلاق"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E8E1F2] bg-[#FAF7FF] text-[#625B75] hover:bg-[#F3EAFF]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed font-medium text-[#625B75]">
              اختر القناة التي تريد اختبارها عبر مسار الإرسال الفعلي دون إنشاء
              أي طلب وهمي.
            </p>

            <div className="mt-4 flex flex-col gap-2">
              {(
                [
                  { id: "push", label: "إشعار الجهاز الحالي فقط" },
                  { id: "email", label: "البريد الإلكتروني فقط" },
                  { id: "both", label: "القناتين معًا (الجهاز + البريد)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTestChannel(opt.id)}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border px-4 py-2.5 text-xs font-extrabold transition ${
                    testChannel === opt.id
                      ? "border-[#6324C5] bg-[#F3EAFF] text-[#43158C]"
                      : "border-[#E8E1F2] bg-white text-[#625B75] hover:bg-[#FAF7FF]"
                  }`}
                >
                  <span>{opt.label}</span>
                  {testChannel === opt.id && (
                    <Check className="h-4 w-4 text-[#6324C5]" aria-hidden="true" />
                  )}
                </button>
              ))}
            </div>

            {testResults && (
              <div className="mt-4 space-y-2 rounded-2xl border border-[#EAE1F7] bg-[#FAF7FF] p-3.5 text-xs font-bold">
                {testResults.pushResult && (
                  <p
                    className={
                      testResults.pushResult.ok
                        ? "text-[#16875D]"
                        : "text-[#D92D4B]"
                    }
                  >
                    • {testResults.pushResult.message}
                  </p>
                )}
                {testResults.emailResult && (
                  <p
                    className={
                      testResults.emailResult.ok
                        ? "text-[#16875D]"
                        : "text-[#D92D4B]"
                    }
                  >
                    • {testResults.emailResult.message}
                  </p>
                )}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setTestModalOpen(false)}
                disabled={testing}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-2xl border border-[#E8E1F2] bg-white px-4 py-2 text-xs font-bold text-[#625B75] hover:bg-[#FAF7FF]"
              >
                إغلاق
              </button>
              <button
                type="button"
                disabled={testing}
                onClick={handleRunTestNotification}
                className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#541CA9] disabled:opacity-60"
              >
                {testing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span>بدء الاختبار الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
