"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  CheckCheck,
  ChevronDown,
  ExternalLink,
  Globe,
  Images,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquareHeart,
  Package,
  Percent,
  Search,
  Settings,
  Share2,
  Tag,
  X,
} from "lucide-react";
import {
  adminSignOutAction,
  markNotificationReadAction,
} from "@/features/admin/actions";
import type { AdminNotificationRow } from "@/lib/supabase/types";
import { cn } from "@/lib/utils";
import { PwaInstallButton } from "./pwa-install-button";
import { AdminNewOrderToastWatcher } from "./admin-new-order-toast";

interface AdminShellProps {
  children: React.ReactNode;
  adminEmail: string | null;
  adminDisplayName?: string;
  adminAvatarUrl?: string;
  newOrdersCount: number;
  unreadNotificationsCount: number;
  recentNotifications?: AdminNotificationRow[];
}

const DEFAULT_ADMIN_DISPLAY_NAME = "Eng. Taha";
const DEFAULT_ADMIN_AVATAR_SRC = "/images/review-avatar-boy-glasses.png";

const ADMIN_NAV_ITEMS = [
  {
    href: "/admin",
    label: "نظرة عامة",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    href: "/admin/orders",
    label: "الطلبات وإدارة الإنتاج",
    icon: Package,
    badgeKey: "newOrders" as const,
  },
  {
    href: "/admin/analytics",
    label: "الإحصائيات والتسويق",
    icon: BarChart3,
  },
  {
    href: "/admin/portfolio",
    label: "معرض الأعمال والموافقات",
    icon: Images,
  },
  {
    href: "/admin/reviews",
    label: "آراء العملاء والمراجعة",
    icon: MessageSquareHeart,
  },
  {
    href: "/admin/social",
    label: "السوشيال والبوستر",
    icon: Share2,
  },
  {
    href: "/admin/content",
    label: "إدارة المحتوى (CMS)",
    icon: Globe,
  },
  {
    href: "/admin/pricing",
    label: "أسعار باقات الكتب",
    icon: Tag,
  },
  {
    href: "/admin/promotions",
    label: "عروض وخصومات الكميات",
    icon: Percent,
  },
  {
    href: "/admin/shipping",
    label: "مصاريف الشحن والمحافظات",
    icon: MapPin,
  },
  {
    href: "/admin/notifications",
    label: "الإشعارات والتنبيهات",
    icon: Bell,
    badgeKey: "unreadNotifs" as const,
  },
  {
    href: "/admin/settings",
    label: "إعدادات النظام والتواصل",
    icon: Settings,
  },
];

