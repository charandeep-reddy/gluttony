"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function CopyRoomCode({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void copy();
      }}
      className={cn(
        "chip inline-flex items-center gap-1 font-mono tabular-nums transition-colors hover:bg-accent",
        copied && "text-live",
      )}
      aria-label={copied ? "Room code copied" : `Copy room code ${code}`}
    >
      {code}
      {copied ? <Check className="size-3" aria-hidden /> : null}
    </button>
  );
}
