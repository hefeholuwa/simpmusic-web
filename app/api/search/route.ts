import { NextRequest, NextResponse } from "next/server";
import { getInnertube, mapMusicItemToTrack } from "@/lib/innertube";
import type { TrackItem } from "@/lib/types";

export const runtime = "nodejs";

const GOSPEL_KEYWORDS = [
  "gospel",
  "worship",
  "praise",
  "hymn",
  "christian",
  "jesus",
  "christ",
  "holy spirit",
  "adullam",
  "hillsong",
  "elevation",
  "maverick city",
  "bethel",
  "dunsin",
  "sinach",
  "nathaniel bassey",
  "mercy chinwo",
  "moses bliss",
  "tasha cobbs",
  "cece winans",
  "kirk franklin",
  "theophilus sunday",
];

function buildGospelQuery(raw: string): string {
  const lower = raw.toLowerCase();
  if (GOSPEL_KEYWORDS.some((kw) => lower.includes(kw))) {
    return raw;
  }
  return `${raw} gospel`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractTracksFromSearch(rawSearch: any, seen: Set<string>, out: TrackItem[]) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const shelves: any[] = Array.isArray(rawSearch?.songs?.contents)
    ? rawSearch.songs.contents
    : Array.isArray(rawSearch?.videos?.contents)
      ? rawSearch.videos.contents
      : Array.isArray(rawSearch?.contents)
        ? rawSearch.contents
        : Array.isArray(rawSearch?.results)
          ? rawSearch.results
          : [];

  for (const shelf of shelves) {
    const items = Array.isArray(shelf?.contents) ? shelf.contents : [shelf];
    for (const item of items) {
      const track = mapMusicItemToTrack(item);
      if (track && !seen.has(track.videoId)) {
        seen.add(track.videoId);
        out.push(track);
      }
    }
  }
}

const MOOD_QUERIES: Record<string, string[]> = {
  soaking: [
    "deep soaking worship prayer music",
    "spontaneous worship soaking",
  ],
  praise: [
    "afro gospel praise worship upbeat",
    "african gospel praise medley",
  ],
  urban: [
    "Kirk Franklin CeCe Winans Tasha Cobbs",
    "Maverick City Music Chandler Moore",
  ],
  hymns: [
    "classic christian hymns worship",
    "gospel choir traditional hymns",
  ],
};

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() || "";
  const gospelOnly = request.nextUrl.searchParams.get("gospel") !== "false";
  const mood = request.nextUrl.searchParams.get("mood")?.trim() || "all";

  try {
    const yt = await getInnertube();

    if (!q) {
      const tracks: TrackItem[] = [];
      const seen = new Set<string>();

      const queries =
        mood !== "all" && MOOD_QUERIES[mood]
          ? MOOD_QUERIES[mood]
          : [
              "CeCe Winans Kirk Franklin Tasha Cobbs",
              "Hillsong Elevation Worship Maverick City",
              "african gospel worship praise",
            ];

      const results = await Promise.all(
        queries.map((mq) => yt.music.search(mq, { type: "song" }))
      );

      const buckets: TrackItem[][] = results.map((res) => {
        const list: TrackItem[] = [];
        extractTracksFromSearch(res, new Set(), list);
        return list;
      });

      const maxLen = Math.max(...buckets.map((b) => b.length));
      for (let i = 0; i < maxLen && tracks.length < 24; i++) {
        for (const bucket of buckets) {
          const item = bucket[i];
          if (item && !seen.has(item.videoId)) {
            seen.add(item.videoId);
            tracks.push(item);
            if (tracks.length >= 24) break;
          }
        }
      }

      return NextResponse.json({ tracks, mode: "home" });
    }

    const effectiveQuery = gospelOnly ? buildGospelQuery(q) : q;
    const searchRes = await yt.music.search(effectiveQuery, { type: "song" });
    const tracks: TrackItem[] = [];
    const seen = new Set<string>();

    extractTracksFromSearch(searchRes, seen, tracks);

    if (tracks.length < 5) {
      const videoRes = await yt.music.search(effectiveQuery, { type: "video" });
      extractTracksFromSearch(videoRes, seen, tracks);
    }

    return NextResponse.json({ tracks: tracks.slice(0, 30), mode: "search" });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json(
      { error: "Failed to search YouTube Music", tracks: [] },
      { status: 500 }
    );
  }
}
