"use client";

export default function Error({ error }: { error: Error & { digest?: string } }) {
  return (
    <main className="shell flex flex-1 flex-col justify-center py-20">
      <p className="meta mb-3">Server error</p>
      <h1 className="text-4xl sm:text-5xl">Something broke.</h1>
      <p className="lede mt-4 max-w-md">
        {error.message && (
          <>
            <code className="font-mono text-xs text-primary">{error.message}</code>
            <br />
          </>
        )}
        The journal couldn&apos;t be loaded. Try reloading, and check the server logs if it persists.
      </p>
    </main>
  );
}
