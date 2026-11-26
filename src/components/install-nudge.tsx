"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "gluttony_install_dismissed";
const DEFERRED_KEY = "gluttony_bip_captured";

let sharedDeferred: BeforeInstallPromptEvent | null = null;
let listenerAttached = false;

function ensureBipCapture() {
  if (typeof window === "undefined" || listenerAttached) return;
  listenerAttached = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    sharedDeferred = e as BeforeInstallPromptEvent;
    try {
      sessionStorage.setItem(DEFERRED_KEY, "1");
    } catch {
      /* ignore */
    }
  });
}

/** Soft PWA install nudge — prefer closed-room / post-success moments. */
export function InstallNudge({ trigger }: { trigger: "log" | "room" }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    ensureBipCapture();

    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* ignore */
    }

    // Only show for closed-room (post-decision). Log form mount is too early.
    if (trigger !== "room") return;

    const show = (event: BeforeInstallPromptEvent) => {
      setDeferred(event);
      setVisible(true);
    };

    if (sharedDeferred) {
      show(sharedDeferred);
      return;
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const ev = e as BeforeInstallPromptEvent;
      sharedDeferred = ev;
      show(ev);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => window.removeEventListener("beforeinstallprompt", onBeforeInstall);
  }, [trigger]);

  if (!visible || !deferred) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-secondary/40 px-4 py-3">
      <p className="min-w-0 flex-1 text-sm text-muted-foreground">
        Install Gluttony — open plans from your home screen.
      </p>
      <div className="flex shrink-0 gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            try {
              localStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* ignore */
            }
            setVisible(false);
          }}
        >
          Not now
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={async () => {
            await deferred.prompt();
            sharedDeferred = null;
            try {
              localStorage.setItem(DISMISS_KEY, "1");
            } catch {
              /* ignore */
            }
            setVisible(false);
          }}
        >
          Install
        </Button>
      </div>
    </div>
  );
}

/** Capture BIP early from the app shell so later nudges can use it. */
export function InstallPromptCapture() {
  useEffect(() => {
    ensureBipCapture();
  }, []);
  return null;
}
