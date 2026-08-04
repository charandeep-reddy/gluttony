import Link from "next/link";

export function ProfileLinkHint({
  message,
  linkText,
  href = "/profile",
}: {
  message: string;
  linkText: string;
  href?: string;
}) {
  return (
    <p className="text-sm text-muted-foreground">
      {message}{" "}
      <Link
        href={href}
        className="font-medium text-primary underline-offset-2 hover:underline"
      >
        {linkText}
      </Link>
      .
    </p>
  );
}
