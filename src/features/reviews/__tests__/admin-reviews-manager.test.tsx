import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AdminReviewsManager } from "../admin-reviews-manager";
import { ToastProvider } from "@/components/shared/toast-provider";
import type { CustomerReviewRow } from "@/lib/supabase/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock("../actions", () => ({
  moderateCustomerReviewAction: vi.fn(async () => ({ ok: true })),
  deleteCustomerReviewAction: vi.fn(async () => ({ ok: true })),
}));

function makeReview(
  id: string,
  overrides: Partial<CustomerReviewRow> = {},
): CustomerReviewRow {
  return {
    id,
    reviewer_name: "أم مريم",
    reviewer_age: "4 سنوات",
    rating: 5,
    comment: "الفكرة رائعة والكتاب طلع أجمل من المتوقع 💜",
    avatar_index: 1,
    status: "approved",
    created_at: "2026-11-29T10:00:00Z",
    approved_at: "2026-11-29T11:00:00Z",
    ...overrides,
  };
}

describe("AdminReviewsManager Acceptance Tests", () => {
  it("renders Read-Only cards by default with NO inputs, NO avatars, quote block, and dynamic pending count", () => {
    const reviews = [
      makeReview("r1", { status: "approved", reviewer_name: "أم مريم" }),
      makeReview("r2", {
        status: "pending",
        reviewer_name: "والد طه",
        reviewer_age: "7 سنوات",
        rating: 4,
      }),
    ];

    const { container } = render(
      <ToastProvider>
        <AdminReviewsManager initialReviews={reviews} />
      </ToastProvider>,
    );

    expect(
      screen.getByText("آراء العملاء والمراجعة (1 بانتظار المراجعة)"),
    ).toBeInTheDocument();
    // No inputs or textareas in default Read-Only mode
    expect(container.querySelectorAll("input, textarea")).toHaveLength(0);
    // No avatar images inside review cards
    expect(container.querySelectorAll("img")).toHaveLength(0);
    // Comment rendered in blockquote preserving emoji
    expect(container.querySelectorAll("blockquote")).toHaveLength(2);
    expect(
      screen.getAllByText("الفكرة رائعة والكتاب طلع أجمل من المتوقع 💜").length,
    ).toBeGreaterThan(0);
  });

  it("supports single-card Edit Mode, Cancel restoring original values, Unsaved Changes dialog, and Save without changing status", async () => {
    const reviews = [
      makeReview("r1", { status: "approved", reviewer_name: "أم مريم" }),
      makeReview("r2", { status: "pending", reviewer_name: "أم ياسين" }),
    ];

    const moderateMock = vi.fn(async (_fd: FormData) => {
      void _fd;
      return { ok: true };
    });

    render(
      <ToastProvider>
        <AdminReviewsManager
          initialReviews={reviews}
          moderateHandler={moderateMock}
        />
      </ToastProvider>,
    );

    // Click Edit on card #1 ONLY
    const editBtns = screen.getAllByRole("button", { name: "تعديل" });
    fireEvent.click(editBtns[0]!);
    expect(screen.getByText("وضع التعديل")).toBeInTheDocument();

    // Modify name -> try to edit card #2 -> triggers Unsaved Changes dialog
    const nameInput = screen.getByLabelText("اسم العميل");
    fireEvent.change(nameInput, { target: { value: "أم مريم المعدل" } });

    fireEvent.click(screen.getByRole("button", { name: "تعديل" }));
    expect(
      screen.getByText("لديك تعديلات غير محفوظة. هل تريد تجاهلها؟"),
    ).toBeInTheDocument();

    // Choose "متابعة التعديل"
    fireEvent.click(screen.getByRole("button", { name: "متابعة التعديل" }));
    expect(screen.getByLabelText("اسم العميل")).toHaveValue("أم مريم المعدل");

    // Cancel restores original without calling DB
    fireEvent.click(screen.getByRole("button", { name: "إلغاء" }));
    expect(moderateMock).not.toHaveBeenCalled();
    expect(screen.getByText("أم مريم")).toBeInTheDocument();

    // Re-open Edit, update fields, and Save
    fireEvent.click(screen.getAllByRole("button", { name: "تعديل" })[0]!);
    fireEvent.change(screen.getByLabelText("اسم العميل"), {
      target: { value: "أم مريم الجديدة" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "4 من 5 نجوم" }));
    fireEvent.click(screen.getByRole("button", { name: "حفظ التعديلات" }));

    await waitFor(() => {
      expect(moderateMock).toHaveBeenCalledTimes(1);
    });
    const fd = moderateMock.mock.calls[0]![0];
    expect(fd.get("reviewerName")).toBe("أم مريم الجديدة");
    expect(fd.get("rating")).toBe("4");
    expect(fd.get("status")).toBe("approved");
    expect(screen.getByText("أم مريم الجديدة")).toBeInTheDocument();
  });

  it("handles Hide -> Republish and Permanent Delete confirmation dialog + Empty State", async () => {
    const moderateMock = vi.fn(async () => ({ ok: true }));
    const deleteMock = vi.fn(async () => ({ ok: true }));

    render(
      <ToastProvider>
        <AdminReviewsManager
          initialReviews={[makeReview("r1", { status: "approved" })]}
          moderateHandler={moderateMock}
          deleteHandler={deleteMock}
        />
      </ToastProvider>,
    );

    // Hide published review -> status changes to hidden & button becomes "إعادة النشر"
    fireEvent.click(screen.getByRole("button", { name: "إخفاء" }));
    await waitFor(() => {
      expect(screen.getByText("مخفي")).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: "إعادة النشر" }),
    ).toBeInTheDocument();

    // Republish -> returns to "منشور للزوار"
    fireEvent.click(screen.getByRole("button", { name: "إعادة النشر" }));
    await waitFor(() => {
      expect(screen.getByText("منشور للزوار")).toBeInTheDocument();
    });

    // Delete -> opens confirmation dialog -> cancel -> then confirm delete -> Empty State
    fireEvent.click(screen.getByRole("button", { name: "حذف نهائي" }));
    expect(screen.getByText("حذف رأي العميل نهائيًا؟")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "إلغاء" }));
    expect(deleteMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "حذف نهائي" }));
    const dialogConfirm = screen.getAllByRole("button", { name: "حذف نهائي" });
    fireEvent.click(dialogConfirm[dialogConfirm.length - 1]!);

    await waitFor(() => {
      expect(deleteMock).toHaveBeenCalledTimes(1);
    });
    expect(screen.getByText("لا توجد آراء عملاء حتى الآن")).toBeInTheDocument();
  });
});
