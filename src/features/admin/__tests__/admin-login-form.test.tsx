import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AdminLoginForm } from "../admin-login-form";

const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: replaceMock,
    refresh: refreshMock,
  }),
}));

describe("AdminLoginForm", () => {
  it("starts with empty fields, visible labels, LTR email input, and toggles password visibility without losing value", () => {
    render(<AdminLoginForm />);

    const emailInput = screen.getByLabelText("البريد الإلكتروني");
    const passwordInput = screen.getByLabelText("كلمة المرور");

    expect(emailInput).toHaveValue("");
    expect(emailInput).toHaveAttribute("dir", "ltr");
    expect(passwordInput).toHaveValue("");
    expect(passwordInput).toHaveAttribute("type", "password");

    // Type password and toggle eye icon
    fireEvent.change(passwordInput, { target: { value: "MySecret123!" } });
    const toggleBtn = screen.getByRole("button", { name: "إظهار كلمة المرور" });
    fireEvent.click(toggleBtn);

    expect(passwordInput).toHaveAttribute("type", "text");
    expect(passwordInput).toHaveValue("MySecret123!");
    expect(
      screen.getByRole("button", { name: "إخفاء كلمة المرور" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "إخفاء كلمة المرور" }));
    expect(passwordInput).toHaveAttribute("type", "password");
    expect(passwordInput).toHaveValue("MySecret123!");
  });

  it("shows loading state, prevents duplicate submit, displays friendly error, and redirects on success", async () => {
    let resolveHandler: ((val: { ok: boolean; error?: string }) => void) | null =
      null;
    const handler = vi.fn(
      () =>
        new Promise<{ ok: boolean; error?: string }>((resolve) => {
          resolveHandler = resolve;
        }),
    );

    render(<AdminLoginForm customSignInHandler={handler} />);

    fireEvent.change(screen.getByLabelText("البريد الإلكتروني"), {
      target: { value: "admin@example.com" },
    });
    fireEvent.change(screen.getByLabelText("كلمة المرور"), {
      target: { value: "wrong-pass" },
    });

    const submitBtn = screen.getByRole("button", {
      name: "الدخول إلى لوحة التحكم",
    });
    fireEvent.submit(submitBtn.closest("form")!);

    // Loading state + disabled button prevents duplicate clicks
    expect(
      screen.getByRole("button", { name: "جارٍ تسجيل الدخول…" }),
    ).toBeDisabled();
    fireEvent.submit(submitBtn.closest("form")!);
    expect(handler).toHaveBeenCalledTimes(1);

    // Resolve with error
    resolveHandler!({
      ok: false,
      error: "تعذّر تسجيل الدخول. راجع البريد الإلكتروني وكلمة المرور.",
    });

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "تعذّر تسجيل الدخول. راجع البريد الإلكتروني وكلمة المرور.",
      );
    });

    // Retry and succeed -> redirects to /admin
    handler.mockResolvedValueOnce({ ok: true });
    fireEvent.submit(
      screen
        .getByRole("button", { name: "الدخول إلى لوحة التحكم" })
        .closest("form")!,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/admin");
      expect(refreshMock).toHaveBeenCalled();
    });
  });
});
