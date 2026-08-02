"use client";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          background: "#121110",
          color: "#f3eee6",
          fontFamily:
            'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
        }}
      >
        <main
          style={{
            maxWidth: "28rem",
            margin: "0 auto",
            padding: "4rem 1.25rem",
            textAlign: "center",
          }}
        >
          <p
            style={{
              fontSize: "0.75rem",
              fontWeight: 500,
              letterSpacing: "0.04em",
              color: "#a39a8f",
              marginBottom: "0.75rem",
            }}
          >
            Server error
          </p>
          <h1
            style={{
              fontSize: "2.25rem",
              fontWeight: 700,
              letterSpacing: "-0.03em",
              margin: "0 0 1rem",
            }}
          >
            Something broke.
          </h1>
          <p style={{ color: "#a39a8f", lineHeight: 1.7, margin: 0 }}>
            {error.message ? (
              <>
                <code
                  style={{
                    color: "#ff4b3a",
                    fontSize: "12px",
                    background: "#2a2623",
                    padding: "0.15rem 0.4rem",
                    borderRadius: "0.35rem",
                  }}
                >
                  {error.message}
                </code>
                <br />
              </>
            ) : null}
            Try reloading. If it keeps happening, check the server logs.
          </p>
        </main>
      </body>
    </html>
  );
}
