import { ImageResponse } from "next/og";
import { count, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { pollOptions, pollRooms } from "@/db/schema";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "A Gluttony room — vote on where to eat";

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

/** Long titles have to shrink or they'll overflow the card. */
function titleSize(title: string): number {
  if (title.length > 60) return 56;
  if (title.length > 38) return 72;
  if (title.length > 22) return 90;
  return 104;
}

/**
 * The share card *is* the growth surface — this link gets pasted into group
 * chats, and a text-only preview is what a dead link looks like. Shows the
 * room's real title, choice count and whether voting is still open.
 */
export default async function RoomOpengraphImage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;

  const [row] = await db
    .select({ id: pollRooms.id, title: pollRooms.title, status: pollRooms.status })
    .from(pollRooms)
    .where(eq(pollRooms.code, code))
    .limit(1);

  const [counted] = row
    ? await db
        .select({ n: count() })
        .from(pollOptions)
        .where(eq(pollOptions.roomId, row.id))
    : [];

  const title = row?.title ?? "Where are we eating?";
  const open = row ? row.status === "open" : true;
  const choices = Number(counted?.n ?? 0);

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
          flexDirection: "column",
          justifyContent: "center",
          background: "#f2f0ec",
          color: "#141210",
          position: "relative",
          overflow: "hidden",
          padding: "0 96px",
          fontFamily: "DM Sans",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -160,
            right: -140,
            width: 620,
            height: 620,
            borderRadius: 9999,
            background: "rgba(217, 47, 31, 0.16)",
            filter: "blur(70px)",
          }}
        />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontSize: 30,
            fontWeight: 600,
            letterSpacing: "0.04em",
            textTransform: "uppercase",
            color: open ? "#0f766e" : "#7a746c",
          }}
        >
          <div
            style={{
              width: 16,
              height: 16,
              borderRadius: 9999,
              background: open ? "#0f766e" : "#a8a29a",
            }}
          />
          {open ? "Voting open" : "Voting closed"}
        </div>

        <div
          style={{
            marginTop: 26,
            fontFamily: "Instrument Sans",
            fontWeight: 700,
            fontSize: titleSize(title),
            lineHeight: 1.05,
            letterSpacing: "-0.03em",
            maxWidth: 1000,
          }}
        >
          {title}
        </div>

        <div
          style={{
            marginTop: 30,
            fontSize: 40,
            fontWeight: 400,
            color: "#524c45",
            letterSpacing: "-0.01em",
          }}
        >
          {choices > 0
            ? `${choices} choices · tap to cast your vote`
            : "Tap to cast your vote"}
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
          <div style={{ width: 12, height: 12, borderRadius: 9999, background: "#d92f1f" }} />
          Gluttony · no sign-up to vote
        </div>
      </div>
    ),
    {
      width: size.width,
      height: size.height,
      fonts: fonts.length ? fonts : undefined,
    },
  );
}
