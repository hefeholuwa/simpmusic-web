import { Platform } from "react-native";
import type { GospelMood, TrackItem } from "../types";

const WEB_LOCAL_API =
  process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

const YTMUSIC_CONTEXT = {
  client: {
    clientName: "WEB_REMIX",
    clientVersion: "1.20241118.01.00",
    hl: "en",
    gl: "US",
  },
};

const VISIONOS_CONTEXT = {
  client: {
    clientName: "VISIONOS",
    clientVersion: "0.1",
    deviceMake: "Apple",
    deviceModel: "RealityDevice14,1",
    osName: "visionOS",
    osVersion: "1.3.21O771",
    hl: "en",
    gl: "US",
  },
};

const IOS_CONTEXT = {
  client: {
    clientName: "IOS",
    clientVersion: "20.10.4",
    deviceMake: "Apple",
    deviceModel: "iPhone16,2",
    osName: "iPhone",
    osVersion: "18.3.2.22D82",
    hl: "en",
    gl: "US",
  },
};

const IOS_USER_AGENT =
  "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)";

let cachedVisitorData: string | null = null;

async function getVisitorData(): Promise<string | undefined> {
  if (cachedVisitorData) return cachedVisitorData;
  try {
    const res = await fetch(
      "https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "WEB",
              clientVersion: "2.20250312.04.00",
              hl: "en",
              gl: "US",
            },
          },
        }),
      }
    );
    if (!res.ok) return undefined;
    const data = await res.json();
    const vd = data?.responseContext?.visitorData;
    if (typeof vd === "string" && vd) {
      cachedVisitorData = vd;
      return vd;
    }
  } catch {
    // Ignore visitor_id errors
  }
  return undefined;
}

const GOSPEL_KEYWORDS = [
  "gospel",
  "worship",
  "praise",
  "hymn",
  "christian",
  "jesus",
  "christ",
  "holy spirit",
  "god",
  "lord",
  "grace",
  "mercy",
  "hallelujah",
  "halleluyah",
  "hosanna",
  "yahweh",
  "jehovah",
  "elohim",
  "adonai",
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
  "sunmisola",
  "victoria orenze",
  "judikay",
  "frank edwards",
  "ada ehi",
  "tim godfrey",
  "limoblaze",
  "chandler moore",
  "brandon lake",
  "phil wickham",
  "kim walker",
  "travis greene",
  "jonathan mcreynolds",
  "donnie mcclurkin",
  "yolanda adams",
  "fred hammond",
  "upperroom",
  "planetshakers",
  "bible",
  "psalm",
  "proverbs",
  "scripture",
  "testament",
  "sermon",
  "preaching",
  "prayer",
  "declaration",
  "prophetic",
  "devotion",
];

const BIBLE_BOOK_WORDS = [
  "genesis", "exodus", "leviticus", "numbers", "deuteronomy", "joshua", "judges", "ruth",
  "samuel", "kings", "chronicles", "ezra", "nehemiah", "esther", "job", "psalm", "proverbs",
  "ecclesiastes", "solomon", "isaiah", "jeremiah", "lamentations", "ezekiel", "daniel",
  "hosea", "joel", "amos", "obadiah", "jonah", "micah", "nahum", "habakkuk", "zephaniah",
  "haggai", "zechariah", "malachi", "matthew", "mark", "luke", "john", "acts", "romans",
  "corinthians", "galatians", "ephesians", "philippians", "colossians", "thessalonians",
  "timothy", "titus", "philemon", "hebrews", "james", "peter", "jude", "revelation",
  "kjv", "niv", "esv", "nlt", "nkjv", "bible",
];

function isRealBibleTrack(track: TrackItem): boolean {
  const title = track.title.toLowerCase();
  if (
    title.includes("introduction") ||
    title.includes("preface") ||
    title.includes("copyright") ||
    title === "chapter one"
  ) {
    return false;
  }
  if (track.durationSeconds !== undefined && track.durationSeconds < 90) {
    return false;
  }
  return BIBLE_BOOK_WORDS.some((b) => title.includes(b));
}

function isRealPraiseTrack(track: TrackItem): boolean {
  const title = track.title.toLowerCase();
  if (
    title.includes("mixtape") ||
    title.includes("full mix") ||
    title.includes("playlist 202") ||
    title.includes("praise mix 202")
  ) {
    return false;
  }
  if (track.durationSeconds !== undefined && track.durationSeconds > 900) {
    return false;
  }
  return true;
}

