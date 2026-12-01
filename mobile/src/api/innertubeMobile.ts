import { Platform } from "react-native";
import type { GospelMood, TrackItem } from "../types";

const WEB_LOCAL_API = "http://localhost:3000";

const YTMUSIC_CONTEXT = {
  client: {
    clientName: "WEB_REMIX",
    clientVersion: "1.20241118.01.00",
    hl: "en",
    gl: "US",
  },
};

const IOS_CONTEXT = {
  client: {
    clientName: "IOS",
    clientVersion: "19.29.1",
    deviceMake: "Apple",
    deviceModel: "iPhone16,2",
    osName: "iOS",
    osVersion: "17.5.1.21F90",
    hl: "en",
    gl: "US",
  },
};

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

const MOOD_QUERIES: Record<GospelMood, string[][]> = {
  all: [
    [
      "CeCe Winans Kirk Franklin Tasha Cobbs",
      "Hillsong Elevation Worship Maverick City",
      "african gospel worship praise",
    ],
    [
      "gospel choir live worship",
      "Bethel Music Phil Wickham Brandon Lake",
      "nigerian gospel praise worship",
    ],
    [
      "Donnie McClurkin Yolanda Adams Fred Hammond",
      "christian acoustic worship",
      "Sinach Nathaniel Bassey Mercy Chinwo",
    ],
  ],
  soaking: [
    ["deep soaking worship prayer music", "spontaneous worship soaking"],
    ["instrumental soaking worship piano", "UpperRoom soaking worship"],
  ],
  praise: [
    ["afro gospel praise worship upbeat", "african gospel praise medley"],
    ["nigerian praise party gospel", "upbeat gospel celebration songs"],
  ],
  urban: [
    ["Kirk Franklin CeCe Winans Tasha Cobbs", "Maverick City Music Chandler Moore"],
    ["Travis Greene Jonathan McReynolds", "Kierra Sheard Jekalyn Carr"],
  ],
  hymns: [
    ["classic christian hymns worship", "gospel choir traditional hymns"],
    ["amazing grace hymns choir", "hymns of faith acoustic"],
  ],
};

const ENDLESS_THEMES = [
  "grace worship",
  "holy spirit worship",
  "revival gospel",
  "thanksgiving praise",
  "victory gospel song",
  "hallelujah worship",
  "hosanna praise",
  "surrender worship",
  "peaceful worship",
  "faith gospel",
  "glory worship",
  "anointing worship",
];

function upgradeThumb(url?: string): string {
  if (!url) return "";
  if (
    (url.includes("lh3.googleusercontent.com") ||
      url.includes("yt3.googleusercontent.com")) &&
    url.includes("=w")
  ) {
    return url.replace(/=w\d+-h\d+[^&]*/, "=w544-h544-l90-rj");
  }
  return url;
}

