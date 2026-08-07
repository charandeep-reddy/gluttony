import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Gluttony — What you ate, where you ate it.";

type Font = {
  name: string;
  data: ArrayBuffer;
  weight: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  style: "normal";
};

async function loadFont(
  family: string,
  weight: Font["weight"],
): Promise<Font> {
  const css = await fetch(
    `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&display=swap`,
    {
      headers: {
        // Legacy UA — Google serves TTF instead of woff2, which satori supports.
        "User-Agent": "Mozilla/4.0",
      },
    },
  ).then((r) => r.text());
  const url = css.match(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/)?.[1];
  if (!url) throw new Error(`Could not resolve font file for ${family}`);
  const data = await fetch(url).then((r) => r.arrayBuffer());
  return { name: family, data, weight, style: "normal" };
}

export default async function OpengraphImage() {
  let fonts: Font[] = [];
  try {
    fonts = await Promise.all([
      loadFont("Instrument Sans", 700),
      loadFont("DM Sans", 400),
      loadFont("DM Sans", 600),
    ]);
  } catch {
    // Falls back to the built-in Noto Sans — still renders, just not on-brand.
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#f2f0ec",
          color: "#141210",
          position: "relative",
          overflow: "hidden",
          fontFamily: "DM Sans",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -140,
            right: -120,
            width: 560,
            height: 560,
            borderRadius: 9999,
            background: "rgba(217, 47, 31, 0.16)",
            filter: "blur(70px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -180,
            left: 260,
            width: 480,
            height: 480,
            borderRadius: 9999,
            background: "rgba(15, 118, 110, 0.10)",
            filter: "blur(80px)",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", padding: "0 96px", position: "relative" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 148,
              height: 148,
              borderRadius: 9999,
              background: "rgba(217, 47, 31, 0.15)",
              boxShadow: "inset 0 0 0 1.5px rgba(217, 47, 31, 0.30)",
              position: "relative",
              flexShrink: 0,
            }}
          >
            <div
              style={{
                position: "absolute",
                width: 82,
                height: 82,
                borderRadius: 9999,
                border: "9px solid rgba(217, 47, 31, 0.85)",
              }}
            />
            <div
              style={{
                position: "absolute",
                width: 32,
                height: 32,
                borderRadius: 9999,
                background: "#d92f1f",
                transform: "translate(14px, -12px)",
              }}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", marginLeft: 44 }}>
            <div
              style={{
                fontFamily: "Instrument Sans",
                fontWeight: 700,
                fontSize: 110,
                lineHeight: 1,
                letterSpacing: "-0.03em",
              }}
            >
              Gluttony
            </div>
            <div
              style={{
                marginTop: 22,
                fontSize: 42,
                fontWeight: 400,
                color: "#524c45",
                letterSpacing: "-0.01em",
              }}
            >
              What you ate, where you ate it.
            </div>
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 96,
            bottom: 52,
            display: "flex",
            alignItems: "center",
            gap: 14,
            fontSize: 28,
            fontWeight: 600,
            color: "#524c45",
            letterSpacing: "0.02em",
          }}
        >
          <div
            style={{
              width: 12,
              height: 12,
              borderRadius: 9999,
              background: "#d92f1f",
            }}
          />
          eat · note · return
        </div>
        <div
          style={{
            position: "absolute",
            right: 96,
            bottom: 56,
            fontSize: 26,
            fontWeight: 400,
            color: "#7a746c",
            fontFamily: "DM Sans",
          }}
        >
          gluttony.psydevx.app
        </div>
      </div>
    ),
    {
      width: size.width,
      height: size.height,
      fonts,
    },
  );
}
