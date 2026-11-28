import type { Metadata } from "next";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { publicEnv } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.appUrl),
  title: {
    default: "Daily Drop — Discover More. Shop Better.",
    template: "%s | Daily Drop",
  },
  description:
    "Daily Drop is India's curated multi-vendor marketplace featuring Daily Drop Assured products and verified independent Indian sellers.",
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "Daily Drop",
    title: "Daily Drop — Discover More. Shop Better.",
    description:
      "Curated Indian multi-vendor marketplace with Razorpay, Cash on Delivery, and Pan-India delivery.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN">
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