function isRealHymnTrack(track: TrackItem): boolean {
  const title = track.title.toLowerCase();
  if (title.includes("soaking") || title.includes("mixtape")) {
    return false;
  }
  if (track.durationSeconds !== undefined && track.durationSeconds > 900) {
    return false;
  }
  return true;
}

function isRealPrayerTrack(track: TrackItem): boolean {
  const haystack = `${track.title} ${track.artist}`.toLowerCase();
  return [
    "prayer",
    "pray",
    "declaration",
    "decree",
    "prophetic",
    "devotion",
    "warfare",
    "intercession",
    "psalm",
    "nsppd",
    "selman",
    "olukoya",
    "osayi",
    "jerry eze",
    "exhortation",
  ].some((kw) => haystack.includes(kw));
}

function isLikelyGospelTrack(track: TrackItem): boolean {
  const haystack = `${track.title} ${track.artist} ${track.album || ""}`.toLowerCase();
  return GOSPEL_KEYWORDS.some((kw) => haystack.includes(kw));
}

const MOOD_QUERIES: Record<GospelMood, string[][]> = {
  all: [
    [
      "top gospel worship songs",
      "new christian worship music",
      "african gospel praise worship",
    ],
  ],
  soaking: [
    [
      "Theophilus Sunday Dunsin Oyekan Victoria Orenze worship",
      "UpperRoom soaking worship live",
      "Yinka Okeleye Sunmisola Agbebi worship",
    ],
    [
      "William Augusto soaking in His presence",
      "Bethel Music spontaneous worship",
    ],
  ],
  praise: [
    [
      "Mercy Chinwo Moses Bliss Limoblaze",
      "Tim Godfrey Frank Edwards Ada Ehi",
      "Nathaniel Bassey Sinach Eben praise",
    ],
    [
      "Bidemi Olaoba Tope Alabi Neon Adejo",
      "Joe Praize Judikay Prospa Ochimana",
    ],
  ],
  urban: [
    ["Kirk Franklin CeCe Winans Tasha Cobbs", "Maverick City Music Chandler Moore"],
    ["Travis Greene Jonathan McReynolds", "Kierra Sheard Jekalyn Carr"],
  ],
  hymns: [
    [
      "Amazing Grace How Great Thou Art gospel hymn",
      "It Is Well With My Soul Great Is Thy Faithfulness hymn",
      "Blessed Assurance Holy Holy Holy choir hymn",
    ],
    [
      "traditional christian hymns choir",
      "In Christ Alone Be Thou My Vision hymn",
    ],
  ],
  bible: [
    [
      "Audio Bible Book of Psalms KJV",
      "Audio Bible Book of John KJV",
      "Audio Bible Book of Genesis KJV",
    ],
    [
      "Audio Bible Book of Proverbs KJV",
      "Audio Bible Book of Romans KJV",
      "Audio Bible Book of Matthew KJV",
    ],
  ],
  sermons: [
    ["christian sermon preaching full message", "Apostle Joshua Selman sermon"],
    ["gospel teaching faith sermon", "Bishop David Oyedepo Pastor Jerry Eze"],
  ],
  prayers: [
    [
      "Pastor Jerry Eze NSPPD prayer declarations",
      "Apostle Joshua Selman prophetic declarations prayer",
      "morning prayer declarations scripture",
    ],
    [
      "midnight warfare prayer Dr D.K Olukoya",
      "christian daily devotion prayer",
    ],
  ],
  videos: [
    [
      "live gospel worship concert official video",
      "Nathaniel Bassey Dunsin Oyekan live video",
      "Maverick City Elevation Worship live video",
    ],
    [
      "Mercy Chinwo Moses Bliss official gospel video",
      "Sinach Ada Ehi official music video",
    ],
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

async function rawYtMusicSearch(
  query: string,
  includeVideos = false
): Promise<TrackItem[]> {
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
        ...(includeVideos
          ? {}
          : { params: "EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D" }),
      }),
    }
  );
  if (!res.ok) return [];
  const data = await res.json();
  const out: TrackItem[] = [];
  collectMusicItems(data, out, new Set());
  return out;
}

