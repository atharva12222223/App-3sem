import type { Metadata, Viewport } from "next";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageProvider";
import { PwaRegister } from "@/components/PwaRegister";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export const metadata: Metadata = {
  title: "Sadak Vyapar — Street Vendor Digital Registry",
  description:
    "Digital registry and customer discovery portal for street vendors, customers, and municipal administrations in India.",
  manifest: "/manifest.webmanifest",
  applicationName: "Sadak Vyapar",
  // iOS home-screen app behaviour: standalone display, dark translucent
  // status bar over the app, and the name shown under the home-screen icon.
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Sadak Vyapar",
  },
  formatDetection: {
    // Phone numbers in vendor cards should not become auto-detected links
    // with iOS default styling; the app provides explicit Call buttons.
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/favicon.png?v=logo2", type: "image/png" },
      { url: "/icons/icon-192.png?v=logo2", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png?v=logo2", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png?v=logo2", sizes: "180x180", type: "image/png" },
    ],
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Pinch zoom stays enabled (accessibility); viewportFit cover lets the
  // layout use the full iPhone screen including the notch/home-indicator
  // areas, with safe-area padding handled in globals.css.
  viewportFit: "cover",
  themeColor: "#0f172a",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <LanguageProvider>
          <PwaRegister />
          {children}
          <MobileBottomNav />
        </LanguageProvider>
      </body>
    </html>
  );
}
