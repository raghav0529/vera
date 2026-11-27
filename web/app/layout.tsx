import type { Metadata, Viewport } from "next";
import { Instrument_Serif, Manrope } from "next/font/google";
import { TabBar } from "@/components/TabBar";
import "./globals.css";

// Manrope carries the interface and every figure (tabular numerals). Instrument Serif is reserved for one job:
// management's verbatim words. Both are self-hosted at build time by next/font, so `font-src 'self'` keeps passing.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});
const serif = Instrument_Serif({
  variable: "--font-serif-accent",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: { default: "VERA", template: "%s · VERA" },
  description: "An inbox you can finish: the few portfolio filings that matter, and management's promises checked against delivery.",
  applicationName: "VERA",
  appleWebApp: { capable: true, title: "VERA", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#edf2ee" },
    { media: "(prefers-color-scheme: dark)", color: "#08110d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${manrope.variable} ${serif.variable} antialiased`}>
      <body className="min-h-dvh">
        <div className="relative mx-auto min-h-dvh w-full max-w-[460px]">
          <main id="app-main" className="pb-tabbar">{children}</main>
          <TabBar />
        </div>
      </body>
    </html>
  );
}
