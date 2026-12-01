import { NextRequest, NextResponse } from "next/server";
import { getInnertube, mapMusicItemToTrack } from "@/lib/innertube";
import type { TrackItem } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() || "";

  try {
    const yt = await getInnertube();

    if (!q) {
      const home = await yt.music.getHomeFeed();
      const tracks: TrackItem[] = [];
      const seen = new Set<string>();

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const sections: any[] = Array.isArray(home?.sections) ? home.sections : [];
      for (const section of sections) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const contents: any[] = Array.isArray(section?.contents)
          ? section.contents
          : [];
        for (const item of contents) {
          const track = mapMusicItemToTrack(item);
          if (track && !seen.has(track.videoId)) {
            seen.add(track.videoId);
            tracks.push(track);
          }
          if (tracks.length >= 24) break;
        }
        if (tracks.length >= 24) break;
      }

      return NextResponse.json({ tracks, mode: "home" });
    }

    const searchRes = await yt.music.search(q, { type: "song" });
    const tracks: TrackItem[] = [];
    const seen = new Set<string>();

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawSearch = searchRes as any;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const shelves: any[] = Array.isArray(rawSearch?.songs?.contents)
      ? rawSearch.songs.contents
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
          tracks.push(track);
        }
      }
    }

    if (tracks.length < 5) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const videoRes = (await yt.music.search(q, { type: "video" })) as any;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const vShelves: any[] = Array.isArray(videoRes?.videos?.contents)
        ? videoRes.videos.contents
        : Array.isArray(videoRes?.contents)
          ? videoRes.contents
          : Array.isArray(videoRes?.results)
            ? videoRes.results
            : [];
      for (const shelf of vShelves) {
        const items = Array.isArray(shelf?.contents) ? shelf.contents : [shelf];
        for (const item of items) {
          const track = mapMusicItemToTrack(item);
          if (track && !seen.has(track.videoId)) {
            seen.add(track.videoId);
            tracks.push(track);
          }
        }
      }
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
