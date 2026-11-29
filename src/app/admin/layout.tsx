import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/shared/toast-provider";

export const viewport: Viewport = {
  themeColor: "#6324C5",
};

export const metadata: Metadata = {
  title: "لوحة تحكم الإدارة | رقيم Raqeem Admin",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/admin-icon-192.png",
    apple: "/icons/admin-icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "رقيم إدارة",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
        <body
          suppressHydrationWarning
          className="min-h-dvh bg-background text-foreground antialiased"
        >
          <ToastProvider>{children}</ToastProvider>
        </body>
    </html>
  );
}
