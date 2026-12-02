import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyAdminAccess } from "@/lib/security/admin-auth";
import { sanitizeAdminNextPath } from "@/lib/url";
import { getAdminOverviewAndRecentOrders } from "@/features/admin/queries";
import { AdminShell } from "@/components/admin/admin-shell";

export default async function ProtectedAdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const access = await verifyAdminAccess();

  if (!access.authorized) {
    const hdrs = await headers();
    const requestedPath = sanitizeAdminNextPath(hdrs.get("x-admin-pathname"));
    const loginTarget =
      requestedPath !== "/admin"
        ? `/admin/login?next=${encodeURIComponent(requestedPath)}`
        : "/admin/login";
    redirect(loginTarget);
  }

  const { counts, recentNotifications } =
    await getAdminOverviewAndRecentOrders();

  return (
    <AdminShell
      adminEmail={access.email}
      adminDisplayName={access.displayName}
      adminAvatarUrl={access.avatarUrl}
      newOrdersCount={counts.stageCounts.new}
      unreadNotificationsCount={counts.unreadNotificationsCount}
      recentNotifications={recentNotifications}
    >
      {children}
    </AdminShell>
  );
}
