"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const MobileNav = dynamic(
  () => import("@/components/mobile-nav").then((m) => m.MobileNav),
  { ssr: false },
);

/** Mount motion-powered mobile dock only on small viewports so desktop never loads it. */
export function MobileNavGate() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setShow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  if (!show) return null;
  return <MobileNav />;
}
