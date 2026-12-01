import { Innertube, UniversalCache } from "youtubei.js";
import type { TrackItem } from "./types";

const globalForInnertube = globalThis as unknown as {
  innertubePromise?: Promise<Innertube>;
};

export function getInnertube(): Promise<Innertube> {
  if (!globalForInnertube.innertubePromise) {
    globalForInnertube.innertubePromise = Innertube.create({
      cache: new UniversalCache(false),
      generate_session_locally: true,
    }).catch((err) => {
      globalForInnertube.innertubePromise = undefined;
      throw err;
    });
  }
  return globalForInnertube.innertubePromise;
}

export function upgradeThumbnail(url?: string): string {
  if (!url) return "";
  if (
    (url.includes("lh3.googleusercontent.com") ||
      url.includes("yt3.googleusercontent.com")) &&
    url.includes("=w")
  ) {
    return url.replace(/=w\d+-h\d+[^&]*/, "=w544-h544-l90-rj");
  }
  if (url.includes("i.ytimg.com")) {
    return url.replace(/\/(default|mqdefault|hqdefault|sddefault)\.(jpg|webp)/, "/hqdefault.$2");
  }
  return url;
}

export function parseDurationToSeconds(text?: string): number | undefined {
  if (!text) return undefined;
  const parts = text.split(":").map((p) => Number(p.trim()));
  if (parts.some((n) => Number.isNaN(n))) return undefined;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return undefined;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function mapMusicItemToTrack(item: any): TrackItem | null {
  const videoId = item?.id || item?.video_id;
  if (!videoId || typeof videoId !== "string") return null;

  const title =
    typeof item?.title === "string"
      ? item.title
      : item?.title?.text || item?.name || "Unknown Track";

  const artistsArr = Array.isArray(item?.artists)
    ? item.artists
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((a: any) => a?.name || a?.text)
        .filter(Boolean)
    : [];
  const artist =
    artistsArr.length > 0
      ? artistsArr.join(", ")
      : item?.author?.name ||
        item?.authors?.[0]?.name ||
        item?.subtitle?.text ||
        "Unknown Artist";

  const album =
    typeof item?.album === "string" ? item.album : item?.album?.name || undefined;

  const durationText =
    typeof item?.duration === "string"
      ? item.duration
      : item?.duration?.text || undefined;

  const durationSeconds =
    typeof item?.duration?.seconds === "number"
      ? item.duration.seconds
      : parseDurationToSeconds(durationText);

  const thumbs = Array.isArray(item?.thumbnails)
    ? item.thumbnails
    : Array.isArray(item?.thumbnail)
      ? item.thumbnail
      : Array.isArray(item?.thumbnail?.contents)
        ? item.thumbnail.contents
        : [];
  const bestThumb =
    thumbs.length > 0
      ? [...thumbs].sort((a, b) => (b?.width || 0) - (a?.width || 0))[0]?.url
      : "";
  const rawThumb =
    bestThumb || (typeof item?.thumbnail === "string" ? item.thumbnail : "");

  return {
    videoId,
    title,
    artist,
    album,
    durationText,
    durationSeconds,
    thumbnail: upgradeThumbnail(rawThumb),
  };
}
