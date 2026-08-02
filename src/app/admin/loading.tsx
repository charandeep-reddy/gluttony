export default function AdminLoading() {
  return (
    <main className="shell animate-pulse">
      <header className="border-b-2 border-foreground pb-6 pt-2">
        <div className="mb-3 h-3 w-24 bg-border" />
        <div className="h-10 w-28 bg-border sm:h-12" />
        <div className="mt-4 h-4 max-w-md bg-border" />
        <div className="mt-2 h-4 w-48 bg-border" />
        <div className="mt-6 flex flex-wrap gap-2">
          <div className="h-8 w-24 bg-border" />
          <div className="h-8 w-20 bg-border" />
          <div className="h-8 w-20 bg-border" />
          <div className="h-8 w-20 bg-border" />
        </div>
      </header>

      <section className="py-8">
        <div className="mb-3 h-7 w-40 bg-border" />
        <ul>
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="row items-center">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-5 w-2/3 max-w-xs bg-border" />
                <div className="h-3 w-32 bg-border" />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="pb-8">
        <div className="mb-3 h-7 w-36 bg-border" />
        <ul>
          {Array.from({ length: 3 }).map((_, i) => (
            <li key={i} className="row items-center">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-5 w-1/2 max-w-48 bg-border" />
                <div className="h-3 w-40 bg-border" />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
