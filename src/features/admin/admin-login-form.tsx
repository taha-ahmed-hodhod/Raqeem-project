"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { adminSignInAction } from "@/features/admin/actions";

export interface AdminLoginCopy {
  emailLabel: string;
  passwordLabel: string;
  showPassword: string;
  hidePassword: string;
  submitButton: string;
  submittingButton: string;
  defaultError: string;
  networkError: string;
}

const DEFAULT_AR_COPY: AdminLoginCopy = {
  emailLabel: "البريد الإلكتروني",
  passwordLabel: "كلمة المرور",
  showPassword: "إظهار كلمة المرور",
  hidePassword: "إخفاء كلمة المرور",
  submitButton: "الدخول إلى لوحة التحكم",
  submittingButton: "جارٍ تسجيل الدخول…",
  defaultError: "تعذّر تسجيل الدخول. راجع البريد الإلكتروني وكلمة المرور.",
  networkError: "تعذّر الاتصال الآن. يرجى المحاولة مرة أخرى.",
};

interface AdminLoginFormProps {
  customSignInHandler?: typeof adminSignInAction;
  copy?: AdminLoginCopy;
  nextPath?: string;
}

export function AdminLoginForm({
  customSignInHandler,
  copy = DEFAULT_AR_COPY,
  nextPath = "/admin",
}: AdminLoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isLoading) return;

    setErrorMsg(null);
    setIsLoading(true);

    try {
      const fd = new FormData();
      fd.set("email", email);
      fd.set("password", password);

      const handler = customSignInHandler ?? adminSignInAction;
      const res = await handler(fd);

      if (!res.ok) {
        setErrorMsg(res.error || copy.defaultError);
        setIsLoading(false);
        return;
      }

      const target =
        nextPath &&
        nextPath.startsWith("/admin") &&
        !nextPath.startsWith("//") &&
        !nextPath.startsWith("/admin/login")
          ? nextPath
          : "/admin";
      router.replace(target);
      router.refresh();
    } catch {
      setErrorMsg(copy.networkError);
      setIsLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-5"
      noValidate
    >
      {errorMsg && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2.5 rounded-[14px] border border-[#D92D4B]/35 bg-[#FFF5F7] px-4 py-3.5 text-sm leading-relaxed font-bold text-[#B4233C]"
        >
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Email Field */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="admin-email"
          className="text-start text-[15px] font-extrabold text-[#4B127A]"
        >
          {copy.emailLabel}
        </label>
        <div className="relative flex items-center">
          <Mail
            className="pointer-events-none absolute right-4 h-5 w-5 text-[#5D298D]"
            aria-hidden="true"
          />
          <input
            id="admin-email"
            name="email"
            type="email"
            dir="ltr"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            className="h-[52px] w-full rounded-[14px] border border-[#E5D5F7] bg-white pl-4 pr-12 text-left text-[15.5px] font-semibold text-[#2B1447] shadow-[0_3px_12px_-4px_rgba(91,19,128,0.12)] transition-all placeholder:text-[#9A8BB0] focus:border-[#6324C5] focus:ring-3 focus:ring-[#6324C5]/25 focus:outline-none disabled:opacity-65"
          />
        </div>
      </div>

      {/* Password Field */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="admin-password"
          className="text-start text-[15px] font-extrabold text-[#4B127A]"
        >
          {copy.passwordLabel}
        </label>
        <div className="relative flex items-center">
          <Lock
            className="pointer-events-none absolute right-4 h-5 w-5 text-[#5D298D]"
            aria-hidden="true"
          />
          <input
            id="admin-password"
            name="password"
            type={showPassword ? "text" : "password"}
            dir="ltr"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={isLoading}
            className="h-[52px] w-full rounded-[14px] border border-[#E5D5F7] bg-white pl-12 pr-12 text-left text-[15.5px] font-semibold text-[#2B1447] shadow-[0_3px_12px_-4px_rgba(91,19,128,0.12)] transition-all placeholder:text-[#9A8BB0] focus:border-[#6324C5] focus:ring-3 focus:ring-[#6324C5]/25 focus:outline-none disabled:opacity-65"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? copy.hidePassword : copy.showPassword}
            aria-pressed={showPassword}
            className="absolute left-1.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl text-[#5D298D] transition-colors hover:bg-[#F3EAFF] hover:text-[#43158C] focus-visible:ring-2 focus-visible:ring-[#6324C5] focus-visible:outline-none"
          >
            {showPassword ? (
              <EyeOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Eye className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isLoading}
        className="relative mt-2 flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[14px] bg-[#57127D] px-6 py-3 text-[16.5px] font-extrabold text-white shadow-[0_12px_26px_-8px_rgba(87,18,125,0.45)] transition-all hover:bg-[#490D6A] active:scale-[0.99] focus-visible:ring-3 focus-visible:ring-[#6324C5]/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#F2E4FE] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-75"
      >
        {isLoading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            <span>{copy.submittingButton}</span>
          </>
        ) : (
          <>
            <span>{copy.submitButton}</span>
            <ArrowLeft
              className="absolute left-5 h-5 w-5 shrink-0"
              aria-hidden="true"
            />
          </>
        )}
      </button>
    </form>
  );
}
