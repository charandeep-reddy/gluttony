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

/** Soft placeholder when no photo exists */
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

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center bg-secondary text-muted-foreground",
        aspect,
        className,
      )}
      aria-hidden={!label}
    >
      {label ? (
        <span className="font-heading text-xl font-semibold tracking-tight opacity-40 sm:text-2xl">
          {label.slice(0, 1)}
        </span>
      ) : (
        <span className="size-8 rounded-full border-2 border-dashed border-border" />
      )}
    </div>
  );
}
