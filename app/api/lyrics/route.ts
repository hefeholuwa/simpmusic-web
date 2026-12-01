import { NextRequest, NextResponse } from "next/server";
import type { LyricLine, LyricsResponse } from "@/lib/types";

export const runtime = "nodejs";

function parseLrc(lrcText: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{2,3}))?\](.*)$/;

  for (const rawLine of lrcText.split(/\r?\n/)) {
    const match = rawLine.trim().match(regex);
    if (!match) continue;
    const mins = Number(match[1]);
    const secs = Number(match[2]);
    const frac = match[3] ? Number(match[3].padEnd(3, "0")) : 0;
    const text = match[4].trim();
    if (!text) continue;
    const timeMs = mins * 60_000 + secs * 1_000 + frac;
    lines.push({ timeMs, text });
  }

  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

export async function GET(request: NextRequest) {
  const title = request.nextUrl.searchParams.get("title")?.trim() || "";
  const artist = request.nextUrl.searchParams.get("artist")?.trim() || "";
  const duration = request.nextUrl.searchParams.get("duration")?.trim() || "";

  if (!title) {
    return NextResponse.json({ error: "Missing title" }, { status: 400 });
  }

  try {
    const primaryArtist = artist.split(",")[0].trim();
    const params = new URLSearchParams({
      track_name: title,
      artist_name: primaryArtist,
    });
    if (duration && !Number.isNaN(Number(duration))) {
      params.set("duration", String(Math.round(Number(duration))));
    }

    let res = await fetch(`https://lrclib.net/api/get?${params.toString()}`, {
      headers: { "User-Agent": "SimpMusicWeb/1.0 (https://github.com/maxrave-dev/SimpMusic)" },
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let data: any = null;
    if (res.ok) {
      data = await res.json();
    } else {
      const searchParams = new URLSearchParams({
        q: `${title} ${primaryArtist}`.trim(),
      });
      res = await fetch(
        `https://lrclib.net/api/search?${searchParams.toString()}`,
        {
          headers: {
            "User-Agent": "SimpMusicWeb/1.0 (https://github.com/maxrave-dev/SimpMusic)",
          },
        }
      );
      if (res.ok) {
        const list = await res.json();
        if (Array.isArray(list) && list.length > 0) {
          // Prefer a result that has syncedLyrics
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          data = list.find((item: any) => Boolean(item.syncedLyrics)) || list[0];
        }
      }
    }

    if (!data) {
      const empty: LyricsResponse = {
        synced: [],
        plain: null,
        source: "lrclib",
      };
      return NextResponse.json(empty);
    }

    const synced = data.syncedLyrics ? parseLrc(data.syncedLyrics) : [];
    const payload: LyricsResponse = {
      synced,
      plain: data.plainLyrics || null,
      source: "lrclib",
      instrumental: Boolean(data.instrumental),
    };

    return NextResponse.json(payload);
  } catch (error) {
    console.error("Lyrics API error:", error);
    return NextResponse.json(
      { synced: [], plain: null, source: "lrclib" },
      { status: 500 }
    );
  }
}
