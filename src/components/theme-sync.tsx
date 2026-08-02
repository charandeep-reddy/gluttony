"use client";

import { useEffect } from "react";

const THEME_MQ = "(prefers-color-scheme: dark)";

export function applySystemTheme() {
  const root = document.documentElement;
  const dark = window.matchMedia(THEME_MQ).matches;
  root.classList.toggle("dark", dark);
  root.classList.toggle("light", !dark);
}

/** Keep html.dark / html.light in sync with OS preference. */
export function ThemeSync() {
  useEffect(() => {
    applySystemTheme();
    const mq = window.matchMedia(THEME_MQ);
    const onChange = () => applySystemTheme();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return null;
}

/** Inline before paint — paste into layout <head> via next/script or dangerouslySetInnerHTML. */
export const themeInitScript = `(function(){try{var d=window.matchMedia("(prefers-color-scheme: dark)").matches;var r=document.documentElement;r.classList.toggle("dark",d);r.classList.toggle("light",!d);}catch(e){}})();`;
