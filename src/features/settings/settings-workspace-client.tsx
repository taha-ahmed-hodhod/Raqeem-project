"use client";

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  Home,
  Images,
  Info,
  Loader2,
  Lock,
  Mail,
  Megaphone,
  MessageSquareHeart,
  Phone,
  RotateCcw,
  Save,
  Share2,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  User,
  X,
} from "lucide-react";
import { useToast } from "@/components/shared/toast-provider";
import { uploadPublicSiteMediaAction } from "@/features/admin/media-actions";
import {
  changeAdminPasswordAction,
  saveContactAndHoursAction,
  toggleSiteSectionVisibilityAction,
  updateAdminProfileAction,
} from "@/features/settings/actions";
import {
  SITE_SECTION_CONTROLS,
  type ControllableSectionKey,
  type HomeSectionVisibility,
  type SectionControlMeta,
} from "@/features/settings/section-visibility";

const DEFAULT_AVATAR = "/images/review-avatar-boy-glasses.png";
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const ALLOWED_AVATAR_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export interface SettingsWorkspaceClientProps {
  initialProfile: {
    displayName: string;
    avatarUrl: string;
    loginEmail: string;
  };
  initialContact: {
    whatsappNumber: string;
    phoneNumber: string;
    email: string;
    workingHoursAr: string;
    workingHoursEn: string;
  };
  initialSections: HomeSectionVisibility & {
    announcementBar: boolean;
    posterPopup: boolean;
  };
}

function evaluatePasswordStrength(pw: string): {
  level: 0 | 1 | 2 | 3;
  label: string;
  barClass: string;
} {
  if (!pw) return { level: 0, label: "", barClass: "bg-[#E8E1F2]" };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Za-z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (pw.length >= 12 || /[^A-Za-z0-9]/.test(pw)) score += 1;

  if (score <= 1) {
    return { level: 1, label: "ضعيفة", barClass: "bg-[#D92D4B]" };
  }
  if (score === 2) {
    return { level: 2, label: "متوسطة", barClass: "bg-[#F59E0B]" };
  }
  return { level: 3, label: "قوية", barClass: "bg-[#16875D]" };
}

function getSectionIcon(key: ControllableSectionKey) {
  switch (key) {
    case "announcementBar":
      return Megaphone;
    case "posterPopup":
      return Sparkles;
    case "hero":
      return Home;
    case "benefits":
      return BookOpen;
    case "featuredWorks":
      return Images;
    case "packages":
      return Tag;
    case "reviews":
      return MessageSquareHeart;
    case "orderForm":
      return ClipboardList;
    case "socialFollow":
      return Share2;
  }
}

