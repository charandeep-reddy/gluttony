import Image from "next/image";
import { cn } from "@/lib/utils";

const SIZES = {
  thumb: "64px",
  card: "(max-width: 640px) 50vw, 320px",
  dish: "(max-width: 640px) 100vw, 400px",
  hero: "100vw",
} as const;

export function MediaImage({
  src,
  alt,
  variant = "hero",
  className,
  priority = false,
}: {
  src: string;
  alt: string;
  variant?: "hero" | "thumb" | "card" | "dish";
  className?: string;
  priority?: boolean;
}) {
  if (variant === "thumb") {
    return (
      <Image
        src={src}
        alt={alt}
        width={96}
        height={96}
        sizes={SIZES.thumb}
        priority={priority}
        className={cn(
          "size-14 shrink-0 rounded-xl object-cover sm:size-16",
          className,
        )}
      />
    );
  }

  if (variant === "card") {
    return (
      <Image
        src={src}
        alt={alt}
        width={640}
        height={480}
        sizes={SIZES.card}
        priority={priority}
        className={cn("aspect-[4/3] w-full rounded-2xl object-cover", className)}
      />
    );
  }

  if (variant === "dish") {
    return (
      <Image
        src={src}
        alt={alt}
        width={400}
        height={400}
        sizes={SIZES.dish}
        priority={priority}
        className={cn("aspect-square w-full rounded-2xl object-cover", className)}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={1200}
      height={750}
      sizes={SIZES.hero}
      priority={priority}
      className={cn("aspect-[16/10] w-full rounded-2xl object-cover", className)}
    />
  );
}

/**
 * Warm, deterministic tile for places without a photo. The colour comes from the
 * name so a place always looks the same; it carries no meaning. A real photo
 * replaces it as soon as one is uploaded.
 */
const FALLBACK_TONES = ["#b3321f", "#9a5410", "#0f6b62", "#3b4d7a", "#6a3a5a", "#4d6a2e"] as const;

function toneFor(label: string) {
  let sum = 0;
  for (const ch of label) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0;
  return FALLBACK_TONES[sum % FALLBACK_TONES.length];
}

export function MediaFallback({
  label,
  className,
  variant = "card",
}: {
  label?: string;
  className?: string;
  variant?: "hero" | "thumb" | "card" | "dish";
}) {
  const aspect =
    variant === "thumb"
      ? "size-14 sm:size-16 rounded-xl"
      : variant === "dish"
        ? "aspect-square w-full rounded-2xl"
        : variant === "hero"
          ? "aspect-[16/10] w-full rounded-2xl"
          : "aspect-[4/3] w-full rounded-2xl";

  const tone = toneFor(label ?? "");

  return (
    <div
      className={cn(
        "relative flex shrink-0 overflow-hidden text-white",
        variant === "hero" ? "items-start justify-end" : "items-end",
        aspect,
        className,
      )}
      style={{
        backgroundColor: tone,
        backgroundImage:
          "radial-gradient(rgb(255 255 255 / 0.16) 1.5px, transparent 1.6px), linear-gradient(to top, rgb(0 0 0 / 0.28), transparent 60%)",
        backgroundSize: "14px 14px, 100% 100%",
      }}
      aria-hidden={!label}
    >
      {label ? (
        <span
          className={cn(
            "font-heading font-bold leading-none tracking-tight text-white/90",
            variant === "thumb"
              ? "m-auto text-xl"
              : variant === "hero"
                ? "p-5 text-7xl opacity-40 sm:p-8 sm:text-8xl"
                : "p-3 text-5xl sm:p-4 sm:text-6xl",
          )}
        >
          {label.trim().slice(0, 1).toUpperCase()}
        </span>
      ) : null}
    </div>
  );
}
