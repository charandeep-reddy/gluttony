"use client";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body>
        <main
          style={{
            maxWidth: "42rem",
            margin: "0 auto",
            padding: "3rem 1rem",
            fontFamily: "sans-serif",
          }}
        >
          <p style={{ fontFamily: "monospace", fontSize: "11px", textTransform: "uppercase", letterSpacing: "0.14em" }}>
            Server error
          </p>
          <h1 style={{ fontSize: "2.5rem", margin: "0.5rem 0" }}>Something broke.</h1>
          <p style={{ color: "#6a6358", lineHeight: 1.7 }}>
            {error.message ? (
              <>
                <code style={{ color: "#b23a1a", fontSize: "12px" }}>{error.message}</code>
                <br />
              </>
            ) : null}
            Try reloading, and check the server logs if it persists.
          </p>
        </main>
      </body>
    </html>
  );
}