function parseDurationSeconds(text?: string): number | undefined {
  if (!text) return undefined;
  const parts = text.split(":").map((p) => Number(p.trim()));
  if (parts.some((n) => Number.isNaN(n))) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function collectMusicItems(node: any, out: TrackItem[], seen: Set<string>) {
  if (!node || typeof node !== "object") return;

  if (Array.isArray(node)) {
    for (const item of node) collectMusicItems(item, out, seen);
    return;
  }

  const renderer = node.musicResponsiveListItemRenderer;
  if (renderer) {
    const videoId =
      renderer?.playlistItemData?.videoId ||
      renderer?.overlay?.musicItemThumbnailOverlayRenderer?.content
        ?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint
        ?.videoId;

    if (videoId && typeof videoId === "string" && !seen.has(videoId)) {
      const flexCols = renderer.flexColumns || [];
      const titleRuns =
        flexCols[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const title =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        titleRuns.map((r: any) => r.text).join("") || "Unknown Track";

      const subRuns =
        flexCols[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const subTexts = subRuns.map((r: any) => r.text).filter(Boolean);
      const durationCandidate = subTexts[subTexts.length - 1];
      const hasDuration = /^\d+:\d{2}(:\d{2})?$/.test(durationCandidate || "");
      const durationText = hasDuration ? durationCandidate : undefined;

      const artistParts = subTexts.filter(
        (t: string) =>
          t !== " • " &&
          t !== " & " &&
          t !== ", " &&
          t !== "Song" &&
          t !== "Video" &&
          t !== durationText
      );
      const artist = artistParts[0] || "Unknown Artist";

      const thumbs =
        renderer?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
      const bestThumb =
        thumbs.length > 0 ? thumbs[thumbs.length - 1]?.url : "";

      seen.add(videoId);
      out.push({
        videoId,
        title,
        artist,
        durationText,
        durationSeconds: parseDurationSeconds(durationText),
        thumbnail: upgradeThumb(bestThumb),
      });
    }
    return;
  }

  for (const key of Object.keys(node)) {
    collectMusicItems(node[key], out, seen);
  }
}

async function rawYtMusicSearch(query: string): Promise<TrackItem[]> {
  const res = await fetch(
    "https://music.youtube.com/youtubei/v1/search?prettyPrint=false",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15",
      },
      body: JSON.stringify({
        context: YTMUSIC_CONTEXT,
        query,
        params: "EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D", // Songs filter
      }),
    }
  );
  if (!res.ok) return [];
  const data = await res.json();
  const out: TrackItem[] = [];
  collectMusicItems(data, out, new Set());
  return out;
}

export async function searchMobileSongs(
  query: string,
  gospelOnly: boolean
): Promise<TrackItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  if (Platform.OS === "web") {
    const res = await fetch(
      `${WEB_LOCAL_API}/api/search?q=${encodeURIComponent(trimmed)}&gospel=${gospelOnly}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.tracks) ? data.tracks : [];
  }
  const lower = trimmed.toLowerCase();
  const effectiveQuery =
    gospelOnly && !GOSPEL_KEYWORDS.some((kw) => lower.includes(kw))
      ? `${trimmed} gospel`
      : trimmed;
  return rawYtMusicSearch(effectiveQuery);
}

export async function fetchMobileHomeFeed(
  mood: GospelMood,
  page: number
): Promise<{ tracks: TrackItem[]; hasMore: boolean }> {
  if (Platform.OS === "web") {
    const params = new URLSearchParams({ page: String(page) });
    if (mood !== "all") params.set("mood", mood);
    const res = await fetch(`${WEB_LOCAL_API}/api/search?${params.toString()}`);
    if (!res.ok) return { tracks: [], hasMore: false };
    const data = await res.json();
    return {
      tracks: Array.isArray(data.tracks) ? data.tracks : [],
      hasMore: Boolean(data.hasMore),
    };
  }
  const moodPages = MOOD_QUERIES[mood] || MOOD_QUERIES.all;
  let queries: string[];
  if (page <= moodPages.length) {
    queries = moodPages[page - 1];
  } else {
    const offset = (page - moodPages.length - 1) * 2;
    queries = [
      `${ENDLESS_THEMES[offset % ENDLESS_THEMES.length]} gospel`,
      `${ENDLESS_THEMES[(offset + 1) % ENDLESS_THEMES.length]} gospel`,
    ];
  }

  const buckets = await Promise.all(queries.map((q) => rawYtMusicSearch(q)));
  const tracks: TrackItem[] = [];
  const seen = new Set<string>();
  const limit = page === 1 ? 40 : 25;
  const maxLen = Math.max(0, ...buckets.map((b) => b.length));

  for (let i = 0; i < maxLen && tracks.length < limit; i++) {
    for (const bucket of buckets) {
      const item = bucket[i];
      if (item && !seen.has(item.videoId)) {
        seen.add(item.videoId);
        tracks.push(item);
        if (tracks.length >= limit) break;
      }
    }
  }

  return { tracks, hasMore: tracks.length > 0 };
}

export async function resolveMobileAudioUrl(
  videoId: string
): Promise<string | null> {
  if (Platform.OS === "web") {
    return `${WEB_LOCAL_API}/api/stream?videoId=${encodeURIComponent(videoId)}`;
  }
  try {
    const res = await fetch(
      "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent":
            "com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X;)",
        },
        body: JSON.stringify({
          context: IOS_CONTEXT,
          videoId,
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const formats: any[] = data?.streamingData?.adaptiveFormats || [];
    const audioFormats = formats.filter(
      (f) => typeof f?.mimeType === "string" && f.mimeType.startsWith("audio/") && f.url
    );
    const m4a =
      audioFormats.find((f) => f.mimeType.includes("audio/mp4")) ||
      audioFormats[0];
    return m4a?.url || null;
  } catch {
    return null;
  }
}