function proxyArtworkIfWeb(url: string): string {
  if (Platform.OS !== "web" || !url) return url;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return `${WEB_LOCAL_API}/api/artwork?url=${encodeURIComponent(url)}`;
  }
  return url;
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
    const raw: TrackItem[] = Array.isArray(data.tracks) ? data.tracks : [];
    return raw.map((t) => ({ ...t, thumbnail: proxyArtworkIfWeb(t.thumbnail) }));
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
    const raw: TrackItem[] = Array.isArray(data.tracks) ? data.tracks : [];
    return {
      tracks: raw.map((t) => ({ ...t, thumbnail: proxyArtworkIfWeb(t.thumbnail) })),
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

  const buckets = await Promise.all(
    queries.map((q) => rawYtMusicSearch(q, mood === "bible" || mood === "videos"))
  );
  const tracks: TrackItem[] = [];
  const seen = new Set<string>();
  const limit = mood === "all" ? 26 : page === 1 ? 60 : 40;
  const maxLen = Math.max(0, ...buckets.map((b) => b.length));

  for (let i = 0; i < maxLen && tracks.length < limit; i++) {
    for (const bucket of buckets) {
      const item = bucket[i];
      if (
        item &&
        !seen.has(item.videoId) &&
        (mood !== "all" || isLikelyGospelTrack(item)) &&
        (mood !== "bible" || isRealBibleTrack(item)) &&
        (mood !== "praise" || isRealPraiseTrack(item)) &&
        (mood !== "hymns" || isRealHymnTrack(item)) &&
        (mood !== "prayers" || isRealPrayerTrack(item))
      ) {
        seen.add(item.videoId);
        tracks.push(item);
        if (tracks.length >= limit) break;
      }
    }
  }

  return { tracks, hasMore: mood !== "all" && tracks.length >= 10 };
}

export async function resolveMobileAudioUrl(
  videoId: string
): Promise<string | null> {
  if (Platform.OS === "web") {
    return `${WEB_LOCAL_API}/api/stream?videoId=${encodeURIComponent(videoId)}`;
  }

  const visitorData = await getVisitorData();
  const attempts = [
    {
      client: VISIONOS_CONTEXT.client,
      ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
    },
    {
      client: IOS_CONTEXT.client,
      ua: IOS_USER_AGENT,
    },
    {
      client: {
        clientName: "ANDROID",
        clientVersion: "19.09.37",
        androidSdkVersion: 30,
        hl: "en",
        gl: "US",
      },
      ua: "com.google.android.youtube/19.09.37 (Linux; U; Android 11) gzip",
    },
  ];

  for (const attempt of attempts) {
    try {
      const res = await fetch(
        "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": attempt.ua,
            ...(visitorData ? { "X-Goog-Visitor-Id": visitorData } : {}),
          },
          body: JSON.stringify({
            context: {
              client: {
                ...attempt.client,
                ...(visitorData ? { visitorData } : {}),
              },
            },
            videoId,
          }),
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const adaptive: any[] = data?.streamingData?.adaptiveFormats || [];
      const audioFormats = adaptive.filter(
        (f) =>
          typeof f?.mimeType === "string" &&
          f.mimeType.startsWith("audio/") &&
          f.url
      );
      const m4a =
        audioFormats.find((f) => f.mimeType.includes("audio/mp4")) ||
        audioFormats[0];
      if (m4a?.url) return m4a.url;

      // Fallback to progressive formats if adaptiveFormats had no direct URL
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const progressive: any[] = data?.streamingData?.formats || [];
      const progPlayable = progressive.find(
        (f) => typeof f?.url === "string" && f.url
      );
      if (progPlayable?.url) return progPlayable.url;
    } catch {
      // Try next client
    }
  }
  return null;
}

export async function resolveMobileVideoUrl(
  videoId: string,
  progressiveOnly = false
): Promise<string | null> {
  if (Platform.OS === "web") return null;

  const visitorData = await getVisitorData();
  const attempts = [
    {
      client: VISIONOS_CONTEXT.client,
      ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
    },
    {
      client: IOS_CONTEXT.client,
      ua: IOS_USER_AGENT,
    },
  ];

  for (const attempt of attempts) {
    try {
      const res = await fetch(
        "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "User-Agent": attempt.ua,
            ...(visitorData ? { "X-Goog-Visitor-Id": visitorData } : {}),
          },
          body: JSON.stringify({
            context: {
              client: {
                ...attempt.client,
                ...(visitorData ? { visitorData } : {}),
              },
            },
            videoId,
          }),
        }
      );
      if (!res.ok) continue;
      const data = await res.json();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const progressive: any[] = data?.streamingData?.formats || [];
      const progPlayable = progressive.find(
        (f) => typeof f?.url === "string" && f.url
      );
      if (progPlayable?.url) return progPlayable.url;

      if (!progressiveOnly) {
        const hls = data?.streamingData?.hlsManifestUrl;
        if (typeof hls === "string" && hls.startsWith("http")) {
          return hls;
        }
      }
    } catch {
      // Try next client
    }
  }
  return null;
}
