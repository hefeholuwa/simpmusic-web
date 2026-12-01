import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const execFileAsync = promisify(execFile);

function getYtDlpBinary(): string {
  if (process.env.YTDLP_PATH) return process.env.YTDLP_PATH;
  const localBin = join(homedir(), ".local", "bin", "yt-dlp");
  if (existsSync(localBin)) return localBin;
  return "yt-dlp";
}

function sanitizeFilename(name: string): string {
  return (
    name
      .replace(/[<>:"/\\|?*\x00-\x1f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 120) || "track"
  );
}

export async function GET(request: NextRequest) {
  const videoId = request.nextUrl.searchParams.get("videoId")?.trim();
  const title = request.nextUrl.searchParams.get("title")?.trim() || "track";
  const artist = request.nextUrl.searchParams.get("artist")?.trim() || "";

  if (!videoId || !/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
    return NextResponse.json(
      { error: "Invalid or missing videoId" },
      { status: 400 }
    );
  }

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
    const ext = lines[1] || "m4a";

    if (!streamUrl || !streamUrl.startsWith("http")) {
      return NextResponse.json(
        { error: "Unable to resolve audio download" },
        { status: 404 }
      );
    }

    const upstream = await fetch(streamUrl);
    if (!upstream.ok) {
      return NextResponse.json(
        { error: `Upstream returned ${upstream.status}` },
        { status: upstream.status }
      );
    }

    const baseName = artist ? `${artist} - ${title}` : title;
    const safeFile = `${sanitizeFilename(baseName)}.${ext}`;

    const headers = new Headers();
    headers.set(
      "Content-Type",
      upstream.headers.get("content-type") || "audio/mp4"
    );
    headers.set(
      "Content-Disposition",
      `attachment; filename="${safeFile}"; filename*=UTF-8''${encodeURIComponent(safeFile)}`
    );
    const contentLength = upstream.headers.get("content-length");
    if (contentLength) headers.set("Content-Length", contentLength);

    return new NextResponse(upstream.body, {
      status: 200,
      headers,
    });
  } catch (error) {
    console.error("Download API error:", error);
    return NextResponse.json(
      { error: "Download requires local yt-dlp" },
      { status: 500 }
    );
  }
}
