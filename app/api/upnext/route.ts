import { NextRequest, NextResponse } from "next/server";
import { getInnertube, mapMusicItemToTrack } from "@/lib/innertube";
import type { TrackItem } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const videoId = request.nextUrl.searchParams.get("videoId")?.trim();
  if (!videoId) {
    return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
  }

  try {
    const yt = await getInnertube();
    const upNext = await yt.music.getUpNext(videoId);
    const tracks: TrackItem[] = [];
    const seen = new Set<string>([videoId]);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const contents: any[] = Array.isArray(upNext?.contents) ? upNext.contents : [];
    for (const item of contents) {
      const track = mapMusicItemToTrack(item);
      if (track && !seen.has(track.videoId)) {
        seen.add(track.videoId);
        tracks.push(track);
      }
    }

    return NextResponse.json({ tracks });
  } catch (error) {
    console.error("UpNext API error:", error);
    return NextResponse.json({ tracks: [] });
  }
}
