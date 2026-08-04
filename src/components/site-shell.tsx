import type { ReactNode } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { MobileNavGate } from "@/components/mobile-nav-gate";
import { InstallPromptCapture } from "@/components/install-nudge";

/** Persistent app chrome — lives in the root layout so it stays mounted across navigations. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <InstallPromptCapture />
      <SiteHeader />
      <div className="flex min-h-0 flex-1 flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <div className="flex-1">{children}</div>
        <SiteFooter />
      </div>
      <MobileNavGate />
    </>
  );
}
