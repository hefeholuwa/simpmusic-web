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

const MOOD_QUERIES: Record<string, string[][]> = {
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
  "mercy gospel",
  "joyful praise",
  "cross worship",
  "heavenly worship",
];

function getQueriesForPage(mood: string, page: number): string[] {
  const moodPages = MOOD_QUERIES[mood] || MOOD_QUERIES.all;
  if (page <= moodPages.length) {
    return moodPages[page - 1];
  }
  const offset = (page - moodPages.length - 1) * 2;
  const t1 = ENDLESS_THEMES[offset % ENDLESS_THEMES.length];
  const t2 = ENDLESS_THEMES[(offset + 1) % ENDLESS_THEMES.length];
  const suffix =
    mood === "soaking"
      ? "soaking instrumental"
      : mood === "praise"
        ? "afro praise"
        : mood === "urban"
          ? "urban gospel"
          : mood === "hymns"
            ? "hymn choir"
            : "gospel";
  return [`${t1} ${suffix}`, `${t2} ${suffix}`];
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() || "";
  const gospelOnly = request.nextUrl.searchParams.get("gospel") !== "false";
  const mood = request.nextUrl.searchParams.get("mood")?.trim() || "all";
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || "1") || 1);

  try {
    const yt = await getInnertube();

    if (!q) {
      const tracks: TrackItem[] = [];
      const seen = new Set<string>();

      const queries = getQueriesForPage(mood, page);

      const results = await Promise.all(
        queries.map((mq) =>
          yt.music.search(mq, {
            type: mood === "bible" || mood === "videos" ? "video" : "song",
          })
        )
      );

      const buckets: TrackItem[][] = results.map((res) => {
        const list: TrackItem[] = [];
        extractTracksFromSearch(res, new Set(), list);
        return list;
      });

      const limit = mood === "all" ? 26 : page === 1 ? 60 : 40;
      const maxLen = Math.max(...buckets.map((b) => b.length));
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

      return NextResponse.json({
        tracks,
        mode: "home",
        page,
        hasMore: mood !== "all" && tracks.length >= 10,
      });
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
