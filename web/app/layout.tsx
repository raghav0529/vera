import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, Source_Serif_4 } from "next/font/google";
import { TabBar } from "@/components/TabBar";
import "./globals.css";

// IBM Plex Sans carries the interface and every figure (tabular numerals). Source Serif 4 is reserved for one job:
// management's verbatim words. Both are self-hosted at build time by next/font, so `font-src 'self'` keeps passing.
const plex = IBM_Plex_Sans({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});
const serif = Source_Serif_4({
  variable: "--font-quote",
  subsets: ["latin"],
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
    { media: "(prefers-color-scheme: light)", color: "#f2f1ee" },
    { media: "(prefers-color-scheme: dark)", color: "#121416" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${plex.variable} ${serif.variable} antialiased`}>
      <body className="min-h-dvh">
        <div className="relative mx-auto min-h-dvh w-full max-w-[var(--col)]">
          <main id="app-main" className="pb-tabbar">{children}</main>
          <TabBar />
        </div>
      </body>
    </html>
  );
}
