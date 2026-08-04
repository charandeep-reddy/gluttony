"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { dispatchAppResume } from "@/lib/app-resume";
import { cn } from "@/lib/utils";

const SHOW_HINT_MS = 350;
/** Ignore rapid visibility flicker (keyboard, brief overlays). */
const MIN_HIDDEN_MS = 800;
const RECOVER_COOLDOWN_MS = 2000;

/**
 * Android PWAs suspend JS when the screen locks. On unlock the UI still paints
 * but taps are dead until the event loop and auth/network catch up. Warm session,
 * refresh RSC data, and notify listeners (e.g. room realtime) on resume.
 */
export function AppResumeRecovery() {
  const router = useRouter();
  const [hintVisible, setHintVisible] = useState(false);
  const hiddenAtRef = useRef<number | null>(null);
  const lastRecoverRef = useRef(0);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recoveringRef = useRef(false);

  useEffect(() => {
    const clearHintTimer = () => {
      if (hintTimerRef.current) {
        clearTimeout(hintTimerRef.current);
        hintTimerRef.current = null;
      }
    };

    const finishRecover = () => {
      recoveringRef.current = false;
      clearHintTimer();
      setHintVisible(false);
    };

    const recover = async () => {
      if (recoveringRef.current) return;
      const now = Date.now();
      if (now - lastRecoverRef.current < RECOVER_COOLDOWN_MS) return;
      lastRecoverRef.current = now;
      recoveringRef.current = true;

      hintTimerRef.current = setTimeout(() => {
        if (recoveringRef.current) setHintVisible(true);
      }, SHOW_HINT_MS);

      dispatchAppResume();

      try {
        await createClient().auth.getSession();
      } catch {
        /* offline or suspended storage */
      }

      try {
        router.refresh();
      } catch {
        /* navigation edge cases */
      }

      finishRecover();
    };

    const scheduleRecover = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          void recover();
        });
      });
    };

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        hiddenAtRef.current = Date.now();
        return;
      }

      if (document.visibilityState !== "visible") return;

      const hiddenAt = hiddenAtRef.current;
      hiddenAtRef.current = null;
      if (hiddenAt === null) return;

      const hiddenMs = Date.now() - hiddenAt;
      if (hiddenMs < MIN_HIDDEN_MS) return;

      scheduleRecover();
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      scheduleRecover();
    };

    const onFocus = () => {
      if (document.visibilityState !== "visible") return;
      if (hiddenAtRef.current === null) return;
      onVisibility();
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("focus", onFocus);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("focus", onFocus);
      clearHintTimer();
    };
  }, [router]);

  if (!hintVisible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-[max(0.5rem,env(safe-area-inset-top))] z-50 flex justify-center px-4",
      )}
    >
      <p className="rounded-full border border-border/80 bg-card/95 px-4 py-2 text-sm font-medium text-muted-foreground shadow-[var(--shadow-tile)] backdrop-blur-sm">
        Reconnecting…
      </p>
    </div>
  );
}
