import Image from "next/image";
import { cn } from "@/lib/utils";

export function MediaImage({
  src,
  alt,
  variant = "hero",
  className,
}: {
  src: string;
  alt: string;
  variant?: "hero" | "thumb";
  className?: string;
}) {
  if (variant === "thumb") {
    return (
      <Image
        src={src}
        alt={alt}
        width={96}
        height={96}
        className={cn(
          "h-16 w-16 shrink-0 border border-border object-cover sm:h-20 sm:w-20",
          className,
        )}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={800}
      height={500}
      className={cn("aspect-[16/10] w-full border border-border object-cover", className)}
    />
  );
}
