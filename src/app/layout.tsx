import type { Metadata } from "next";
import { DM_Sans, JetBrains_Mono, Syne } from "next/font/google";
import { SiteFooter, SiteHeader, MobileNav } from "@/components/site-header";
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

const heading = Syne({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Gluttony",
  description: "What I ate, where I ate it. Personal food journal — eat, note, return.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={cn("h-full", sans.variable, mono.variable, heading.variable, "font-sans")}
    >
      <body className="flex min-h-full flex-col">
        <SiteHeader />
        <div className="flex-1 pb-4 md:pb-0">{children}</div>
        <SiteFooter />
        <MobileNav />
      </body>
    </html>
  );
}
