import Link from "next/link";
import type { Metadata } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import "./globals.css";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  weight: ["400", "500", "600"],
});

const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500"],
});

const heading = Newsreader({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Gluttony",
  description: "A personal food journal",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={cn("h-full", sans.variable, mono.variable, heading.variable, "font-sans")}>
      <body className="flex min-h-full flex-col">
        <header className="border-b-2 border-foreground/90 bg-background">
          <div className="shell flex h-14 items-center justify-between py-0 sm:h-16">
            <Link href="/" className="font-heading text-[1.65rem] leading-none tracking-tight">
              Gluttony
            </Link>
            <nav className="flex items-center gap-4 font-mono text-[11px] uppercase tracking-[0.16em] sm:gap-5">
              <Link href="/search" className="flex items-center gap-1 hover:text-primary">
                <Search className="h-3 w-3" />
                Search
              </Link>
              <Link href="/places" prefetch={false} className="hover:text-primary">
                Places
              </Link>
              <Link href="/pick" className="hover:text-primary">
                Pick
              </Link>
              <Link href="/rooms" className="hover:text-primary">
                Rooms
              </Link>
              <Link href="/admin" className="hover:text-primary">
                Desk
              </Link>
            </nav>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t border-border">
          <div className="shell flex items-center justify-between py-5 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            <span>Personal food log</span>
            <span>Eat · note · return</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
