import { NextRequest, NextResponse } from "next/server";
import { getInnertube } from "@/lib/innertube";

export const runtime = "nodejs";

interface CachedStream {
  streamUrl: string;
  mimeType: string;
  expiresAt: number;
}

const streamCache = new Map<string, CachedStream>();

async function resolveStream(videoId: string): Promise<CachedStream | null> {
  const cached = streamCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const yt = await getInnertube();
  let info = await yt.getBasicInfo(videoId, { client: "IOS" });
  let format = info.chooseFormat({
    type: "audio",
    quality: "best",
    format: "any",
  });

  let streamUrl = format?.url;
  if (!streamUrl) {
    info = await yt.getBasicInfo(videoId);
    format = info.chooseFormat({
      type: "audio",
      quality: "best",
      format: "any",
    });
    if (format) {
      streamUrl = format.url || (await format.decipher(yt.session.player));
    }
  }

  if (!format || !streamUrl) {
    return null;
  }

  const mimeType = (format.mime_type || "audio/mp4").split(";")[0].trim();
  const entry: CachedStream = {
    streamUrl,
    mimeType,
    expiresAt: Date.now() + 15 * 60 * 1000,
  };
  streamCache.set(videoId, entry);
  return entry;
}

export async function GET(request: NextRequest) {
  const videoId = request.nextUrl.searchParams.get("videoId")?.trim();
  if (!videoId) {
    return NextResponse.json({ error: "Missing videoId" }, { status: 400 });
  }

  try {
    let resolved = await resolveStream(videoId);
    if (!resolved) {
      return NextResponse.json(
        { error: "No audio stream available" },
        { status: 404 }
      );
    }

    const rangeHeader = request.headers.get("range");
    const fetchHeaders: Record<string, string> = {
      "User-Agent":
        "com.google.ios.youtube/19.29.1 (iPhone16,2; U; CPU iOS 17_5_1 like Mac OS X;)",
    };
    if (rangeHeader) {
      fetchHeaders["Range"] = rangeHeader;
    }

    let upstream = await fetch(resolved.streamUrl, { headers: fetchHeaders });

    // Retry once if cached URL expired or returned 403
    if (upstream.status === 403) {
      streamCache.delete(videoId);
      resolved = await resolveStream(videoId);
      if (resolved) {
        upstream = await fetch(resolved.streamUrl, { headers: fetchHeaders });
      }
    }

    if (!upstream.ok && upstream.status !== 206) {
      return NextResponse.json(
        { error: `Upstream returned ${upstream.status}` },
        { status: upstream.status }
      );
    }

    const responseHeaders = new Headers();
    responseHeaders.set(
      "Content-Type",
      upstream.headers.get("content-type") || resolved?.mimeType || "audio/mp4"
    );
    responseHeaders.set("Accept-Ranges", "bytes");
    responseHeaders.set("Cache-Control", "no-store");

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) responseHeaders.set("Content-Length", contentLength);

    const contentRange = upstream.headers.get("content-range");
    if (contentRange) responseHeaders.set("Content-Range", contentRange);

    return new NextResponse(upstream.body, {
      status: upstream.status === 206 ? 206 : 200,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Stream API error:", error);
    return NextResponse.json(
      { error: "Failed to stream audio" },
      { status: 500 }
    );
  }
}
