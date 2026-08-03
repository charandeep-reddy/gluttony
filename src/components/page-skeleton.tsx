function Bone({ className }: { className?: string }) {
  return (
    <div
      className={
        className
          ? `animate-pulse rounded-xl bg-secondary ${className}`
          : "animate-pulse rounded-xl bg-secondary"
      }
    />
  );
}

function SkeletonCards({ count = 4 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <li key={i} className="tile min-w-0 overflow-hidden">
          <Bone className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2 p-3 sm:p-4">
            <Bone className="h-4 w-2/3 sm:h-5" />
            <Bone className="h-3 w-20" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function SkeletonHeader({
  crumb = false,
  lede = true,
}: {
  crumb?: boolean;
  lede?: boolean;
}) {
  return (
    <header className="mb-8">
      {crumb && <Bone className="mb-4 h-7 w-48 rounded-full" />}
      <Bone className="mb-3 h-3 w-24" />
      <Bone className="h-10 w-56 sm:h-12 sm:w-64" />
      {lede && (
        <>
          <Bone className="mt-4 h-4 max-w-md" />
          <Bone className="mt-2 h-4 w-48" />
        </>
      )}
    </header>
  );
}

/** Poll options only — used while the room header has already streamed. */
export function RoomBoardSkeleton() {
  return (
    <div className="space-y-3 pt-6" aria-hidden>
      <div className="flex flex-wrap gap-2.5">
        <Bone className="h-9 w-28 rounded-full" />
        <Bone className="h-9 w-24 rounded-full" />
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <Bone key={i} className="h-24 w-full rounded-2xl" />
      ))}
    </div>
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
  | "room-board"
  | "desk";

export function PageSkeleton({
  variant = "list",
}: {
  variant?: PageSkeletonVariant;
}) {
  if (variant === "home") {
    return (
      <main className="shell">
        <Bone className="h-56 w-full rounded-3xl sm:h-64" />
        <div className="mt-6 grid grid-cols-3 gap-3">
          {[0, 1, 2].map((i) => (
            <Bone key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
        <div className="mt-10">
          <Bone className="mb-4 h-8 w-28" />
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Bone key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
        </div>
        <div className="mt-10">
          <Bone className="mb-4 h-8 w-40" />
          <SkeletonCards count={4} />
        </div>
      </main>
    );
  }

  if (variant === "detail") {
    return (
      <main className="shell">
        <SkeletonHeader crumb lede={false} />
        <Bone className="aspect-[16/10] w-full rounded-3xl sm:aspect-[21/9]" />
        <div className="mt-8 space-y-3">
          <Bone className="h-8 w-28" />
          {[0, 1, 2].map((i) => (
            <Bone key={i} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      </main>
    );
  }

  if (variant === "pick") {
    return (
      <main className="shell max-w-3xl">
        <div className="mb-10 space-y-3 text-center">
          <Bone className="mx-auto h-3 w-24" />
          <Bone className="mx-auto h-12 w-64" />
          <Bone className="mx-auto h-4 w-72" />
        </div>
        <div className="flex justify-center gap-2">
          {[0, 1, 2].map((i) => (
            <Bone key={i} className="h-11 w-24 rounded-full" />
          ))}
        </div>
        <Bone className="mx-auto mt-8 h-56 max-w-lg rounded-3xl" />
        <Bone className="mx-auto mt-6 h-12 w-40 rounded-full" />
      </main>
    );
  }

  if (variant === "search") {
    return (
      <main className="shell">
        <SkeletonHeader lede={false} />
        <Bone className="h-12 w-full rounded-2xl" />
        <div className="mt-3 flex gap-2 overflow-hidden">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Bone key={i} className="h-10 w-12 shrink-0 rounded-full" />
          ))}
        </div>
        <div className="mt-8 space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <Bone key={i} className="h-[4.5rem] w-full rounded-2xl" />
          ))}
        </div>
      </main>
    );
  }

  if (variant === "form") {
    return (
      <main className="shell max-w-xl">
        <SkeletonHeader crumb />
        <div className="space-y-6">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Bone className="h-3 w-16" />
              <Bone className="h-11 w-full rounded-xl" />
            </div>
          ))}
          <Bone className="h-11 w-36 rounded-full" />
        </div>
      </main>
    );
  }

  if (variant === "room") {
    return (
      <main className="shell">
        <SkeletonHeader crumb />
        <RoomBoardSkeleton />
      </main>
    );
  }

  if (variant === "room-board") {
    return <RoomBoardSkeleton />;
  }

  if (variant === "desk") {
    return (
      <main className="shell">
        <SkeletonHeader />
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} className="h-11 w-28 rounded-full" />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="shell">
      <SkeletonHeader crumb />
      <SkeletonCards count={6} />
    </main>
  );
}
