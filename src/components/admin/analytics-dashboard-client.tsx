"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Calendar,
  Check,
  Copy,
  Eye,
  Globe2,
  Link2,
  Megaphone,
  MousePointerClick,
  ShoppingBag,
  Smartphone,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import type { AdminMarketingAnalyticsData } from "@/features/analytics/admin-analytics-data";
import type { AnalyticsDatePreset } from "@/features/analytics/ga4-data-api";
import { OFFICIAL_PRODUCTION_URL } from "@/lib/url";
import { cn } from "@/lib/utils";

const PRESET_OPTIONS: Array<{ id: AnalyticsDatePreset; label: string }> = [
  { id: "today", label: "اليوم" },
  { id: "yesterday", label: "أمس" },
  { id: "7d", label: "آخر 7 أيام" },
  { id: "30d", label: "آخر 30 يومًا" },
  { id: "90d", label: "آخر 90 يومًا" },
  { id: "custom", label: "فترة مخصصة" },
];

const DEVICE_LABELS_AR: Record<string, string> = {
  mobile: "موبايل",
  desktop: "كمبيوتر",
  tablet: "تابلت",
};

const QUICK_UTM_TEMPLATES = [
  {
    id: "ig-reels",
    title: "رابط Instagram Reels",
    description: "لمتابعة الزيارات والطلبات من فيديوهات الريلز العضوية",
    url: `${OFFICIAL_PRODUCTION_URL}/ar?utm_source=instagram&utm_medium=organic_social&utm_campaign=raqeem_launch&utm_content=reel_01`,
  },
  {
    id: "ig-paid",
    title: "رابط إعلانات Instagram / Facebook الممولة",
    description: "لقياس أداء الحملات الإعلانية المدفوعة ومعدل التحويل",
    url: `${OFFICIAL_PRODUCTION_URL}/ar?utm_source=instagram&utm_medium=paid_social&utm_campaign=kids_coloring`,
  },
  {
    id: "ig-dm",
    title: "رابط الرد التلقائي على التعليقات (Manychat DM)",
    description: "يُرسل تلقائيًا في رسالة خاصة عند كتابة كلمة «كتاب»",
    url: `${OFFICIAL_PRODUCTION_URL}/ar?utm_source=instagram&utm_medium=dm&utm_campaign=comment_automation`,
  },
];

function formatNumber(n: number): string {
  return new Intl.NumberFormat("ar-EG").format(n);
}