export function AdminShell({
  children,
  adminEmail,
  adminDisplayName = DEFAULT_ADMIN_DISPLAY_NAME,
  adminAvatarUrl = DEFAULT_ADMIN_AVATAR_SRC,
  newOrdersCount,
  unreadNotificationsCount,
  recentNotifications = [],
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifPopupOpen, setNotifPopupOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDesktop, setIsDesktop] = useState(false);
  const [liveUnreadCount, setLiveUnreadCount] = useState(
    unreadNotificationsCount,
  );
  const [prevPropUnread, setPrevPropUnread] = useState(
    unreadNotificationsCount,
  );
  if (unreadNotificationsCount !== prevPropUnread) {
    setPrevPropUnread(unreadNotificationsCount);
    setLiveUnreadCount(unreadNotificationsCount);
  }

  const [liveDisplayName, setLiveDisplayName] = useState(adminDisplayName);
  const [liveAvatarUrl, setLiveAvatarUrl] = useState(adminAvatarUrl);
  const [prevProfileKey, setPrevProfileKey] = useState(
    `${adminDisplayName}|${adminAvatarUrl}`,
  );
  const nextProfileKey = `${adminDisplayName}|${adminAvatarUrl}`;
  if (nextProfileKey !== prevProfileKey) {
    setPrevProfileKey(nextProfileKey);
    setLiveDisplayName(adminDisplayName);
    setLiveAvatarUrl(adminAvatarUrl);
  }

  useEffect(() => {
    const handleNotifsUpdated = (event: Event) => {
      const detail = (event as CustomEvent<{ unreadCount?: number }>).detail;
      if (typeof detail?.unreadCount === "number") {
        setLiveUnreadCount(Math.max(0, detail.unreadCount));
      }
    };
    const handleProfileUpdated = (event: Event) => {
      const detail = (
        event as CustomEvent<{ displayName?: string; avatarUrl?: string }>
      ).detail;
      if (typeof detail?.displayName === "string" && detail.displayName.trim()) {
        setLiveDisplayName(detail.displayName.trim());
      }
      if (typeof detail?.avatarUrl === "string" && detail.avatarUrl.trim()) {
        setLiveAvatarUrl(detail.avatarUrl.trim());
      }
    };
    window.addEventListener("raqeem:notifications-updated", handleNotifsUpdated);
    window.addEventListener("raqeem:admin-profile-updated", handleProfileUpdated);
    return () => {
      window.removeEventListener(
        "raqeem:notifications-updated",
        handleNotifsUpdated,
      );
      window.removeEventListener(
        "raqeem:admin-profile-updated",
        handleProfileUpdated,
      );
    };
  }, []);

  const notifContainerRef = useRef<HTMLDivElement>(null);
  const notifTriggerRef = useRef<HTMLButtonElement>(null);
  const accountContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Lock background scroll on mobile centered notification modal while preserving scrollY
  useEffect(() => {
    if (!notifPopupOpen || isDesktop) return;
    const scrollY = window.scrollY;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
      window.scrollTo({ top: scrollY, behavior: "instant" });
    };
  }, [notifPopupOpen, isDesktop]);

  useEffect(() => {
    if (!notifPopupOpen && !accountMenuOpen) return;

    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        notifPopupOpen &&
        isDesktop &&
        notifContainerRef.current &&
        !notifContainerRef.current.contains(target)
      ) {
        setNotifPopupOpen(false);
      }
      if (
        accountMenuOpen &&
        accountContainerRef.current &&
        !accountContainerRef.current.contains(target)
      ) {
        setAccountMenuOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (notifPopupOpen) {
          setNotifPopupOpen(false);
          notifTriggerRef.current?.focus();
        }
        if (accountMenuOpen) {
          setAccountMenuOpen(false);
        }
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notifPopupOpen, accountMenuOpen, isDesktop]);

  function closeNotifPopup() {
    setNotifPopupOpen(false);
    requestAnimationFrame(() => notifTriggerRef.current?.focus());
  }

  function handleQuickSearch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      router.push("/admin/orders");
      return;
    }
    router.push(`/admin/orders?q=${encodeURIComponent(q)}`);
  }

  const notificationsListContent =
    recentNotifications.length === 0 ? (
      <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-9 text-center">
        <Bell className="h-7 w-7 text-muted-foreground/40" aria-hidden="true" />
        <p className="text-xs font-bold text-foreground">
          لا توجد إشعارات حديثة الآن
        </p>
        <p className="text-[11px] text-muted-foreground">
          ستظهر هنا تنبيهات الطلبات الجديدة فور وصولها.
        </p>
      </div>
    ) : (
      <ul className="divide-y divide-[#EFE7FA]">
        {recentNotifications.map((notif) => {
          const isUnread = !notif.read_at;
          const href = notif.order_id
            ? `/admin/orders/${notif.order_id}?notif=${encodeURIComponent(notif.id)}`
            : "/admin/notifications";
          return (
            <li key={notif.id}>
              <Link
                href={href}
                onClick={() => {
                  closeNotifPopup();
                  if (isUnread) {
                    const nextUnread = Math.max(0, liveUnreadCount - 1);
                    setLiveUnreadCount(nextUnread);
                    window.dispatchEvent(
                      new CustomEvent("raqeem:notifications-updated", {
                        detail: { unreadCount: nextUnread, readId: notif.id },
                      }),
                    );
                    void fetch("/api/admin/notifications/read", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ notificationId: notif.id }),
                      keepalive: true,
                    });
                  }
                }}
                className={cn(
                  "flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[#F6F0FF]",
                  isUnread && "bg-[#FAF6FF]",
                )}
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <span
                    className={cn(
                      "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                      isUnread ? "bg-[#F65C96]" : "bg-[#DED4EC]",
                    )}
                  />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[13px] font-extrabold text-[#241747]">
                      {notif.title_ar}
                    </span>
                    <span className="text-[11px] font-medium text-[#625B75]">
                      {new Date(notif.created_at).toLocaleString("ar-EG", {
                        timeZone: "Africa/Cairo",
                      })}
                    </span>
                  </div>
                </div>
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F3EAFF] text-[#6324C5]">
                  <Package className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="min-h-dvh overflow-x-clip bg-[#F6F2FC] text-foreground">
      <AdminNewOrderToastWatcher />

      {/* Right-Side Fixed Sidebar on Desktop (RTL) & Drawer on Mobile */}
      <aside
        className={cn(
          "fixed top-0 right-0 z-50 flex h-full w-72 flex-col justify-between border-l border-[#E9E0F5] bg-white shadow-[0_1px_12px_rgba(67,21,140,0.05)] transition-transform duration-200 lg:translate-x-0",
          mobileDrawerOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        <div className="flex flex-col overflow-y-auto">
          {/* Brand Header */}
          <div className="flex h-16 items-center justify-between border-b border-[#EFE8F8] px-5">
            <Link href="/admin" className="flex items-center gap-2.5">
              <Image
                src="/images/logo-raqeem.png"
                alt="رقيم"
                width={108}
                height={32}
                className="h-8 w-auto object-contain"
              />
            </Link>
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="إغلاق القائمة"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-[#F3EAFF] lg:hidden"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="px-4 py-3">
            <div className="flex items-center justify-center rounded-xl bg-[#F3EAFF] px-3.5 py-2">
              <span className="text-xs font-extrabold text-[#4B127A]">
                لوحة تحكم الإدارة
              </span>
            </div>
          </div>

          {/* Navigation Links */}
          <nav
            aria-label="Admin Navigation"
            className="flex flex-col gap-1 px-3"
          >
            {ADMIN_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);

              const badgeCount =
                item.badgeKey === "newOrders"
                  ? newOrdersCount
                  : item.badgeKey === "unreadNotifs"
                    ? liveUnreadCount
                    : 0;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all",
                    isActive
                      ? "bg-[#6324C5] font-bold text-white shadow-[0_8px_22px_-6px_rgba(99,36,197,0.38)]"
                      : "text-[#4F4368] hover:bg-[#F3EAFF] hover:text-[#43158C]",
                  )}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </div>

                  {badgeCount > 0 && (
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-extrabold",
                        isActive
                          ? "bg-white text-[#6324C5]"
                          : "bg-[#F65C96] text-white",
                      )}
                    >
                      {badgeCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Status, Admin PWA Install & Sign Out */}
        <div className="flex flex-col gap-2.5 border-t border-[#EFE8F8] p-4">
          <PwaInstallButton />

          <div className="flex items-center gap-2.5 rounded-xl bg-[#F8F5FF] p-2.5">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-success" />
            <span className="text-xs font-bold text-foreground">
              المتجر نشط ومتاح للطلبات
            </span>
          </div>

          <div className="flex items-center justify-between px-1 pt-1">
            <Link
              href="/ar"
              className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground hover:text-primary-600"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <span>عرض المتجر</span>
            </Link>

            <form action={adminSignOutAction}>
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-error hover:underline"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileDrawerOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileDrawerOpen(false)}
          className="fixed inset-0 z-40 bg-[#241747]/35 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Main Content Area (offset by w-72 on desktop RTL) */}
      <div className="lg:pr-72">
        {/* Top Light Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#E9E0F5] bg-white/95 px-4 shadow-[0_2px_10px_rgba(67,21,140,0.04)] backdrop-blur-xl md:px-6">
          {/* Start (Right in RTL): Mobile Menu + Quick Search */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="فتح قائمة الإدارة"
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-[#E8E1F2] bg-white text-[#43158C] hover:bg-[#F3EAFF] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <form
              onSubmit={handleQuickSearch}
              className="relative hidden w-full max-w-md items-center sm:flex"
            >
              <Search
                className="pointer-events-none absolute right-3.5 h-4 w-4 text-[#7D7096]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن رقم طلب، اسم ولي أمر، أو هاتف..."
                className="h-10 w-full rounded-full border border-[#E8E1F2] bg-[#F8F5FF] pr-10 pl-4 text-sm text-[#241747] transition-colors placeholder:text-[#8E82A6] focus:border-[#6324C5] focus:bg-white focus:outline-none"
              />
            </form>

            {/* Mobile compact brand logo */}
            <Link href="/admin" className="flex items-center sm:hidden">
              <Image
                src="/images/logo-raqeem.png"
                alt="رقيم"
                width={90}
                height={28}
                className="h-7 w-auto object-contain"
              />
            </Link>
          </div>

          {/* End (Left in RTL): Store Link + Bell + Admin Identity (Eng. Taha + Glasses Boy Avatar) */}
          <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
            <Link
              href="/ar"
              className="hidden items-center gap-1.5 rounded-xl border border-[#E8E1F2] bg-[#FAF7FF] px-3 py-2 text-xs font-extrabold text-[#43158C] transition-colors hover:bg-[#F3EAFF] md:inline-flex"
            >
              <span>عرض المتجر</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            {/* Notification Bell */}
            <div ref={notifContainerRef} className="relative">
              <button
                ref={notifTriggerRef}
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setNotifPopupOpen((prev) => !prev);
                }}
                aria-label="الإشعارات"
                aria-expanded={notifPopupOpen}
                aria-haspopup="dialog"
                className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#E8E1F2] bg-[#FAF7FF] text-[#43158C] transition-colors hover:bg-[#F3EAFF]"
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {liveUnreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F65C96] px-1 text-[11px] font-extrabold text-white shadow-xs">
                    {liveUnreadCount}
                  </span>
                )}
              </button>

              {/* Desktop Anchored Dropdown (>= lg) */}
              {notifPopupOpen && isDesktop && (
                <div
                  role="dialog"
                  aria-label="الإشعارات"
                  className="absolute left-0 top-full z-50 mt-2.5 flex w-96 flex-col overflow-hidden rounded-2xl border border-[#E8E1F2] bg-white shadow-[0_18px_44px_-10px_rgba(36,23,71,0.22)]"
                >
                  <div className="flex items-center justify-between border-b border-[#EFE8F8] bg-[#FAF6FF] px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-[#6324C5]" aria-hidden="true" />
                      <span className="text-sm font-extrabold text-[#241747]">
                        الإشعارات
                      </span>
                      {liveUnreadCount > 0 && (
                        <span className="rounded-full bg-[#F65C96] px-2 py-0.5 text-[11px] font-extrabold text-white">
                          {liveUnreadCount}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {liveUnreadCount > 0 && (
                        <form
                          action={async (formData) => {
                            await markNotificationReadAction(formData);
                            setLiveUnreadCount(0);
                            window.dispatchEvent(
                              new CustomEvent("raqeem:notifications-updated", {
                                detail: { unreadCount: 0, markAll: true },
                              }),
                            );
                            closeNotifPopup();
                          }}
                        >
                          <input type="hidden" name="notificationId" value="all" />
                          <button
                            type="submit"
                            className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-bold text-[#6324C5] hover:underline"
                          >
                            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>تحديد الكل كمقروء</span>
                          </button>
                        </form>
                      )}
                      <button
                        type="button"
                        onClick={closeNotifPopup}
                        aria-label="إغلاق الإشعارات"
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[#625B75] hover:bg-[#EFE7FA] hover:text-[#241747]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="max-h-80 overflow-y-auto">
                    {notificationsListContent}
                  </div>

                  <div className="border-t border-[#EFE8F8] bg-[#FAF6FF] p-3">
                    <Link
                      href="/admin/notifications"
                      onClick={closeNotifPopup}
                      className="flex min-h-[40px] w-full items-center justify-center rounded-xl bg-[#6324C5] px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#541CA9]"
                    >
                      عرض كل الإشعارات
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Admin Account Identity: Eng. Taha + Live Email (LTR) + Boy-with-Glasses Avatar */}
            <div ref={accountContainerRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifPopupOpen(false);
                  setAccountMenuOpen((prev) => !prev);
                }}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label={`${liveDisplayName} — قائمة الحساب`}
                className="flex cursor-pointer items-center gap-2.5 rounded-full py-1 ps-1 pe-1 transition-colors hover:bg-[#F6F0FF] sm:pe-2.5"
              >
                <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-[#D9C2F7] bg-[#F3EAFF] shadow-2xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={liveAvatarUrl}
                    alt={liveDisplayName}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div
                  dir="ltr"
                  className="hidden flex-col items-start text-left sm:flex"
                >
                  <span className="text-[13.5px] leading-tight font-extrabold text-[#241747]">
                    {liveDisplayName}
                  </span>
                  {adminEmail && (
                    <span className="max-w-[175px] truncate text-[11px] font-medium text-[#625B75]">
                      {adminEmail}
                    </span>
                  )}
                </div>

                <ChevronDown
                  className="hidden h-4 w-4 text-[#7D7096] sm:block"
                  aria-hidden="true"
                />
              </button>

              {/* Account Dropdown (shows Eng. Taha + live email clearly on mobile too!) */}
              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="معلومات الحساب"
                  className="absolute left-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-[#E8E1F2] bg-white p-3 shadow-[0_18px_40px_-10px_rgba(36,23,71,0.22)]"
                >
                  <div className="flex items-center gap-3 border-b border-[#EFE8F8] pb-3">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-[#D9C2F7] bg-[#F3EAFF]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={liveAvatarUrl}
                        alt={liveDisplayName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div dir="ltr" className="min-w-0 flex-1 text-left">
                      <p className="truncate text-sm font-extrabold text-[#241747]">
                        {liveDisplayName}
                      </p>
                      {adminEmail && (
                        <p className="truncate text-xs font-medium text-[#625B75]">
                          {adminEmail}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-col gap-1">
                    <Link
                      href="/ar"
                      onClick={() => setAccountMenuOpen(false)}
                      className="flex min-h-[40px] items-center gap-2 rounded-xl px-3 text-xs font-bold text-[#43158C] hover:bg-[#F3EAFF]"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>عرض المتجر</span>
                    </Link>

                    <form action={adminSignOutAction}>
                      <button
                        type="submit"
                        className="flex min-h-[40px] w-full cursor-pointer items-center gap-2 rounded-xl px-3 text-xs font-bold text-[#D92D4B] hover:bg-[#FFF0F3]"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>تسجيل الخروج</span>
                      </button>
                    </form>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] p-4 md:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* ================= MOBILE CENTERED NOTIFICATION MODAL (< lg) ================= */}
      {notifPopupOpen &&
        !isDesktop &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-[#241747]/45 p-4 backdrop-blur-[2px] lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeNotifPopup();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="الإشعارات"
              dir="rtl"
              className="flex max-h-[82dvh] w-full max-w-[360px] flex-col overflow-hidden rounded-3xl border border-[#E8E1F2] bg-white shadow-[0_24px_60px_-12px_rgba(36,23,71,0.35)]"
            >
              {/* Fixed Modal Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-[#EFE8F8] bg-[#FAF6FF] px-4 py-3.5">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-[#F59E0B]" aria-hidden="true" />
                  <h2 className="text-base font-black text-[#241747]">
                    الإشعارات
                  </h2>
                  {liveUnreadCount > 0 && (
                    <span className="rounded-full bg-[#F65C96] px-2 py-0.5 text-xs font-extrabold text-white">
                      {liveUnreadCount}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={closeNotifPopup}
                  aria-label="إغلاق الإشعارات"
                  className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white text-[#43158C] shadow-2xs ring-1 ring-[#E8E1F2] hover:bg-[#F3EAFF]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              {liveUnreadCount > 0 && (
                <div className="flex shrink-0 justify-end border-b border-[#F3ECFC] bg-white px-4 py-2">
                  <form
                    action={async (formData) => {
                      await markNotificationReadAction(formData);
                      setLiveUnreadCount(0);
                      window.dispatchEvent(
                        new CustomEvent("raqeem:notifications-updated", {
                          detail: { unreadCount: 0, markAll: true },
                        }),
                      );
                      closeNotifPopup();
                    }}
                  >
                    <input type="hidden" name="notificationId" value="all" />
                    <button
                      type="submit"
                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#6324C5] hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تحديد الكل كمقروء</span>
                    </button>
                  </form>
                </div>
              )}

              {/* Scrollable Notifications List */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {notificationsListContent}
              </div>

              {/* Fixed Modal Footer */}
              <div className="shrink-0 border-t border-[#EFE8F8] bg-[#FAF6FF] p-3.5">
                <Link
                  href="/admin/notifications"
                  onClick={closeNotifPopup}
                  className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#6324C5] px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition-colors hover:bg-[#541CA9]"
                >
                  عرض كل الإشعارات
                </Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
