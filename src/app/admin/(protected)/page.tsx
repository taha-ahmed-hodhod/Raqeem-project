import Link from "next/link";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Image as ImageIcon,
  MessageCircle,
  Palette,
  PhoneCall,
  PlusCircle,
  Printer,
  Truck,
  Wallet,
} from "lucide-react";
import { getAdminOverviewAndRecentOrders } from "@/features/admin/queries";
import type { OrderLifecycleStage } from "@/lib/supabase/types";
import { RecentOrdersPaginated } from "@/components/admin/recent-orders-paginated";

const PIPELINE_STAGES: Array<{
  stage: OrderLifecycleStage;
  title: string;
  Icon: React.ComponentType<{ className?: string }>;
  circleClass: string;
  badgeClass: string;
}> = [
  {
    stage: "new",
    title: "جديد",
    Icon: PlusCircle,
    circleClass: "bg-[#FFF5D6] text-[#C88400] ring-[#FFE18D]",
    badgeClass: "bg-[#F59E0B] text-white",
  },
  {
    stage: "contacted",
    title: "تم التواصل",
    Icon: MessageCircle,
    circleClass: "bg-[#F3EAFF] text-[#6324C5] ring-[#E0CCFA]",
    badgeClass: "bg-[#6324C5] text-white",
  },
  {
    stage: "confirmed",
    title: "تم التأكيد",
    Icon: CheckCircle2,
    circleClass: "bg-[#F3EAFF] text-[#541CA9] ring-[#D6B8FA]",
    badgeClass: "bg-[#541CA9] text-white",
  },
  {
    stage: "designing",
    title: "رسم وتحويل",
    Icon: ImageIcon,
    circleClass: "bg-[#EEF4FF] text-[#2563EB] ring-[#C7DCFF]",
    badgeClass: "bg-[#2563EB] text-white",
  },
  {
    stage: "printing",
    title: "طباعة وتجليد",
    Icon: Printer,
    circleClass: "bg-[#FFF0F6] text-[#E03E81] ring-[#FBCFE3]",
    badgeClass: "bg-[#F65C96] text-white",
  },
  {
    stage: "shipped",
    title: "تم الشحن",
    Icon: Truck,
    circleClass: "bg-[#EDF6FF] text-[#1D4ED8] ring-[#C6E0FF]",
    badgeClass: "bg-[#2563EB] text-white",
  },
  {
    stage: "delivered",
    title: "تم التسليم",
    Icon: CheckCircle2,
    circleClass: "bg-[#E7F8F0] text-[#16875D] ring-[#BCEAD5]",
    badgeClass: "bg-[#16875D] text-white",
  },
];

