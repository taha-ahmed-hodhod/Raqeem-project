// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const mockShowToast = vi.fn();
const mockUpdateProfile = vi.fn();
const mockChangePassword = vi.fn();
const mockSaveContact = vi.fn();
const mockToggleSection = vi.fn();

vi.mock("@/components/shared/toast-provider", () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
}));

vi.mock("@/features/admin/media-actions", () => ({
  uploadPublicSiteMediaAction: vi.fn(),
}));

vi.mock("@/features/settings/actions", () => ({
  updateAdminProfileAction: (...args: unknown[]) => mockUpdateProfile(...args),
  changeAdminPasswordAction: (...args: unknown[]) =>
    mockChangePassword(...args),
  saveContactAndHoursAction: (...args: unknown[]) => mockSaveContact(...args),
  toggleSiteSectionVisibilityAction: (...args: unknown[]) =>
    mockToggleSection(...args),
}));

import { SettingsWorkspaceClient } from "@/features/settings/settings-workspace-client";
import {
  DEFAULT_HOME_SECTION_VISIBILITY,
  normalizeHomeSectionVisibility,
} from "@/features/settings/section-visibility";

const INITIAL_PROPS = {
  initialProfile: {
    displayName: "Eng. Taha",
    avatarUrl: "/images/review-avatar-boy-glasses.png",
    loginEmail: "athar.dev23@gmail.com",
  },
  initialContact: {
    whatsappNumber: "01038639918",
    phoneNumber: "01038639918",
    email: "athar.dev23@gmail.com",
    workingHoursAr: "استقبال الطلبات يوميًا 24 ساعة",
    workingHoursEn: "Daily from 10:00 AM to 10:00 PM (Cairo Time)",
  },
  initialSections: {
    ...DEFAULT_HOME_SECTION_VISIBILITY,
    announcementBar: true,
    posterPopup: true,
  },
};

describe("SettingsWorkspaceClient (Account, Password, Contact & Section Visibility)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("removes all developer/technical jargon and fake Blog toggle, and updates admin name live without reload", async () => {
    mockUpdateProfile.mockResolvedValue({
      ok: true,
      displayName: "م. طه رقيم",
      avatarUrl: "/images/review-avatar-boy-glasses.png",
    });

    const profileEvents: Array<{ displayName?: string }> = [];
    const listener = (e: Event) => {
      profileEvents.push((e as CustomEvent<{ displayName?: string }>).detail);
    };
    window.addEventListener("raqeem:admin-profile-updated", listener);

    const { container } = render(<SettingsWorkspaceClient {...INITIAL_PROPS} />);

    // Zero technical jargon or non-existent sections
    expect(screen.queryByText(/UUID/i)).toBeNull();
    expect(screen.queryByText(/admin_account/i)).toBeNull();
    expect(screen.queryByText(/child-photos/i)).toBeNull();
    expect(screen.queryByText(/RLS/i)).toBeNull();
    expect(screen.queryByText(/المدونة/)).toBeNull();
    expect(container.querySelectorAll('input[type="checkbox"]').length).toBe(0);

    // Edit display name & save
    const nameInput = screen.getByLabelText("اسم المسؤول");
    fireEvent.change(nameInput, { target: { value: "م. طه رقيم" } });
    fireEvent.click(screen.getByRole("button", { name: "حفظ بيانات الحساب" }));

    await waitFor(() => {
      expect(mockUpdateProfile).toHaveBeenCalledWith({
        displayName: "م. طه رقيم",
        avatarUrl: "/images/review-avatar-boy-glasses.png",
      });
    });

    expect(profileEvents[0]?.displayName).toBe("م. طه رقيم");
    expect(mockShowToast).toHaveBeenCalledWith({
      title: "تم تحديث بيانات الحساب بنجاح",
      variant: "success",
    });

    window.removeEventListener("raqeem:admin-profile-updated", listener);
  });

  it("validates change password modal and calls official changeAdminPasswordAction on valid input", async () => {
    mockChangePassword.mockResolvedValue({ ok: true });

    render(<SettingsWorkspaceClient {...INITIAL_PROPS} />);

    fireEvent.click(screen.getByRole("button", { name: "تغيير كلمة المرور" }));

    fireEvent.change(screen.getByLabelText("كلمة المرور الحالية"), {
      target: { value: "OldPass123" },
    });
    fireEvent.change(screen.getByLabelText("كلمة المرور الجديدة"), {
      target: { value: "NewPass1234" },
    });
    fireEvent.change(screen.getByLabelText("تأكيد كلمة المرور الجديدة"), {
      target: { value: "Mismatch123" },
    });

    fireEvent.click(screen.getByRole("button", { name: "حفظ كلمة المرور" }));
    expect(mockChangePassword).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("غير مطابق");

    fireEvent.change(screen.getByLabelText("تأكيد كلمة المرور الجديدة"), {
      target: { value: "NewPass1234" },
    });
    fireEvent.click(screen.getByRole("button", { name: "حفظ كلمة المرور" }));

    await waitFor(() => {
      expect(mockChangePassword).toHaveBeenCalledWith({
        currentPassword: "OldPass123",
        newPassword: "NewPass1234",
        confirmPassword: "NewPass1234",
      });
    });

    expect(mockShowToast).toHaveBeenCalledWith({
      title: "تم تغيير كلمة المرور بنجاح.",
      variant: "success",
    });
  });

  it("saves section toggle immediately for Reviews, and requires confirmation before hiding Hero", async () => {
    mockToggleSection.mockImplementation(
      async (sectionKey: string, visible: boolean) => ({
        ok: true,
        sectionKey,
        visible,
      }),
    );

    render(<SettingsWorkspaceClient {...INITIAL_PROPS} />);

    // 1. Toggle Reviews OFF immediately (no confirmation required)
    const reviewsSwitch = screen.getByRole("switch", {
      name: "إخفاء آراء العملاء",
    });
    fireEvent.click(reviewsSwitch);

    await waitFor(() => {
      expect(mockToggleSection).toHaveBeenCalledWith("reviews", false);
    });
    expect(reviewsSwitch.getAttribute("aria-checked")).toBe("false");

    // 2. Toggle Hero OFF -> MUST open confirmation dialog first
    const heroSwitch = screen.getByRole("switch", {
      name: "إخفاء القسم الرئيسي (Hero)",
    });
    fireEvent.click(heroSwitch);

    expect(mockToggleSection).not.toHaveBeenCalledWith("hero", false);
    expect(screen.getByText(/إخفاء قسم «القسم الرئيسي \(Hero\)»؟/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "تأكيد الإخفاء" }));

    await waitFor(() => {
      expect(mockToggleSection).toHaveBeenCalledWith("hero", false);
    });
  });

  it("normalizes partial/empty section_visibility safely defaulting missing sections to true", () => {
    expect(normalizeHomeSectionVisibility(null)).toEqual(
      DEFAULT_HOME_SECTION_VISIBILITY,
    );
    expect(
      normalizeHomeSectionVisibility({ reviews: false, orderForm: false }),
    ).toEqual({
      ...DEFAULT_HOME_SECTION_VISIBILITY,
      reviews: false,
      orderForm: false,
    });
  });
});
