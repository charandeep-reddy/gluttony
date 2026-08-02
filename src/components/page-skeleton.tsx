function Bone({ className }: { className?: string }) {
  return <div className={className ? `bg-border ${className}` : "bg-border"} />;
}

function SkeletonRows({
  count = 4,
  withThumb = false,
}: {
  count?: number;
  withThumb?: boolean;
}) {
  return (
    <ul>
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="row items-center">
          {withThumb && <Bone className="h-12 w-12 shrink-0" />}
          <div className="min-w-0 flex-1 space-y-2">
            <Bone className="h-5 w-2/3 max-w-xs" />
            <Bone className="h-3 w-32" />
          </div>
          <Bone className="h-4 w-10 shrink-0" />
        </li>
      ))}
    </ul>
  );
}

function SkeletonHeader({
  crumb = false,
  lede = true,
  action = false,
}: {
  crumb?: boolean;
  lede?: boolean;
  action?: boolean;
}) {
  return (
    <header className="border-b-2 border-foreground pb-6 pt-2">
      {crumb && <Bone className="mb-3 h-3 w-40" />}
      <Bone className="mb-3 h-3 w-24" />
      <Bone className="h-10 w-48 sm:h-12 sm:w-56" />
      {lede && (
        <>
          <Bone className="mt-4 h-4 max-w-md" />
          <Bone className="mt-2 h-4 w-48" />
        </>
      )}
      {action && <Bone className="mt-6 h-8 w-28" />}
    </header>
  );
}

export type PageSkeletonVariant =
  | "home"
  | "list"
  | "detail"
  | "pick"
  | "search"
  | "form"
  | "room"
  | "desk";

export function PageSkeleton({
  variant = "list",
}: {
  variant?: PageSkeletonVariant;
}) {
  if (variant === "home") {
    return (
      <main className="shell animate-pulse">
        <section className="border-b-2 border-foreground pb-8 pt-2">
          <Bone className="mb-4 h-3 w-36" />
          <Bone className="h-12 w-full max-w-sm sm:h-14" />
          <Bone className="mt-3 h-12 w-3/4 max-w-xs" />
          <Bone className="mt-5 h-4 max-w-md" />
          <Bone className="mt-2 h-4 w-56" />
        </section>
        <section className="grid grid-cols-3 gap-px border-b border-border bg-border">
          {[0, 1, 2].map((i) => (
            <div key={i} className="bg-background px-3 py-5 sm:px-4">
              <Bone className="h-8 w-12" />
              <Bone className="mt-2 h-3 w-14" />
            </div>
          ))}
        </section>
        <section className="py-8">
          <Bone className="mb-4 h-7 w-28" />
          <SkeletonRows count={3} />
        </section>
        <section className="pb-4">
          <Bone className="mb-4 h-7 w-40" />
          <SkeletonRows count={4} />
        </section>
      </main>
    );
  }

  if (variant === "detail") {
    return (
      <main className="shell animate-pulse">
        <SkeletonHeader crumb lede={false} />
        <Bone className="mt-2 h-4 w-64" />
        <Bone className="mt-6 aspect-video w-full border-b border-border" />
        <section className="pt-8">
          <Bone className="mb-3 h-7 w-28" />
          <SkeletonRows count={4} />
        </section>
      </main>
    );
  }

  if (variant === "pick") {
    return (
      <main className="shell animate-pulse">
        <SkeletonHeader />
        <div className="space-y-4 pt-8">
          <Bone className="h-10 w-full max-w-xs" />
          <Bone className="mx-auto h-48 w-full max-w-sm" />
          <Bone className="mx-auto h-10 w-32" />
        </div>
      </main>
    );
  }

  if (variant === "search") {
    return (
      <main className="shell animate-pulse">
        <Bone className="h-12 w-full" />
        <div className="mt-4 flex flex-wrap gap-2">
          <Bone className="h-8 w-24" />
          <Bone className="h-8 w-20" />
          <Bone className="h-8 w-20" />
        </div>
        <div className="mt-8">
          <Bone className="mb-5 h-3 w-48" />
          <SkeletonRows count={5} />
        </div>
      </main>
    );
  }

  if (variant === "form") {
    return (
      <main className="shell animate-pulse">
        <SkeletonHeader crumb />
        <div className="space-y-6 pt-8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Bone className="h-3 w-16" />
              <Bone className="h-10 w-full" />
            </div>
          ))}
          <Bone className="h-10 w-32" />
        </div>
      </main>
    );
  }

  if (variant === "room") {
    return (
      <main className="shell animate-pulse">
        <SkeletonHeader crumb />
        <div className="space-y-3 pt-8">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bone key={i} className="h-14 w-full" />
          ))}
        </div>
      </main>
    );
  }

  if (variant === "desk") {
    return (
      <main className="shell animate-pulse">
        <header className="border-b-2 border-foreground pb-6 pt-2">
          <Bone className="mb-3 h-3 w-24" />
          <Bone className="h-10 w-28 sm:h-12" />
          <Bone className="mt-4 h-4 max-w-md" />
          <Bone className="mt-2 h-4 w-48" />
          <div className="mt-6 flex flex-wrap gap-2">
            <Bone className="h-8 w-24" />
            <Bone className="h-8 w-20" />
            <Bone className="h-8 w-20" />
            <Bone className="h-8 w-20" />
          </div>
        </header>
        <section className="py-8">
          <Bone className="mb-3 h-7 w-40" />
          <SkeletonRows count={4} />
        </section>
        <section className="pb-8">
          <Bone className="mb-3 h-7 w-36" />
          <SkeletonRows count={3} />
        </section>
      </main>
    );
  }

  // list (default): places, city, rooms, dishes
  return (
    <main className="shell animate-pulse">
      <SkeletonHeader crumb action />
      <div className="pt-2">
        <SkeletonRows count={6} withThumb />
      </div>
    </main>
  );
}
