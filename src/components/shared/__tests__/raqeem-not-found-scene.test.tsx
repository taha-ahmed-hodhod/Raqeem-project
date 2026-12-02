// @vitest-environment jsdom
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { RaqeemNotFoundScene } from "@/components/shared/raqeem-not-found-scene";

describe("RaqeemNotFoundScene (Custom 404 Page — AR & EN)", () => {
  it("renders Arabic RTL 404 experience with official logo, H1, buttons, and zero technical jargon", () => {
    const { container } = render(<RaqeemNotFoundScene locale="ar" />);

    expect(container.firstElementChild?.getAttribute("dir")).toBe("rtl");
    expect(screen.getByText("404")).toBeTruthy();
    expect(
      screen.getByRole("heading", { level: 1, name: "الصفحة غير موجودة" }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "عذرًا، لا يمكننا العثور على الصفحة التي تبحث عنها. ربما تم نقلها أو حذفها أو أن الرابط غير صحيح.",
      ),
    ).toBeTruthy();

    // Official Raqeem logo links to /ar
    const logoImg = screen.getByAltText("شعار رقيم — العودة إلى الصفحة الرئيسية");
    expect(logoImg.getAttribute("src")).toBe("/images/logo-raqeem.png");

    // Primary & secondary buttons link to /ar and /ar/works
    expect(
      screen
        .getByRole("link", { name: "العودة إلى الصفحة الرئيسية" })
        .getAttribute("href"),
    ).toBe("/ar");
    expect(
      screen.getByRole("link", { name: "تصفح كتبنا" }).getAttribute("href"),
    ).toBe("/ar/works");

    // Zero technical error details
    expect(screen.queryByText(/stack|error|exception|next\.js/i)).toBeNull();
  });

  it("renders English LTR 404 experience preserving /en locale links", () => {
    const { container } = render(<RaqeemNotFoundScene locale="en" />);

    expect(container.firstElementChild?.getAttribute("dir")).toBe("ltr");
    expect(
      screen.getByRole("heading", { level: 1, name: "Page Not Found" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Back to Home" }).getAttribute("href"),
    ).toBe("/en");
    expect(
      screen
        .getByRole("link", { name: "Explore Our Books" })
        .getAttribute("href"),
    ).toBe("/en/works");
  });
});