export function AnalyticsDashboardClient({
  data,
}: {
  data: AdminMarketingAnalyticsData;
}) {
  const router = useRouter();
  const [selectedPreset, setSelectedPreset] = useState<AnalyticsDatePreset>(
    data.range.preset,
  );
  const [customFrom, setCustomFrom] = useState(data.range.startDate);
  const [customTo, setCustomTo] = useState(data.range.endDate);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const applyPreset = (preset: AnalyticsDatePreset) => {
    setSelectedPreset(preset);
    if (preset !== "custom") {
      router.push(`/admin/analytics?range=${preset}`);
    }
  };

  const applyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customFrom || !customTo) return;
    router.push(
      `/admin/analytics?range=custom&from=${encodeURIComponent(customFrom)}&to=${encodeURIComponent(customTo)}`,
    );
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const ga4Ready =
    data.ga4.connected && !data.ga4.error && Boolean(data.ga4.overview);
  const ov = data.ga4.overview;
  const funnel = data.ga4.funnelEvents;
  const series = data.ga4.dailySeries ?? [];
  const maxSeriesViews = Math.max(1, ...series.map((p) => p.pageViews));
  const sources = data.ga4.sources ?? [];
  const maxSourceSessions = Math.max(1, ...sources.map((s) => s.sessions));

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 rounded-[26px] border border-[#E5D5F7] bg-white p-6 shadow-[0_12px_30px_-14px_rgba(75,18,122,0.14)] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-[#40105F] sm:text-[26px]">
              الإحصائيات والتسويق
            </h1>
            <p className="mt-1 text-sm font-semibold text-[#675575]">
              متابعة الزيارات، مصادر الحملات التسويقية، ومسار تحويل العملاء إلى
              طلبات بتوقيت القاهرة (Africa/Cairo).
            </p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 self-start rounded-full border border-[#E5D5F7] bg-[#FAF7FF] px-3.5 py-1.5 text-xs font-bold text-[#4B127A] lg:self-center">
          <Calendar className="h-4 w-4 text-[#6324C5]" aria-hidden="true" />
          <span dir="ltr">
            {data.range.startDate} → {data.range.endDate}
          </span>
        </div>
      </div>

      {/* Date Range Filter */}
      <div className="flex flex-col gap-3 rounded-[22px] border border-[#E5D5F7] bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          {PRESET_OPTIONS.map((opt) => {
            const active = selectedPreset === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => applyPreset(opt.id)}
                className={cn(
                  "min-h-[40px] cursor-pointer rounded-xl px-4 py-2 text-xs font-extrabold transition-colors sm:text-sm",
                  active
                    ? "bg-[#6324C5] text-white shadow-xs"
                    : "border border-[#E5D5F7] bg-[#FAF7FF] text-[#40105F] hover:bg-[#F0E7FA]",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {selectedPreset === "custom" && (
          <form
            onSubmit={applyCustomRange}
            className="flex flex-wrap items-end gap-3 border-t border-[#F0E7FA] pt-3"
          >
            <label className="flex flex-col gap-1 text-xs font-bold text-[#40105F]">
              <span>من تاريخ</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                required
                className="min-h-[40px] rounded-xl border border-[#DFCFFA] bg-[#FAF7FF] px-3 text-sm font-semibold text-[#241747]"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold text-[#40105F]">
              <span>إلى تاريخ</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                required
                className="min-h-[40px] rounded-xl border border-[#DFCFFA] bg-[#FAF7FF] px-3 text-sm font-semibold text-[#241747]"
              />
            </label>
            <button
              type="submit"
              className="min-h-[40px] cursor-pointer rounded-xl bg-[#6324C5] px-5 py-2 text-sm font-extrabold text-white transition-colors hover:bg-[#541CA9]"
            >
              تطبيق الفترة
            </button>
          </form>
        )}
      </div>

      {/* Authoritative System Orders Summary (Always Live from Supabase) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[22px] border border-[#E5D5F7] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#675575]">
              إجمالي الطلبات المحفوظة بالنظام
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3EAFF] text-[#6324C5]">
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-[#40105F]">
            {formatNumber(data.systemOrders.totalSaved)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#675575]">
            المصدر المعتمد لعدد الطلبات الفعلية خلال الفترة المحددة
          </p>
        </div>

        <div className="rounded-[22px] border border-[#E5D5F7] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#675575]">
              طلبات ذات مصدر حملة موثّق (UTM)
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF7D6] text-[#B76B00]">
              <Megaphone className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-[#40105F]">
            {formatNumber(data.systemOrders.attributedCount)}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#675575]">
            الطلبات التي وصلت عبر روابط حملات أو منصات محددة
          </p>
        </div>

        <div className="rounded-[22px] border border-[#E5D5F7] bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#675575]">
              معدل التحويل (طلبات النظام ÷ الجلسات)
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E8F8F1] text-[#16875D]">
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-black text-[#40105F]">
            {data.conversionRatePercent !== null
              ? `${data.conversionRatePercent}%`
              : "—"}
          </p>
          <p className="mt-1 text-xs font-semibold text-[#675575]">
            {data.conversionRatePercent !== null
              ? "يُحسب بقسمة إجمالي الطلبات الفعلية على جلسات GA4"
              : "يتوفر تلقائيًا بعد ربط Google Analytics"}
          </p>
        </div>
      </div>

      {/* GA4 Status or Live Visitor Analytics */}
      {!ga4Ready ? (
        <div className="rounded-[24px] border border-dashed border-[#CDB4F6] bg-[#FAF7FF] p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#6324C5] shadow-xs">
            <Activity className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-lg font-black text-[#40105F]">
            {data.ga4.error
              ? "تعذر تحميل إحصائيات الزوار مؤقتًا"
              : "إحصائيات الزوار غير متاحة بعد"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-xl text-sm leading-relaxed font-semibold text-[#675575]">
            {data.ga4.error
              ? data.ga4.error
              : "بمجرد استكمال ربط حساب Google Analytics في إعدادات الاستضافة، ستظهر هنا تلقائيًا إحصائيات الزوار، مصادر الترافيك، الأجهزة، أكثر الصفحات زيارة، ومسار التحويل الفعلي دون أي بيانات تقديرية."}
          </p>
        </div>
      ) : (
        <>
          {/* GA4 Overview KPI Cards */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
            {[
              {
                label: "المستخدمون",
                value: ov!.totalUsers,
                icon: Users,
              },
              {
                label: "الزوار الجدد",
                value: ov!.newUsers,
                icon: UserPlus,
              },
              {
                label: "مشاهدات الصفحات",
                value: ov!.pageViews,
                icon: Eye,
              },
              {
                label: "الجلسات",
                value: ov!.sessions,
                icon: Globe2,
              },
              {
                label: "المستخدمون النشطون",
                value: ov!.activeUsers,
                icon: Activity,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-[20px] border border-[#E5D5F7] bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#675575]">
                      {item.label}
                    </span>
                    <Icon
                      className="h-4 w-4 text-[#6324C5]"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-2xl font-black text-[#40105F]">
                    {formatNumber(item.value)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Visits Chart + Traffic Sources */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Daily Visits Trend */}
            <div className="rounded-[24px] border border-[#E5D5F7] bg-white p-5 shadow-2xs lg:col-span-7">
              <h2 className="text-base font-black text-[#40105F]">
                تطور الزيارات ومشاهدات الصفحات
              </h2>
              {series.length === 0 ? (
                <p className="mt-6 text-center text-sm font-semibold text-[#675575]">
                  لا توجد زيارات مسجلة خلال هذه الفترة بعد.
                </p>
              ) : (
                <div className="mt-5 flex h-48 items-end gap-1.5 overflow-x-auto pb-2">
                  {series.map((pt) => {
                    const heightPct = Math.max(
                      8,
                      Math.round((pt.pageViews / maxSeriesViews) * 100),
                    );
                    return (
                      <div
                        key={pt.date}
                        className="group flex min-w-[18px] flex-1 flex-col items-center gap-1"
                        title={`${pt.date}: ${pt.pageViews} مشاهدة — ${pt.users} مستخدم`}
                      >
                        <div className="flex h-36 w-full items-end justify-center">
                          <div
                            className="w-full max-w-[26px] rounded-t-lg bg-gradient-to-t from-[#6324C5] to-[#9B66EA] transition-opacity group-hover:opacity-85"
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-[#675575]">
                          {pt.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Traffic Sources */}
            <div className="rounded-[24px] border border-[#E5D5F7] bg-white p-5 shadow-2xs lg:col-span-5">
              <h2 className="text-base font-black text-[#40105F]">
                مصادر الزيارات
              </h2>
              <div className="mt-4 flex flex-col gap-3">
                {sources.length === 0 ? (
                  <p className="text-sm font-semibold text-[#675575]">
                    لا توجد بيانات مصادر خلال هذه الفترة.
                  </p>
                ) : (
                  sources.map((src) => {
                    const pct = Math.max(
                      6,
                      Math.round((src.sessions / maxSourceSessions) * 100),
                    );
                    return (
                      <div key={src.label} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-xs font-bold text-[#40105F]">
                          <span className="truncate" dir="ltr">
                            {src.label}
                          </span>
                          <span>{formatNumber(src.sessions)} جلسة</span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#F0E7FA]">
                          <div
                            className="h-full rounded-full bg-[#6324C5]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Conversion Funnel + Devices */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Conversion Funnel */}
            <div className="rounded-[24px] border border-[#E5D5F7] bg-white p-5 shadow-2xs lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-black text-[#40105F]">
                  مسار تحويل العملاء
                </h2>
                <MousePointerClick
                  className="h-4 w-4 text-[#6324C5]"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: "الجلسات", value: ov!.sessions },
                  {
                    label: "الضغط على زر الطلب",
                    value: funnel?.clickOrderCta ?? 0,
                  },
                  {
                    label: "بدء ملء الفورم",
                    value: funnel?.formStart ?? 0,
                  },
                  {
                    label: "تحويلات GA4 المقاسة",
                    value: funnel?.generateLead ?? 0,
                  },
                ].map((step) => (
                  <div
                    key={step.label}
                    className="rounded-2xl border border-[#ECE1FA] bg-[#FAF7FF] p-3.5 text-center"
                  >
                    <p className="text-xl font-black text-[#40105F]">
                      {formatNumber(step.value)}
                    </p>
                    <p className="mt-1 text-xs font-bold text-[#675575]">
                      {step.label}
                    </p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs font-semibold text-[#675575]">
                ملاحظة: قد يختلف عدد التحويلات المقاسة في GA4 (
                {formatNumber(funnel?.generateLead ?? 0)}) عن إجمالي الطلبات
                المحفوظة في النظام ({formatNumber(data.systemOrders.totalSaved)}
                ) بسبب رفض بعض الزوار لملفات الارتباط أو استخدام مانع إعلانات.
              </p>
            </div>

            {/* Devices Breakdown */}
            <div className="rounded-[24px] border border-[#E5D5F7] bg-white p-5 shadow-2xs lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-black text-[#40105F]">
                  أنواع الأجهزة
                </h2>
                <Smartphone
                  className="h-4 w-4 text-[#6324C5]"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-4 flex flex-col gap-3">
                {(data.ga4.devices ?? []).map((dev) => (
                  <div
                    key={dev.label}
                    className="flex items-center justify-between rounded-xl border border-[#EFE5FC] bg-[#FAF7FF] px-4 py-3 text-sm font-bold text-[#40105F]"
                  >
                    <span>
                      {DEVICE_LABELS_AR[dev.label.toLowerCase()] ?? dev.label}
                    </span>
                    <span className="text-[#6324C5]">
                      {formatNumber(dev.sessions)} جلسة
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top Pages Table */}
          {(data.ga4.topPages ?? []).length > 0 && (
            <div className="rounded-[24px] border border-[#E5D5F7] bg-white p-5 shadow-2xs">
              <h2 className="text-base font-black text-[#40105F]">
                أكثر الصفحات زيارة
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="border-b border-[#EFE5FC] text-xs font-extrabold text-[#675575]">
                      <th className="py-2.5 text-start">الصفحة</th>
                      <th className="py-2.5 text-start">المشاهدات</th>
                      <th className="py-2.5 text-start">المستخدمون</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data.ga4.topPages ?? []).map((pg) => (
                      <tr
                        key={pg.path}
                        className="border-b border-[#F7F2FE] last:border-b-0"
                      >
                        <td
                          className="py-2.5 font-bold text-[#40105F]"
                          dir="ltr"
                        >
                          {pg.path}
                        </td>
                        <td className="py-2.5 font-extrabold text-[#6324C5]">
                          {formatNumber(pg.views)}
                        </td>
                        <td className="py-2.5 font-semibold text-[#675575]">
                          {formatNumber(pg.users)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* System Orders by UTM Campaign Attribution */}
      <div className="rounded-[24px] border border-[#E5D5F7] bg-white p-5 shadow-2xs">
        <h2 className="text-base font-black text-[#40105F]">
          مصادر الحملات التسويقية للطلبات المحفوظة
        </h2>
        {data.systemOrders.byCampaign.length === 0 ? (
          <p className="mt-3 text-sm font-semibold text-[#675575]">
            لم يتم تسجيل طلبات عبر روابط UTM خلال هذه الفترة بعد. استخدم روابط
            الحملات الجاهزة أدناه في منشورات وإعلانات Instagram وFacebook لبدء
            قياس مصادر الطلبات تلقائيًا.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-[#EFE5FC] text-xs font-extrabold text-[#675575]">
                  <th className="py-2.5 text-start">المصدر (Source)</th>
                  <th className="py-2.5 text-start">القناة (Medium)</th>
                  <th className="py-2.5 text-start">الحملة (Campaign)</th>
                  <th className="py-2.5 text-start">عدد الطلبات</th>
                </tr>
              </thead>
              <tbody>
                {data.systemOrders.byCampaign.map((row) => (
                  <tr
                    key={`${row.source}-${row.medium}-${row.campaign}`}
                    className="border-b border-[#F7F2FE] last:border-b-0"
                  >
                    <td className="py-2.5 font-bold text-[#40105F]">
                      {row.source}
                    </td>
                    <td className="py-2.5 font-semibold text-[#675575]">
                      {row.medium}
                    </td>
                    <td className="py-2.5 font-semibold text-[#675575]">
                      {row.campaign}
                    </td>
                    <td className="py-2.5 font-black text-[#6324C5]">
                      {formatNumber(row.ordersCount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quick Campaign UTM Links (Instagram Reels / Paid / Comment-to-DM) */}
      <div className="rounded-[24px] border border-[#E5D5F7] bg-white p-5 shadow-2xs">
        <div className="flex items-center gap-2">
          <Link2 className="h-5 w-5 text-[#6324C5]" aria-hidden="true" />
          <h2 className="text-base font-black text-[#40105F]">
            روابط الحملات الجاهزة (Instagram &amp; Comment-to-DM)
          </h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
          {QUICK_UTM_TEMPLATES.map((tpl) => {
            const isCopied = copiedId === tpl.id;
            return (
              <div
                key={tpl.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#EFE5FC] bg-[#FAF7FF] p-4"
              >
                <div>
                  <h3 className="text-sm font-black text-[#40105F]">
                    {tpl.title}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-[#675575]">
                    {tpl.description}
                  </p>
                  <p
                    dir="ltr"
                    className="mt-2 truncate rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-mono text-[#5A1CA8]"
                  >
                    {tpl.url}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(tpl.id, tpl.url)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#6324C5] px-3 py-2 text-xs font-extrabold text-white transition-colors hover:bg-[#541CA9]"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>تم نسخ الرابط</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>نسخ رابط الحملة</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