export default async function AdminOverviewPage() {
  const { counts, recentOrders, totalOrdersCount, governorates } =
    await getAdminOverviewAndRecentOrders();

  const govNamesRecord: Record<string, string> = Object.fromEntries(
    governorates.map((g) => [g.code, g.name_ar]),
  );

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* ================= Overview Page Header (Reference Style) ================= */}
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col items-start">
          <div className="flex items-center gap-2">
            <h1 className="text-[26px] leading-tight font-black text-[#241747] sm:text-[32px]">
              نظرة عامة
            </h1>
            {/* Playful Raqeem sparkle accents */}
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
          {/* Hand-drawn yellow crayon underline */}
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

        <Link
          href="/admin/orders"
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_10px_24px_-6px_rgba(99,36,197,0.45)] transition-colors hover:bg-[#541CA9]"
        >
          <ClipboardList className="h-4 w-4" aria-hidden="true" />
          <span>عرض الطلبات</span>
        </Link>
      </section>

      {/* ================= 1. Top 4 KPI Summary Cards (2-Col Mobile, 4-Col Desktop) ================= */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {/* Card 1: Total Orders */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_22px_-12px_rgba(67,21,140,0.12)] sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col">
              <span className="text-[11.5px] font-bold text-[#625B75] sm:text-xs">
                إجمالي طلبات الكتب
              </span>
              <span className="mt-1.5 text-2xl font-black text-[#241747] sm:text-3xl">
                {counts.totalOrders}
              </span>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EAFF] text-[#6324C5] sm:h-12 sm:w-12">
              <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </div>
          </div>
          <span className="text-[11px] font-semibold text-[#7D7096]">
            تم التسليم: {counts.deliveredCount} طلب
          </span>
        </div>

        {/* Card 2: Pending Confirmation */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#FDE293] bg-white p-4 shadow-[0_6px_22px_-12px_rgba(183,107,0,0.16)] sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col">
              <span className="text-[11.5px] font-bold text-[#625B75] sm:text-xs">
                طلبات بانتظار التأكيد
              </span>
              <span className="mt-1.5 text-2xl font-black text-[#B76B00] sm:text-3xl">
                {counts.newPendingCount}
              </span>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF6D6] text-[#B76B00] sm:h-12 sm:w-12">
              <PhoneCall className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </div>
          </div>
          <Link
            href="/admin/orders?stage=new"
            className="text-[11px] font-extrabold text-[#6324C5] hover:underline"
          >
            مراجعة الجديدة ←
          </Link>
        </div>

        {/* Card 3: In Production */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_22px_-12px_rgba(67,21,140,0.12)] sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col">
              <span className="text-[11.5px] font-bold text-[#625B75] sm:text-xs">
                في مسار الإنتاج والطباعة
              </span>
              <span className="mt-1.5 text-2xl font-black text-[#241747] sm:text-3xl">
                {counts.inProductionCount}
              </span>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0F6] text-[#F65C96] sm:h-12 sm:w-12">
              <Palette className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#7D7096]">
            <span className="text-[#6324C5]">
              {counts.stageCounts.designing} رسم
            </span>
            <span>•</span>
            <span className="text-[#E03E81]">
              {counts.stageCounts.printing} طباعة
            </span>
          </div>
        </div>

        {/* Card 4: Estimated Total Value */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_22px_-12px_rgba(67,21,140,0.12)] sm:p-5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 flex-col">
              <span className="text-[11.5px] font-bold text-[#625B75] sm:text-xs">
                القيمة التقديرية للطلبات
              </span>
              <div className="mt-1.5 flex items-baseline gap-1">
                <span className="text-xl font-black text-[#241747] sm:text-3xl">
                  {counts.totalEstimatedEgp.toLocaleString("ar-EG")}
                </span>
                <span className="text-[11px] font-bold text-[#7D7096]">
                  ج.م
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EAFF] text-[#6324C5] sm:h-12 sm:w-12">
              <Wallet className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
            </div>
          </div>
          <span className="text-[11px] font-bold text-[#16875D]">
            شامل خصومات الكميات
          </span>
        </div>
      </section>

      {/* ================= 2. Production Lifecycle Pipeline (7 Connected Steps) ================= */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-[#241747] sm:text-lg">
              مراحل دورة حياة الطلبات
            </h2>
            <p className="text-xs text-[#625B75]">
              اضغط على أي مرحلة لتصفية الطلبات حسب حالتها
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-full bg-[#F8F5FF] px-3 py-1 text-xs font-bold text-[#625B75]">
            <span>معلق: {counts.stageCounts.on_hold}</span>
            <span>•</span>
            <span>ملغي: {counts.stageCounts.cancelled}</span>
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7 lg:gap-2">
          {/* Desktop horizontal connector rail behind icons */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-7 right-10 left-10 hidden h-0.5 bg-gradient-to-l from-[#FFE18D] via-[#DFC9FA] to-[#BCEAD5] lg:block"
          />

          {PIPELINE_STAGES.map((step) => {
            const StepIcon = step.Icon;
            const count = counts.stageCounts[step.stage] ?? 0;
            return (
              <Link
                key={step.stage}
                href={`/admin/orders?stage=${step.stage}`}
                className="group relative flex flex-col items-center gap-2 rounded-2xl border border-transparent p-2.5 text-center transition-all hover:border-[#E8E1F2] hover:bg-[#FAF7FF]"
              >
                <div className="relative">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-full ring-2 transition-transform group-hover:scale-105 ${step.circleClass}`}
                  >
                    <StepIcon className="h-5 w-5" />
                  </div>
                  <span
                    className={`absolute -top-1 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10.5px] font-black shadow-xs ${step.badgeClass}`}
                  >
                    {count}
                  </span>
                </div>
                <span className="text-xs font-extrabold text-[#241747]">
                  {step.title}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* ================= 3. Main Split: Paginated Recent Orders (8 cols) + Urgent Tasks (4 cols) ================= */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
        <RecentOrdersPaginated
          initialOrders={recentOrders}
          totalCount={totalOrdersCount}
          pageSize={5}
          govNames={govNamesRecord}
        />

        {/* Urgent Tasks & Quick Links */}
        <aside className="flex flex-col gap-5 lg:col-span-4">
          <div className="flex flex-col gap-4 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)] sm:p-5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#FFF6D6] text-[#B76B00]">
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              </span>
              <h2 className="text-base font-black text-[#241747]">
                المهام العاجلة
              </h2>
            </div>

            <div className="flex flex-col gap-3">
              <Link
                href="/admin/orders?stage=new"
                className="group flex flex-col gap-1.5 rounded-xl border-r-4 border-[#F59E0B] bg-[#FFFBEB] p-3.5 transition-colors hover:bg-[#FEF3C7]/70"
              >
                <span className="text-xs font-extrabold text-[#B76B00]">
                  تأكيد الطلبات الجديدة
                </span>
                <p className="text-xs leading-relaxed text-[#4F4368]">
                  يوجد <strong>{counts.stageCounts.new} طلب جديد</strong> بانتظار
                  التأكيد والتواصل مع ولي الأمر.
                </p>
              </Link>

              <Link
                href="/admin/shipping"
                className="group flex flex-col gap-1.5 rounded-xl border-r-4 border-[#6324C5] bg-[#F7F2FF] p-3.5 transition-colors hover:bg-[#EFE6FD]"
              >
                <span className="text-xs font-extrabold text-[#4B127A]">
                  مراجعة أسعار الشحن
                </span>
                <p className="text-xs leading-relaxed text-[#4F4368]">
                  يمكنك تحديث أسعار الشحن لجميع المحافظات الـ 27 بسهولة من هنا.
                </p>
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-[#EAE0F6] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(67,21,140,0.12)] sm:p-5">
            <h2 className="text-base font-black text-[#241747]">
              اختصارات الإدارة السريعة
            </h2>
            <div className="grid grid-cols-1 gap-2 text-xs font-bold">
              <Link
                href="/admin/pricing"
                className="flex items-center justify-between rounded-xl bg-[#F8F5FF] px-3.5 py-2.5 text-[#241747] transition-colors hover:bg-[#EFE6FD] hover:text-[#6324C5]"
              >
                <span>تعديل أسعار باقات 12 و24 صفحة</span>
                <CheckCircle2 className="h-4 w-4 text-[#6324C5]" />
              </Link>
              <Link
                href="/admin/promotions"
                className="flex items-center justify-between rounded-xl bg-[#F8F5FF] px-3.5 py-2.5 text-[#241747] transition-colors hover:bg-[#EFE6FD] hover:text-[#6324C5]"
              >
                <span>تعديل عروض وخصومات الكميات</span>
                <CheckCircle2 className="h-4 w-4 text-[#6324C5]" />
              </Link>
              <Link
                href="/admin/portfolio"
                className="flex items-center justify-between rounded-xl bg-[#F8F5FF] px-3.5 py-2.5 text-[#241747] transition-colors hover:bg-[#EFE6FD] hover:text-[#6324C5]"
              >
                <span>إضافة عمل جديد لمعرض الأعمال</span>
                <CheckCircle2 className="h-4 w-4 text-[#6324C5]" />
              </Link>
              <Link
                href="/admin/content"
                className="flex items-center justify-between rounded-xl bg-[#F8F5FF] px-3.5 py-2.5 text-[#241747] transition-colors hover:bg-[#EFE6FD] hover:text-[#6324C5]"
              >
                <span>تعديل نصوص الموقع ثنائية اللغة</span>
                <CheckCircle2 className="h-4 w-4 text-[#6324C5]" />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
