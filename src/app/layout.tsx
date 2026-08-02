import type { Metadata } from "next";
import { DM_Sans, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { SiteFooter, SiteHeader, MobileNav } from "@/components/site-header";
import { ThemeSync, themeInitScript } from "@/components/theme-sync";
import { cn } from "@/lib/utils";
import "./globals.css";

const sans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600", "700"],
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500"],
});

const heading = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Gluttony",
  description: "What I ate, where I ate it. Personal food journal — eat, note, return.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn("h-full", sans.variable, mono.variable, heading.variable, "font-sans")}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <ThemeSync />
        <SiteHeader />
        <div className="flex-1 pb-4 md:pb-0">{children}</div>
        <SiteFooter />
        <MobileNav />
      </body>
    </html>
  );
}
