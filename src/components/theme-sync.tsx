"use client";

import { useEffect } from "react";

const THEME_MQ = "(prefers-color-scheme: dark)";
const THEME_KEY = "theme";

export function resolvePreferredDark(): boolean {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "dark") return true;
    if (stored === "light") return false;
  } catch {
    /* ignore */
  }
  return window.matchMedia(THEME_MQ).matches;
}

export function applyResolvedTheme() {
  document.documentElement.classList.toggle("dark", resolvePreferredDark());
}

/** Follow OS only when the user hasn't chosen a theme yet. */
export function ThemeSync() {
  useEffect(() => {
    applyResolvedTheme();

    const mq = window.matchMedia(THEME_MQ);
    const onSystemChange = () => {
      try {
        if (localStorage.getItem(THEME_KEY)) return;
      } catch {
        /* ignore */
      }
      document.documentElement.classList.toggle("dark", mq.matches);
    };

    mq.addEventListener("change", onSystemChange);
    return () => mq.removeEventListener("change", onSystemChange);
  }, []);

  return null;
}

/** Inline before paint — prefers saved theme, else system. */
export const themeInitScript = `(function(){try{var s=localStorage.getItem("theme");var d=s==="dark"||(s!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;
