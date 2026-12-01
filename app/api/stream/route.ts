import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";
import { getInnertube } from "@/lib/innertube";

export const runtime = "nodejs";

const execFileAsync = promisify(execFile);

interface CachedStream {
  streamUrl: string;
  mimeType: string;
  source: "yt-dlp" | "innertube";
  expiresAt: number;
}

const streamCache = new Map<string, CachedStream>();
const inFlightResolves = new Map<string, Promise<CachedStream | null>>();

function getYtDlpBinary(): string {
  if (process.env.YTDLP_PATH) return process.env.YTDLP_PATH;
  const localBin = join(homedir(), ".local", "bin", "yt-dlp");
  if (existsSync(localBin)) return localBin;
  return "yt-dlp";
}

function extToMimeType(ext?: string): string {
  switch (ext?.trim().toLowerCase()) {
    case "m4a":
    case "mp4":
      return "audio/mp4";
    case "webm":
      return "audio/webm";
    case "opus":
      return "audio/ogg";
    case "mp3":
      return "audio/mpeg";
    default:
      return "audio/mp4";
  }
}

async function resolveWithYtDlp(videoId: string): Promise<CachedStream | null> {
  try {
    const bin = getYtDlpBinary();
    const { stdout } = await execFileAsync(
      bin,
      [
        "--no-playlist",
        "--no-warnings",
        "-f",
        "bestaudio[ext=m4a]/bestaudio",
        "--print",
        "%(url)s\n%(ext)s",
        `https://music.youtube.com/watch?v=${videoId}`,
      ],
      { timeout: 20000 }
    );
    const lines = stdout
      .trim()
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const streamUrl = lines[0];
    if (!streamUrl || !streamUrl.startsWith("http")) return null;

    return {
      streamUrl,
      mimeType: extToMimeType(lines[1]),
      source: "yt-dlp",
      expiresAt: Date.now() + 15 * 60 * 1000,
    };
  } catch (err) {
    console.warn("yt-dlp resolve failed, falling back to InnerTube:", err);
    return null;
  }
}

async function resolveWithInnertube(
  videoId: string
): Promise<CachedStream | null> {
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
  return {
    streamUrl,
    mimeType,
    source: "innertube",
    expiresAt: Date.now() + 15 * 60 * 1000,
  };
}

async function resolveStream(videoId: string): Promise<CachedStream | null> {
  const cached = streamCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const existing = inFlightResolves.get(videoId);
  if (existing) {
    return existing;
  }

  const promise = (async () => {
    const entry =
      (await resolveWithYtDlp(videoId)) ??
      (await resolveWithInnertube(videoId));
    if (entry) {
      streamCache.set(videoId, entry);
    }
    return entry;
  })().finally(() => {
    inFlightResolves.delete(videoId);
  });

  inFlightResolves.set(videoId, promise);
  return promise;
}

export async function GET(request: NextRequest) {
  const videoId = request.nextUrl.searchParams.get("videoId")?.trim();
  if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    return NextResponse.json({ error: "Invalid or missing videoId" }, { status: 400 });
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
    const fetchHeaders: Record<string, string> = {};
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
