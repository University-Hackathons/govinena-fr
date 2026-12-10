import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { siteConfig, siteUrl } from "@/config/site";
import { AppProviders } from "@/components/providers/app-providers";
// Self-hosted Sinhala and Tamil fonts. unicode-range means they download only when
// Sinhala or Tamil text is on the page, so English pages pay no cost.
import "@fontsource/noto-sans-sinhala/400.css";
import "@fontsource/noto-sans-sinhala/600.css";
import "@fontsource/noto-sans-tamil/400.css";
import "@fontsource/noto-sans-tamil/600.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  applicationName: siteConfig.name,
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: [...siteConfig.keywords],
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    title: siteConfig.name,
    description: siteConfig.description,
    locale: "en_LK",
    url: "/",
  },
  twitter: { card: "summary", title: siteConfig.name, description: siteConfig.description },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
