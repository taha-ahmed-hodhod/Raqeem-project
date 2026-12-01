import Link from "next/link";
import { redirect } from "next/navigation";
import arMessages from "@/messages/ar.json";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { sanitizeAdminNextPath } from "@/lib/url";
import { AdminLoginForm } from "@/features/admin/admin-login-form";

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ next }, access] = await Promise.all([
    searchParams,
    verifyAdminAccess(),
  ]);
  const safeNext = sanitizeAdminNextPath(next);

  if (access.authorized) {
    redirect(safeNext);
  }

  const t = arMessages.adminLogin;

  return (
    <main className="relative flex min-h-dvh w-full flex-col overflow-x-clip bg-[#F2E4FE] lg:flex-row">
      {/* ================= MOBILE TOP STUDIO STRIP (< lg) ================= */}
      <div className="relative h-[154px] w-full shrink-0 overflow-hidden sm:h-[192px] lg:hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/admin-studio-art.png"
          alt={t.studioAlt}
          className="h-full w-full object-cover object-[50%_26%]"
        />
        {/* Organic Painted Bottom Edge Blending into Lavender #F2E4FE */}
        <svg
          aria-hidden="true"
          viewBox="0 0 390 36"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-8 w-full"
        >
          <path
            d="M0,18 C42,6 88,28 136,15 C184,3 232,26 286,14 C332,4 364,22 390,14 L390,36 L0,36 Z"
            fill="#F2E4FE"
          />
        </svg>
      </div>

      {/* ================= RIGHT SIDE (54% Desktop) / MAIN COLUMN (Mobile): LOGIN FORM ================= */}
      <section className="relative z-10 flex w-full flex-1 flex-col justify-center px-5 pt-4 pb-10 sm:px-8 sm:py-10 lg:w-[54%] lg:px-14 lg:py-12 xl:px-20">
        <div className="mx-auto my-auto flex w-full max-w-[520px] flex-col items-center">
          {/* Original Raqeem Logo (Light-Background Version) */}
          <Link
            href="/ar"
            className="mb-5 inline-flex items-center justify-center rounded-xl p-1 transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:outline-none sm:mb-6"
            aria-label={t.logoAlt}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/logo-raqeem.png"
              alt={t.logoAlt}
              className="h-11 w-auto object-contain sm:h-12"
            />
          </Link>

          {/* Heading + Little Hand-Drawn Sunflower Accent */}
          <div className="mb-2 flex w-full items-center justify-center gap-2.5 sm:gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/admin-login-sunflower.png"
              alt=""
              aria-hidden="true"
              className="h-9 w-auto shrink-0 select-none sm:h-12"
            />
            <h1 className="text-center text-[25px] leading-[1.28] font-black text-[#4B127A] sm:text-[34px]">
              {t.title}
            </h1>
          </div>

          {/* Subtitle */}
          <p className="mb-7 text-center text-[15px] leading-relaxed font-semibold text-[#5E4B78] sm:mb-8 sm:text-[16.5px]">
            {t.subtitle}
          </p>

          {/* Open, Frameless Login Form */}
          <AdminLoginForm
            nextPath={safeNext}
            copy={{
              emailLabel: t.emailLabel,
              passwordLabel: t.passwordLabel,
              showPassword: t.showPassword,
              hidePassword: t.hidePassword,
              submitButton: t.submitButton,
              submittingButton: t.submittingButton,
              defaultError: t.defaultError,
              networkError: t.networkError,
            }}
          />
        </div>
      </section>

      {/* ================= LEFT SIDE (46% Desktop, Flush to Left Edge): RAQEEM STUDIO SCENE ================= */}
      <aside
        aria-label={t.studioAlt}
        className="relative hidden shrink-0 lg:flex lg:w-[46%] lg:items-stretch lg:justify-end"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/images/admin-studio-art.png"
          alt={t.studioAlt}
          className="h-full min-h-dvh w-full object-cover object-left select-none"
        />
      </aside>
    </main>
  );
}
