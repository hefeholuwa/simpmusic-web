import type { LyricLine, LyricsResult } from "../types";

function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];
  const regex = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/;

  for (const raw of lrc.split(/\r?\n/)) {
    const match = regex.exec(raw.trim());
    if (!match) continue;
    const min = Number(match[1]);
    const sec = Number(match[2]);
    const frac = match[3] ? match[3].padEnd(3, "0").slice(0, 3) : "000";
    const ms = min * 60 * 1000 + sec * 1000 + Number(frac);
    const text = match[4].trim();
    if (text) {
      lines.push({ timeMs: ms, text });
    }
  }
  return lines.sort((a, b) => a.timeMs - b.timeMs);
}

export async function fetchLyrics(
  title: string,
  artist: string,
  durationSeconds?: number
): Promise<LyricsResult> {
  try {
    const cleanTitle = title.replace(/\s*\(.*?\)\s*|\s*\[.*?\]\s*/g, "").trim();
    const params = new URLSearchParams({
      track_name: cleanTitle || title,
      artist_name: artist,
    });
    if (durationSeconds) {
      params.set("duration", String(Math.round(durationSeconds)));
    }

    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      if (data.instrumental) {
        return { synced: [], plain: null, instrumental: true };
      }
      if (data.syncedLyrics) {
        return {
          synced: parseLrc(data.syncedLyrics),
          plain: data.plainLyrics || null,
        };
      }
      if (data.plainLyrics) {
        return { synced: [], plain: data.plainLyrics };
      }
    }

    const searchParams = new URLSearchParams({
      q: `${cleanTitle || title} ${artist}`.trim(),
    });
    const searchRes = await fetch(
      `https://lrclib.net/api/search?${searchParams.toString()}`
    );
    if (searchRes.ok) {
      const list = await searchRes.json();
      if (Array.isArray(list) && list.length > 0) {
        const hit =
          list.find((item) => item?.syncedLyrics) ||
          list.find((item) => item?.plainLyrics);
        if (hit?.syncedLyrics) {
          return {
            synced: parseLrc(hit.syncedLyrics),
            plain: hit.plainLyrics || null,
          };
        }
        if (hit?.plainLyrics) {
          return { synced: [], plain: hit.plainLyrics };
        }
      }
    }
  } catch {
    // Ignore lyrics network errors
  }
  return { synced: [], plain: null };
}