export function SettingsWorkspaceClient({
  initialProfile,
  initialContact,
  initialSections,
}: SettingsWorkspaceClientProps) {
  const { showToast } = useToast();

  // ================= 1. Account Profile State =================
  const [savedProfile, setSavedProfile] = useState({
    displayName: initialProfile.displayName,
    avatarUrl: initialProfile.avatarUrl,
  });
  const [displayName, setDisplayName] = useState(initialProfile.displayName);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const isProfileDirty = displayName.trim() !== savedProfile.displayName.trim();

  // Avatar Modal State
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [stagedAvatarFile, setStagedAvatarFile] = useState<File | null>(null);
  const [avatarLocalPreview, setAvatarLocalPreview] = useState<string | null>(
    null,
  );
  const [avatarProgress, setAvatarProgress] = useState(0);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (avatarLocalPreview) {
        URL.revokeObjectURL(avatarLocalPreview);
      }
    };
  }, [avatarLocalPreview]);

  function broadcastProfileUpdate(nextName: string, nextAvatar: string) {
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("raqeem:admin-profile-updated", {
          detail: { displayName: nextName, avatarUrl: nextAvatar },
        }),
      );
    }
  }

  function closeAvatarModal() {
    if (avatarBusy) return;
    if (avatarLocalPreview) URL.revokeObjectURL(avatarLocalPreview);
    setAvatarLocalPreview(null);
    setStagedAvatarFile(null);
    setAvatarProgress(0);
    setAvatarError(null);
    if (avatarFileRef.current) avatarFileRef.current.value = "";
    setAvatarModalOpen(false);
  }

  function handleAvatarFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarError(null);

    if (!ALLOWED_AVATAR_TYPES.has(file.type)) {
      setAvatarError("صيغة الملف غير مدعومة. يرجى اختيار صورة JPG أو PNG أو WebP.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميجابايت).");
      e.target.value = "";
      return;
    }

    if (avatarLocalPreview) URL.revokeObjectURL(avatarLocalPreview);
    setStagedAvatarFile(file);
    setAvatarLocalPreview(URL.createObjectURL(file));
  }

  async function handleSaveNewAvatar() {
    if (!stagedAvatarFile || avatarBusy) return;
    setAvatarBusy(true);
    setAvatarError(null);
    setAvatarProgress(25);

    const timer = setInterval(() => {
      setAvatarProgress((prev) => (prev < 82 ? prev + 14 : prev));
    }, 160);

    try {
      const fd = new FormData();
      fd.append("file", stagedAvatarFile);
      fd.append("folder", "avatar");

      const uploadRes = await uploadPublicSiteMediaAction(fd);
      if (!uploadRes.ok) {
        clearInterval(timer);
        setAvatarProgress(0);
        setAvatarError(uploadRes.error);
        setAvatarBusy(false);
        return;
      }

      setAvatarProgress(90);
      const cacheBustedUrl = `${uploadRes.publicUrl}?v=${Date.now()}`;
      const saveRes = await updateAdminProfileAction({
        displayName: savedProfile.displayName,
        avatarUrl: cacheBustedUrl,
      });
      clearInterval(timer);

      if (!saveRes.ok || !saveRes.avatarUrl) {
        setAvatarProgress(0);
        setAvatarError(
          saveRes.error ?? "تعذر حفظ الصورة الشخصية، حاول مرة أخرى.",
        );
        setAvatarBusy(false);
        return;
      }

      setAvatarProgress(100);
      setSavedProfile((prev) => ({ ...prev, avatarUrl: saveRes.avatarUrl! }));
      broadcastProfileUpdate(savedProfile.displayName, saveRes.avatarUrl);
      showToast({
        title: "تم تحديث الصورة الشخصية بنجاح",
        variant: "success",
      });
      setAvatarBusy(false);
      closeAvatarModal();
    } catch {
      clearInterval(timer);
      setAvatarProgress(0);
      setAvatarError("حدث خطأ أثناء رفع الصورة. حاول مرة أخرى.");
      setAvatarBusy(false);
    }
  }

  async function handleRestoreDefaultAvatar() {
    if (avatarBusy) return;
    setAvatarBusy(true);
    setAvatarError(null);
    try {
      const res = await updateAdminProfileAction({
        displayName: savedProfile.displayName,
        avatarUrl: DEFAULT_AVATAR,
      });
      if (!res.ok) {
        setAvatarError(res.error ?? "تعذر استعادة الصورة الافتراضية.");
        setAvatarBusy(false);
        return;
      }
      setSavedProfile((prev) => ({ ...prev, avatarUrl: DEFAULT_AVATAR }));
      broadcastProfileUpdate(savedProfile.displayName, DEFAULT_AVATAR);
      showToast({
        title: "تمت استعادة الصورة الافتراضية بنجاح",
        variant: "success",
      });
      setAvatarBusy(false);
      closeAvatarModal();
    } catch {
      setAvatarError("حدث خطأ أثناء استعادة الصورة الافتراضية.");
      setAvatarBusy(false);
    }
  }

  async function handleSaveDisplayName(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingProfile || !isProfileDirty) return;
    setProfileError(null);

    if (displayName.trim().length < 2) {
      setProfileError("يرجى إدخال اسم صحيح (حرفين على الأقل).");
      return;
    }

    setSavingProfile(true);
    try {
      const res = await updateAdminProfileAction({
        displayName: displayName.trim(),
        avatarUrl: savedProfile.avatarUrl,
      });
      if (!res.ok || !res.displayName) {
        const msg = res.error ?? "تعذر حفظ التعديلات، حاول مرة أخرى.";
        setProfileError(msg);
        showToast({ title: msg, variant: "error" });
        return;
      }
      setSavedProfile((prev) => ({ ...prev, displayName: res.displayName! }));
      setDisplayName(res.displayName);
      broadcastProfileUpdate(res.displayName, savedProfile.avatarUrl);
      showToast({
        title: "تم تحديث بيانات الحساب بنجاح",
        variant: "success",
      });
    } catch {
      const msg = "تعذر حفظ التعديلات، حاول مرة أخرى.";
      setProfileError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setSavingProfile(false);
    }
  }

  // ================= 2. Change Password Modal State =================
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrPw, setShowCurrPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfPw, setShowConfPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);

  const pwStrength = evaluatePasswordStrength(newPassword);

  function closePasswordModal() {
    if (savingPw) return;
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowCurrPw(false);
    setShowNewPw(false);
    setShowConfPw(false);
    setPwError(null);
    setPwModalOpen(false);
  }

  async function handleChangePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingPw) return;
    setPwError(null);

    if (!currentPassword) {
      setPwError("يرجى إدخال كلمة المرور الحالية.");
      return;
    }
    if (newPassword.length < 8) {
      setPwError("يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.");
      return;
    }
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPwError("يجب أن تحتوي كلمة المرور الجديدة على حروف وأرقام.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("تأكيد كلمة المرور الجديدة غير مطابق.");
      return;
    }

    setSavingPw(true);
    try {
      const res = await changeAdminPasswordAction({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      if (!res.ok) {
        setPwError(res.error ?? "تعذر تغيير كلمة المرور، حاول مرة أخرى.");
        setSavingPw(false);
        return;
      }

      showToast({
        title: "تم تغيير كلمة المرور بنجاح.",
        variant: "success",
      });
      setSavingPw(false);
      closePasswordModal();
    } catch {
      setPwError("تعذر تغيير كلمة المرور حاليًا، حاول مرة أخرى.");
      setSavingPw(false);
    }
  }

  // ================= 3. Contact & Working Hours State =================
  const [savedContact, setSavedContact] = useState(initialContact);
  const [whatsappNumber, setWhatsappNumber] = useState(
    initialContact.whatsappNumber,
  );
  const [phoneNumber, setPhoneNumber] = useState(initialContact.phoneNumber);
  const [contactEmail, setContactEmail] = useState(initialContact.email);
  const [workingHoursAr, setWorkingHoursAr] = useState(
    initialContact.workingHoursAr,
  );
  const [workingHoursEn, setWorkingHoursEn] = useState(
    initialContact.workingHoursEn,
  );
  const [savingContact, setSavingContact] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);

  const isContactDirty =
    whatsappNumber.trim() !== savedContact.whatsappNumber.trim() ||
    phoneNumber.trim() !== savedContact.phoneNumber.trim() ||
    contactEmail.trim() !== savedContact.email.trim() ||
    workingHoursAr.trim() !== savedContact.workingHoursAr.trim() ||
    workingHoursEn.trim() !== savedContact.workingHoursEn.trim();

  async function handleSaveContact(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (savingContact || !isContactDirty) return;
    setContactError(null);

    if (whatsappNumber.trim() && whatsappNumber.replace(/\D/g, "").length < 10) {
      setContactError("يرجى إدخال رقم واتساب صحيح.");
      return;
    }
    if (phoneNumber.trim() && phoneNumber.replace(/\D/g, "").length < 10) {
      setContactError("يرجى إدخال رقم هاتف صحيح.");
      return;
    }
    if (
      contactEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())
    ) {
      setContactError("يرجى إدخال بريد إلكتروني رسمي صحيح.");
      return;
    }

    setSavingContact(true);
    try {
      const fd = new FormData();
      fd.set("whatsappNumber", whatsappNumber.trim());
      fd.set("phoneNumber", phoneNumber.trim());
      fd.set("email", contactEmail.trim());
      fd.set("workingHoursAr", workingHoursAr.trim());
      fd.set("workingHoursEn", workingHoursEn.trim());

      const res = await saveContactAndHoursAction(fd);
      if (!res.ok) {
        const msg = res.error ?? "تعذر حفظ التعديلات، حاول مرة أخرى.";
        setContactError(msg);
        showToast({ title: msg, variant: "error" });
        return;
      }

      const nextSaved = {
        whatsappNumber: whatsappNumber.trim(),
        phoneNumber: phoneNumber.trim(),
        email: contactEmail.trim(),
        workingHoursAr: workingHoursAr.trim(),
        workingHoursEn: workingHoursEn.trim(),
      };
      setSavedContact(nextSaved);
      showToast({
        title: "تم حفظ إعدادات التواصل ومواعيد العمل بنجاح",
        variant: "success",
      });
    } catch {
      const msg = "تعذر حفظ التعديلات، حاول مرة أخرى.";
      setContactError(msg);
      showToast({ title: msg, variant: "error" });
    } finally {
      setSavingContact(false);
    }
  }

  // ================= 4. Real-Time Section Visibility Toggles =================
  const [sections, setSections] = useState(initialSections);
  const [busySection, setBusySection] = useState<ControllableSectionKey | null>(
    null,
  );
  const [pendingConfirmHide, setPendingConfirmHide] =
    useState<SectionControlMeta | null>(null);

  async function commitSectionToggle(
    meta: SectionControlMeta,
    nextVisible: boolean,
  ) {
    const prevVisible = sections[meta.key];
    setSections((prev) => ({ ...prev, [meta.key]: nextVisible }));
    setBusySection(meta.key);

    try {
      const res = await toggleSiteSectionVisibilityAction(meta.key, nextVisible);
      if (!res.ok) {
        setSections((prev) => ({ ...prev, [meta.key]: prevVisible }));
        showToast({
          title: res.error ?? "تعذر تحديث حالة القسم، حاول مرة أخرى.",
          variant: "error",
        });
        return;
      }

      showToast({
        title: nextVisible
          ? `تم إظهار قسم ${meta.labelAr}.`
          : `تم إخفاء قسم ${meta.labelAr} من الموقع.`,
        variant: "success",
      });
    } catch {
      setSections((prev) => ({ ...prev, [meta.key]: prevVisible }));
      showToast({
        title: "تعذر تحديث حالة القسم، حاول مرة أخرى.",
        variant: "error",
      });
    } finally {
      setBusySection(null);
      setPendingConfirmHide(null);
    }
  }

  function handleSectionToggleClick(meta: SectionControlMeta) {
    if (busySection) return;
    const nextVisible = !sections[meta.key];
    if (!nextVisible && meta.requiresConfirmOnHide) {
      setPendingConfirmHide(meta);
      return;
    }
    void commitSectionToggle(meta, nextVisible);
  }

  const homeControls = SITE_SECTION_CONTROLS.filter((c) => c.group === "home");
  const promoControls = SITE_SECTION_CONTROLS.filter(
    (c) => c.group === "promo",
  );

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* ================= RIGHT COLUMN (7 cols): Account + Contact + Working Hours ================= */}
        <div className="flex flex-col gap-6 xl:col-span-7">
          {/* Card 1: Account Settings */}
          <form
            onSubmit={handleSaveDisplayName}
            noValidate
            aria-labelledby="settings-account-heading"
            className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-6"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F2ECF9] pb-4">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
                  <User className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="settings-account-heading"
                    className="text-lg font-black text-[#241747]"
                  >
                    بيانات الحساب
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#625B75]">
                    تحديث معلومات حساب المسؤول وصورته الشخصية.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isProfileDirty && (
                  <span className="inline-flex items-center rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-extrabold text-[#B76B00]">
                    تعديلات غير محفوظة
                  </span>
                )}
                <span className="inline-flex items-center gap-1 rounded-full border border-[#CBEAD9] bg-[#EEFBF3] px-3 py-1 text-xs font-extrabold text-[#16875D]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>حساب المسؤول معتمد</span>
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-[minmax(0,1fr)_136px]">
              {/* Account Fields */}
              <div className="flex flex-col gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-display-name"
                    className="block text-xs font-extrabold text-[#241747]"
                  >
                    اسم المسؤول
                  </label>
                  <input
                    id="admin-display-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      if (profileError) setProfileError(null);
                    }}
                    className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 px-4 text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-login-email"
                    className="block text-xs font-extrabold text-[#241747]"
                  >
                    البريد الإلكتروني لتسجيل الدخول
                  </label>
                  <input
                    id="admin-login-email"
                    type="email"
                    dir="ltr"
                    readOnly
                    value={initialProfile.loginEmail}
                    className="h-12 w-full cursor-not-allowed rounded-2xl border border-[#ECE4F8] bg-[#F4F0FA] px-4 text-left text-sm font-bold text-[#625B75]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={savingProfile || !isProfileDirty}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(99,36,197,0.22)] transition hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingProfile ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    <span>حفظ بيانات الحساب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPwModalOpen(true)}
                    className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#DCD0F2] bg-[#FAF7FF] px-4 py-2.5 text-sm font-extrabold text-[#6324C5] transition hover:bg-[#F3EAFF]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>تغيير كلمة المرور</span>
                  </button>
                </div>
              </div>

              {/* Circular Avatar + Camera Button */}
              <div className="flex flex-col items-center gap-2">
                <div className="relative">
                  <div className="h-28 w-28 overflow-hidden rounded-full border-4 border-[#F3EAFF] bg-[#FAF7FF] shadow-md">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={savedProfile.avatarUrl}
                      alt={savedProfile.displayName}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAvatarModalOpen(true)}
                    aria-label="تغيير الصورة الشخصية"
                    title="تغيير الصورة الشخصية"
                    className="absolute right-0 bottom-0 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#6324C5] text-white shadow-md transition hover:scale-105 hover:bg-[#541CA9]"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  className="cursor-pointer text-xs font-extrabold text-[#6324C5] hover:underline"
                >
                  تغيير الصورة
                </button>
              </div>
            </div>

            {profileError && (
              <p
                role="alert"
                className="mt-4 rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-4 py-2.5 text-xs font-extrabold text-[#D92D4B]"
              >
                {profileError}
              </p>
            )}
          </form>

          {/* Card 2 + Card 3: Contact Info & Working Hours (Single Form) */}
          <form onSubmit={handleSaveContact} noValidate className="flex flex-col gap-6">
            {/* Card 2: Public Contact Info */}
            <section
              aria-labelledby="settings-contact-heading"
              className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F2ECF9] pb-4">
                <div className="flex items-start gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
                    <Phone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2
                      id="settings-contact-heading"
                      className="text-lg font-black text-[#241747]"
                    >
                      معلومات التواصل
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-[#625B75]">
                      بيانات التواصل التي تظهر للزوار في الموقع.
                    </p>
                  </div>
                </div>

                {isContactDirty && (
                  <span className="inline-flex items-center rounded-full border border-[#F6D58E] bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-extrabold text-[#B76B00]">
                    تعديلات غير محفوظة
                  </span>
                )}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-whatsapp"
                    className="block text-xs font-extrabold text-[#241747]"
                  >
                    رقم واتساب خدمة العملاء
                  </label>
                  <input
                    id="settings-whatsapp"
                    name="whatsappNumber"
                    type="tel"
                    dir="ltr"
                    value={whatsappNumber}
                    onChange={(e) => {
                      setWhatsappNumber(e.target.value);
                      if (contactError) setContactError(null);
                    }}
                    placeholder="01038639918"
                    className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 px-4 text-left text-sm font-bold text-[#241747] tabular-nums transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-phone"
                    className="block text-xs font-extrabold text-[#241747]"
                  >
                    رقم الهاتف للاتصال
                  </label>
                  <input
                    id="settings-phone"
                    name="phoneNumber"
                    type="tel"
                    dir="ltr"
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      if (contactError) setContactError(null);
                    }}
                    placeholder="01038639918"
                    className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 px-4 text-left text-sm font-bold text-[#241747] tabular-nums transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="settings-public-email"
                    className="flex items-center gap-1.5 text-xs font-extrabold text-[#241747]"
                  >
                    <Mail className="h-3.5 w-3.5 text-[#6324C5]" aria-hidden="true" />
                    <span>البريد الإلكتروني الرسمي للموقع</span>
                  </label>
                  <input
                    id="settings-public-email"
                    name="email"
                    type="email"
                    dir="ltr"
                    value={contactEmail}
                    onChange={(e) => {
                      setContactEmail(e.target.value);
                      if (contactError) setContactError(null);
                    }}
                    placeholder="hello@raqeem.eg"
                    className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 px-4 text-left text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                  />
                </div>
              </div>
            </section>

            {/* Card 3: Working Hours */}
            <section
              aria-labelledby="settings-hours-heading"
              className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-6"
            >
              <div className="flex items-start gap-3 border-b border-[#F2ECF9] pb-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
                  <CalendarClock className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="settings-hours-heading"
                    className="text-lg font-black text-[#241747]"
                  >
                    مواعيد العمل
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-[#625B75]">
                    تحديد مواعيد استقبال الطلبات والاستفسارات.
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-hours-ar"
                    className="block text-xs font-extrabold text-[#241747]"
                  >
                    مواعيد العمل بالعربية
                  </label>
                  <input
                    id="settings-hours-ar"
                    name="workingHoursAr"
                    type="text"
                    dir="rtl"
                    value={workingHoursAr}
                    onChange={(e) => setWorkingHoursAr(e.target.value)}
                    className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 px-4 text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="settings-hours-en"
                    className="block text-xs font-extrabold text-[#241747]"
                  >
                    مواعيد العمل بالإنجليزية
                  </label>
                  <input
                    id="settings-hours-en"
                    name="workingHoursEn"
                    type="text"
                    dir="ltr"
                    value={workingHoursEn}
                    onChange={(e) => setWorkingHoursEn(e.target.value)}
                    className="h-12 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 px-4 text-left text-sm font-bold text-[#241747] transition focus:border-[#6324C5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#6324C5]/15"
                  />
                </div>
              </div>

              {contactError && (
                <p
                  role="alert"
                  className="mt-4 rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-4 py-2.5 text-xs font-extrabold text-[#D92D4B]"
                >
                  {contactError}
                </p>
              )}

              <div className="mt-5 flex justify-end border-t border-[#F2ECF9] pt-4">
                <button
                  type="submit"
                  disabled={savingContact || !isContactDirty}
                  className="inline-flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#6324C5] px-6 py-2.5 text-sm font-extrabold text-white shadow-[0_8px_18px_rgba(99,36,197,0.22)] transition hover:bg-[#541CA9] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {savingContact ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                  <span>حفظ إعدادات التواصل ومواعيد العمل</span>
                </button>
              </div>
            </section>
          </form>
        </div>

        {/* ================= LEFT COLUMN (5 cols): Real-Time Section Visibility ================= */}
        <aside
          aria-labelledby="settings-sections-heading"
          className="rounded-[28px] border border-[#E8E1F2] bg-white p-5 shadow-[0_8px_28px_rgba(99,36,197,0.06)] sm:p-6 xl:sticky xl:top-24 xl:col-span-5"
        >
          <div className="flex items-start gap-3 border-b border-[#F2ECF9] pb-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F3EAFF] text-[#6324C5]">
              <Eye className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="settings-sections-heading"
                className="text-lg font-black text-[#241747]"
              >
                إظهار أو إخفاء أقسام الموقع
              </h2>
              <p className="mt-0.5 text-xs font-medium text-[#625B75]">
                تحكم في الأقسام التي تظهر للزوار في الموقع دون الحاجة إلى تعديل
                الكود.
              </p>
            </div>
          </div>

          {/* Group 1: Homepage Sections */}
          <div className="mt-4 space-y-2.5">
            <p className="text-[11px] font-black tracking-wide text-[#7A6F94]">
              أقسام الصفحة الرئيسية
            </p>
            {homeControls.map((meta) => {
              const Icon = getSectionIcon(meta.key);
              const isVisible = sections[meta.key];
              const isBusy = busySection === meta.key;
              return (
                <div
                  key={meta.key}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#EFE9F9] bg-[#FAF7FF] px-3.5 py-3 transition hover:border-[#DCD0F2]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#6324C5] shadow-2xs">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="truncate text-xs font-extrabold text-[#241747] sm:text-sm">
                      {meta.labelAr}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        isVisible
                          ? "bg-[#EEFBF3] text-[#16875D]"
                          : "bg-[#EFEBF5] text-[#625B75]"
                      }`}
                    >
                      {isVisible ? "ظاهر" : "مخفي"}
                    </span>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isVisible}
                      aria-label={`${isVisible ? "إخفاء" : "إظهار"} ${meta.labelAr}`}
                      disabled={Boolean(busySection)}
                      onClick={() => handleSectionToggleClick(meta)}
                      dir="ltr"
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#6324C5]/30 disabled:cursor-wait disabled:opacity-70 ${
                        isVisible ? "bg-[#6324C5]" : "bg-[#D4CCE3]"
                      }`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          isVisible ? "translate-x-5" : "translate-x-0"
                        }`}
                      >
                        {isBusy && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6324C5]" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Group 2: Shared Promotional Elements */}
          <div className="mt-5 space-y-2.5">
            <p className="text-[11px] font-black tracking-wide text-[#7A6F94]">
              العناصر الترويجية (متزامنة مع CMS والبوستر)
            </p>
            {promoControls.map((meta) => {
              const Icon = getSectionIcon(meta.key);
              const isVisible = sections[meta.key];
              const isBusy = busySection === meta.key;
              return (
                <div
                  key={meta.key}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[#EFE9F9] bg-[#FAF7FF] px-3.5 py-3 transition hover:border-[#DCD0F2]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white text-[#6324C5] shadow-2xs">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="truncate text-xs font-extrabold text-[#241747] sm:text-sm">
                      {meta.labelAr}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        isVisible
                          ? "bg-[#EEFBF3] text-[#16875D]"
                          : "bg-[#EFEBF5] text-[#625B75]"
                      }`}
                    >
                      {isVisible ? "ظاهر" : "مخفي"}
                    </span>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={isVisible}
                      aria-label={`${isVisible ? "إخفاء" : "إظهار"} ${meta.labelAr}`}
                      disabled={Boolean(busySection)}
                      onClick={() => handleSectionToggleClick(meta)}
                      dir="ltr"
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full p-0.5 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#6324C5]/30 disabled:cursor-wait disabled:opacity-70 ${
                        isVisible ? "bg-[#6324C5]" : "bg-[#D4CCE3]"
                      }`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          isVisible ? "translate-x-5" : "translate-x-0"
                        }`}
                      >
                        {isBusy && (
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6324C5]" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-[#E4D7FA] bg-[#F6F0FF] p-3.5 text-xs leading-relaxed font-bold text-[#4B2C71]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#6324C5]" aria-hidden="true" />
            <p>
              يمكنك تفعيل أو إخفاء أي قسم، وسيتم تطبيق التغييرات فورًا على الموقع
              دون الحاجة لإعادة تحميل الصفحة أو حذف أي بيانات.
            </p>
          </div>
        </aside>
      </div>

      {/* ================= Modal 1: Avatar Upload & Preview ================= */}
      {avatarModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="avatar-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180E30]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E8E1F2] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3
                id="avatar-modal-title"
                className="text-lg font-black text-[#241747]"
              >
                تغيير الصورة الشخصية
              </h3>
              <button
                type="button"
                onClick={closeAvatarModal}
                aria-label="إغلاق"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E8E1F2] bg-[#FAF7FF] text-[#625B75]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col items-center gap-4">
              <div className="h-32 w-32 overflow-hidden rounded-full border-4 border-[#F3EAFF] bg-[#FAF7FF] shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={avatarLocalPreview || savedProfile.avatarUrl}
                  alt="معاينة الصورة الشخصية"
                  className="h-full w-full object-cover"
                />
              </div>

              <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-2xl border border-[#DCD0F2] bg-[#FAF7FF] px-4 py-2 text-xs font-extrabold text-[#6324C5] hover:bg-[#F3EAFF]">
                <Upload className="h-4 w-4" />
                <span>اختيار صورة جديدة (JPG / PNG / WebP)</span>
                <input
                  ref={avatarFileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarFileSelect}
                  disabled={avatarBusy}
                  className="hidden"
                />
              </label>

              {avatarBusy && avatarProgress > 0 && (
                <div className="w-full space-y-1">
                  <div className="flex justify-between text-[11px] font-extrabold text-[#6324C5]">
                    <span>جارٍ رفع وحفظ الصورة...</span>
                    <span dir="ltr">{avatarProgress}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFE6FF]">
                    <div
                      className="h-full rounded-full bg-[#6324C5] transition-all duration-200"
                      style={{ width: `${avatarProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {avatarError && (
                <p
                  role="alert"
                  className="w-full rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-3.5 py-2 text-center text-xs font-extrabold text-[#D92D4B]"
                >
                  {avatarError}
                </p>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#F2ECF9] pt-4">
              <button
                type="button"
                disabled={avatarBusy || savedProfile.avatarUrl === DEFAULT_AVATAR}
                onClick={handleRestoreDefaultAvatar}
                className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E8E1F2] bg-white px-3 py-2 text-xs font-bold text-[#625B75] hover:bg-[#FAF7FF] disabled:opacity-45"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>استعادة الافتراضية</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={closeAvatarModal}
                  className="inline-flex min-h-[40px] cursor-pointer items-center rounded-xl border border-[#E8E1F2] bg-white px-4 py-2 text-xs font-bold text-[#625B75]"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  disabled={avatarBusy || !stagedAvatarFile}
                  onClick={handleSaveNewAvatar}
                  className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-[#6324C5] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#541CA9] disabled:opacity-50"
                >
                  {avatarBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>حفظ الصورة</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= Modal 2: Change Password Dialog ================= */}
      {pwModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-password-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#180E30]/60 p-4 backdrop-blur-sm"
        >
          <form
            onSubmit={handleChangePassword}
            noValidate
            className="my-auto w-full max-w-md rounded-3xl border border-[#E8E1F2] bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3
                  id="change-password-dialog-title"
                  className="text-lg font-black text-[#241747]"
                >
                  تغيير كلمة المرور
                </h3>
                <p className="mt-0.5 text-xs font-medium text-[#625B75]">
                  اختر كلمة مرور قوية لحماية حسابك.
                </p>
              </div>
              <button
                type="button"
                onClick={closePasswordModal}
                aria-label="إغلاق"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#E8E1F2] bg-[#FAF7FF] text-[#625B75]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-4">
              {/* Current Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pw-current"
                  className="block text-xs font-extrabold text-[#241747]"
                >
                  كلمة المرور الحالية
                </label>
                <div className="relative flex items-center">
                  <input
                    id="pw-current"
                    type={showCurrPw ? "text" : "password"}
                    dir="ltr"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (pwError) setPwError(null);
                    }}
                    className="h-11 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pr-4 pl-11 text-left text-sm font-bold text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrPw((v) => !v)}
                    aria-label="إظهار أو إخفاء كلمة المرور الحالية"
                    className="absolute left-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#625B75] hover:bg-[#F3EAFF]"
                  >
                    {showCurrPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pw-new"
                  className="block text-xs font-extrabold text-[#241747]"
                >
                  كلمة المرور الجديدة
                </label>
                <div className="relative flex items-center">
                  <input
                    id="pw-new"
                    type={showNewPw ? "text" : "password"}
                    dir="ltr"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (pwError) setPwError(null);
                    }}
                    className="h-11 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pr-4 pl-11 text-left text-sm font-bold text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label="إظهار أو إخفاء كلمة المرور الجديدة"
                    className="absolute left-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#625B75] hover:bg-[#F3EAFF]"
                  >
                    {showNewPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {newPassword.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-[11px] font-bold text-[#625B75]">
                      <span>قوة كلمة المرور:</span>
                      <span>{pwStrength.label}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[1, 2, 3].map((step) => (
                        <div
                          key={step}
                          className={`h-1.5 rounded-full transition-colors ${
                            pwStrength.level >= step
                              ? pwStrength.barClass
                              : "bg-[#EAE2F5]"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm New Password */}
              <div className="space-y-1.5">
                <label
                  htmlFor="pw-confirm"
                  className="block text-xs font-extrabold text-[#241747]"
                >
                  تأكيد كلمة المرور الجديدة
                </label>
                <div className="relative flex items-center">
                  <input
                    id="pw-confirm"
                    type={showConfPw ? "text" : "password"}
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (pwError) setPwError(null);
                    }}
                    className="h-11 w-full rounded-2xl border border-[#E4DBF2] bg-[#FAF7FF]/80 pr-4 pl-11 text-left text-sm font-bold text-[#241747] focus:border-[#6324C5] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfPw((v) => !v)}
                    aria-label="إظهار أو إخفاء تأكيد كلمة المرور"
                    className="absolute left-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#625B75] hover:bg-[#F3EAFF]"
                  >
                    {showConfPw ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {pwError && (
                <p
                  role="alert"
                  className="rounded-2xl border border-[#F8C8D2] bg-[#FFF2F5] px-3.5 py-2.5 text-xs font-extrabold text-[#D92D4B]"
                >
                  {pwError}
                </p>
              )}
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={savingPw}
                onClick={closePasswordModal}
                className="inline-flex min-h-[42px] cursor-pointer items-center rounded-2xl border border-[#E8E1F2] bg-white px-4 py-2 text-xs font-bold text-[#625B75]"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingPw}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#541CA9] disabled:opacity-60"
              >
                {savingPw ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span>حفظ كلمة المرور</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================= Modal 3: Confirmation for Hiding Critical Sections ================= */}
      {pendingConfirmHide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-hide-section-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#180E30]/60 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#E8E1F2] bg-white p-6 shadow-2xl">
            <h3
              id="confirm-hide-section-title"
              className="text-lg font-black text-[#241747]"
            >
              إخفاء قسم «{pendingConfirmHide.labelAr}»؟
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#625B75]">
              {pendingConfirmHide.confirmMessageAr}
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={Boolean(busySection)}
                onClick={() => setPendingConfirmHide(null)}
                className="inline-flex min-h-[42px] cursor-pointer items-center rounded-2xl border border-[#E8E1F2] bg-white px-4 py-2 text-xs font-bold text-[#625B75]"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={Boolean(busySection)}
                onClick={() => void commitSectionToggle(pendingConfirmHide, false)}
                className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-2xl bg-[#6324C5] px-5 py-2 text-xs font-extrabold text-white hover:bg-[#541CA9] disabled:opacity-60"
              >
                {busySection === pendingConfirmHide.key && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                <span>تأكيد الإخفاء</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
