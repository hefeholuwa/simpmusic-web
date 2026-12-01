"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Disc3,
  Heart,
  Home,
  Library,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Search,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from "lucide-react";
import type { DynamicPalette, LyricLine, TrackItem } from "@/lib/types";
import { extractPaletteFromImage } from "@/lib/colorExtract";
import NowPlayingModal from "@/components/NowPlayingModal";

const DEFAULT_PALETTE: DynamicPalette = {
  dominant: "#1e1b4b",
  vibrant: "#38bdf8",
  muted: "#0f172a",
};

const LIKED_STORAGE_KEY = "simpmusic_web_liked_v1";
const RECENT_STORAGE_KEY = "simpmusic_web_recent_v1";

export default function SimpMusicWebPage() {
  const [navTab, setNavTab] = useState<"home" | "search" | "library">("home");
  const [query, setQuery] = useState("");
  const [homeTracks, setHomeTracks] = useState<TrackItem[]>([]);
  const [searchTracks, setSearchTracks] = useState<TrackItem[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [likedTracks, setLikedTracks] = useState<TrackItem[]>([]);
  const [recentTracks, setRecentTracks] = useState<TrackItem[]>([]);

  // Player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<TrackItem | null>(null);
  const [queue, setQueue] = useState<TrackItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);

  // Dynamic theme + lyrics
  const [palette, setPalette] = useState<DynamicPalette>(DEFAULT_PALETTE);
  const [lyricsSynced, setLyricsSynced] = useState<LyricLine[]>([]);
  const [lyricsPlain, setLyricsPlain] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsInstrumental, setLyricsInstrumental] = useState(false);

  // Load persisted library
  useEffect(() => {
    try {
      const liked = localStorage.getItem(LIKED_STORAGE_KEY);
      if (liked) setLikedTracks(JSON.parse(liked));
      const recent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (recent) setRecentTracks(JSON.parse(recent));
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Load Home feed on mount
  useEffect(() => {
    let cancelled = false;
    setLoadingFeed(true);
    fetch("/api/search")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setHomeTracks(Array.isArray(data.tracks) ? data.tracks : []);
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("Unable to load YouTube Music home feed.");
      })
      .finally(() => {
        if (!cancelled) setLoadingFeed(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setNavTab("search");
    setLoadingSearch(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      setSearchTracks(Array.isArray(data.tracks) ? data.tracks : []);
    } catch {
      setErrorMsg("Search failed. Please try again.");
    } finally {
      setLoadingSearch(false);
    }
  };

  const playTrack = useCallback(
    async (track: TrackItem, customQueue?: TrackItem[]) => {
      setCurrentTrack(track);
      setIsBuffering(true);
      setCurrentTime(0);
      setDuration(track.durationSeconds || 0);

      // Update recent tracks
      setRecentTracks((prev) => {
        const next = [
          track,
          ...prev.filter((t) => t.videoId !== track.videoId),
        ].slice(0, 30);
        try {
          localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });

      // Extract dynamic colors
      if (track.thumbnail) {
        extractPaletteFromImage(track.thumbnail).then(setPalette);
      } else {
        setPalette(DEFAULT_PALETTE);
      }

      // Fetch lyrics
      setLyricsLoading(true);
      setLyricsSynced([]);
      setLyricsPlain(null);
      setLyricsInstrumental(false);
      const lyrParams = new URLSearchParams({
        title: track.title,
        artist: track.artist,
      });
      if (track.durationSeconds) {
        lyrParams.set("duration", String(track.durationSeconds));
      }
      fetch(`/api/lyrics?${lyrParams.toString()}`)
        .then((r) => r.json())
        .then((d) => {
          setLyricsSynced(Array.isArray(d.synced) ? d.synced : []);
          setLyricsPlain(d.plain || null);
          setLyricsInstrumental(Boolean(d.instrumental));
        })
        .catch(() => {})
        .finally(() => setLyricsLoading(false));

      // Set audio source
      const audio = audioRef.current;
      if (audio) {
        setErrorMsg(null);
        audio.src = `/api/stream?videoId=${encodeURIComponent(track.videoId)}`;
        audio
          .play()
          .then(() => {
            setIsPlaying(true);
            setIsBuffering(false);
          })
          .catch((err) => {
            console.error("Audio play error:", err);
            setIsPlaying(false);
            setIsBuffering(false);
            if (err?.name !== "AbortError") {
              setErrorMsg(`Playback failed: ${err?.message || "tap play to retry"}`);
            }
          });
      }

      // Populate Up Next queue
      if (customQueue && customQueue.length > 0) {
        setQueue(customQueue);
      } else {
        setQueue([track]);
        fetch(`/api/upnext?videoId=${encodeURIComponent(track.videoId)}`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d.tracks) && d.tracks.length > 0) {
              setQueue([track, ...d.tracks]);
            }
          })
          .catch(() => {});
      }
    },
    []
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const handleNext = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    if (repeatMode === "one") {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    if (shuffle && queue.length > 1) {
      const candidates = queue.filter((t) => t.videoId !== currentTrack.videoId);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      if (next) playTrack(next, queue);
      return;
    }

    const idx = queue.findIndex((t) => t.videoId === currentTrack.videoId);
    if (idx >= 0 && idx + 1 < queue.length) {
      playTrack(queue[idx + 1], queue);
    } else if (repeatMode === "all" && queue.length > 0) {
      playTrack(queue[0], queue);
    } else {
      setIsPlaying(false);
    }
  }, [currentTrack, queue, repeatMode, shuffle, playTrack]);

  const handlePrev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex((t) => t.videoId === currentTrack.videoId);
    if (idx > 0) {
      playTrack(queue[idx - 1], queue);
    }
  }, [currentTrack, queue, playTrack]);

  const handleSeek = (seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = seconds;
    setCurrentTime(seconds);
  };

  const toggleLike = (track: TrackItem) => {
    setLikedTracks((prev) => {
      const exists = prev.some((t) => t.videoId === track.videoId);
      const next = exists
        ? prev.filter((t) => t.videoId !== track.videoId)
        : [track, ...prev];
      try {
        localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // MediaSession integration for mobile lockscreen / OS media keys
  useEffect(() => {
    if (!currentTrack || typeof navigator === "undefined" || !("mediaSession" in navigator)) {
      return;
    }
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artist,
      album: currentTrack.album || "SimpMusic Web",
      artwork: currentTrack.thumbnail
        ? [{ src: currentTrack.thumbnail, sizes: "512x512", type: "image/jpeg" }]
        : [],
    });
    navigator.mediaSession.setActionHandler("play", togglePlay);
    navigator.mediaSession.setActionHandler("pause", togglePlay);
    navigator.mediaSession.setActionHandler("previoustrack", handlePrev);
    navigator.mediaSession.setActionHandler("nexttrack", handleNext);
  }, [currentTrack, togglePlay, handlePrev, handleNext]);

  const isCurrentLiked = currentTrack
    ? likedTracks.some((t) => t.videoId === currentTrack.videoId)
    : false;

  const displayedTracks =
    navTab === "search"
      ? searchTracks
      : navTab === "library"
        ? likedTracks
        : homeTracks;

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-zinc-950 text-zinc-50">
      {/* Hidden audio element */}
      <audio
        ref={audioRef}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDuration(e.currentTarget.duration);
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => setIsBuffering(false)}
        onPlaying={() => {
          setIsBuffering(false);
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          setIsBuffering(false);
          setIsPlaying(false);
          setErrorMsg("Unable to load audio stream for this track.");
        }}
        onEnded={handleNext}
      />

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col border-r border-white/10 bg-zinc-950/90 p-5 gap-6">
        <div className="flex items-center gap-3 px-2">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center shadow-lg">
            <Disc3 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-base tracking-tight leading-none">
              SimpMusic
            </h1>
            <span className="text-[11px] text-zinc-400">Web Edition</span>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5">
          <button
            onClick={() => setNavTab("home")}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
              navTab === "home"
                ? "bg-white/10 text-white"
                : "text-zinc-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Home className="w-4 h-4" />
            Home
          </button>
          <button
            onClick={() => setNavTab("search")}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
              navTab === "search"
                ? "bg-white/10 text-white"
                : "text-zinc-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Search className="w-4 h-4" />
            Search
          </button>
          <button
            onClick={() => setNavTab("library")}
            className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
              navTab === "library"
                ? "bg-white/10 text-white"
                : "text-zinc-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Library className="w-4 h-4" />
            Library ({likedTracks.length})
          </button>
        </nav>

        {recentTracks.length > 0 && (
          <div className="mt-auto pt-4 border-t border-white/10">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2 px-2">
              Recently Played
            </div>
            <div className="space-y-1 max-h-48 overflow-y-auto">
              {recentTracks.slice(0, 5).map((t) => (
                <button
                  key={t.videoId}
                  onClick={() => playTrack(t)}
                  className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/5 text-left transition cursor-pointer"
                >
                  <img
                    src={t.thumbnail}
                    alt={t.title}
                    className="w-8 h-8 rounded object-cover shrink-0 bg-zinc-800"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{t.title}</div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {t.artist}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-36 md:pb-28">
        {/* Top Search Header */}
        <header className="sticky top-0 z-20 backdrop-blur-xl bg-zinc-950/80 border-b border-white/10 px-4 sm:px-8 py-3.5 flex items-center gap-3">
          <div className="flex md:hidden items-center gap-2 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center">
              <Disc3 className="w-4 h-4 text-white" />
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex-1 max-w-xl relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search songs, artists, or albums..."
              className="w-full bg-zinc-900 border border-white/10 rounded-full pl-10 pr-10 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-sky-400/60 transition"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </form>
        </header>

        {/* Body */}
        <div className="px-4 sm:px-8 py-6 max-w-6xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              {navTab === "home"
                ? "Quick Picks"
                : navTab === "search"
                  ? query
                    ? `Results for "${query}"`
                    : "Search Music"
                  : "Liked Songs"}
            </h2>
          </div>

          {errorMsg && (
            <div className="mb-5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
              {errorMsg}
            </div>
          )}

          {(navTab === "home" && loadingFeed) ||
          (navTab === "search" && loadingSearch) ? (
            <div className="flex items-center justify-center py-20 text-zinc-400 gap-2.5">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading from YouTube Music...</span>
            </div>
          ) : displayedTracks.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-zinc-900/40 p-10 text-center text-zinc-400 text-sm">
              {navTab === "search"
                ? "Type a song or artist name above and press Enter."
                : navTab === "library"
                  ? "Songs you like will appear here."
                  : "No tracks found."}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {displayedTracks.map((track) => {
                const isActive = currentTrack?.videoId === track.videoId;
                const liked = likedTracks.some(
                  (t) => t.videoId === track.videoId
                );
                return (
                  <div
                    key={track.videoId}
                    className={`group flex items-center gap-3 p-2.5 rounded-2xl border transition ${
                      isActive
                        ? "bg-white/12 border-white/25"
                        : "bg-zinc-900/50 border-white/5 hover:bg-zinc-900 hover:border-white/15"
                    }`}
                  >
                    <button
                      onClick={() => playTrack(track)}
                      className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-zinc-800 cursor-pointer"
                    >
                      {track.thumbnail && (
                        <img
                          src={track.thumbnail}
                          alt={track.title}
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div
                        className={`absolute inset-0 bg-black/45 flex items-center justify-center transition ${
                          isActive
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        {isActive && isPlaying ? (
                          <Pause className="w-5 h-5 fill-white text-white" />
                        ) : (
                          <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                        )}
                      </div>
                    </button>

                    <button
                      onClick={() => playTrack(track)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="text-sm font-semibold truncate text-white">
                        {track.title}
                      </div>
                      <div className="text-xs text-zinc-400 truncate mt-0.5">
                        {track.artist}
                      </div>
                      {track.durationText && (
                        <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                          {track.durationText}
                        </div>
                      )}
                    </button>

                    <button
                      onClick={() => toggleLike(track)}
                      className="p-2 rounded-full text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer shrink-0"
                      aria-label="Toggle like"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          liked ? "fill-rose-500 text-rose-500" : ""
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Persistent Mini Player Bar */}
      {currentTrack && (
        <div
          className="fixed bottom-14 md:bottom-0 left-0 right-0 z-30 border-t border-white/15 backdrop-blur-xl transition-colors duration-700"
          style={{
            background: `linear-gradient(90deg, ${palette.dominant}ee 0%, ${palette.muted}f2 100%)`,
          }}
        >
          {/* Thin top progress indicator */}
          <div className="h-0.5 w-full bg-white/15">
            <div
              className="h-full bg-white transition-all duration-200"
              style={{
                width: `${
                  duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0
                }%`,
              }}
            />
          </div>

          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            {/* Track info (click to expand Now Playing) */}
            <button
              onClick={() => setNowPlayingOpen(true)}
              className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
            >
              <img
                src={currentTrack.thumbnail}
                alt={currentTrack.title}
                className="w-11 h-11 rounded-lg object-cover shrink-0 bg-black/40 shadow"
              />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate text-white">
                  {currentTrack.title}
                </div>
                <div className="text-xs text-white/70 truncate">
                  {currentTrack.artist}
                </div>
              </div>
            </button>

            {/* Playback controls */}
            <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
              <button
                onClick={handlePrev}
                className="hidden sm:flex p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Previous"
              >
                <SkipBack className="w-5 h-5 fill-current" />
              </button>

              <button
                onClick={togglePlay}
                className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shadow hover:scale-105 transition cursor-pointer"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isBuffering ? (
                  <Loader2 className="w-5 h-5 animate-spin text-black" />
                ) : isPlaying ? (
                  <Pause className="w-5 h-5 fill-black" />
                ) : (
                  <Play className="w-5 h-5 fill-black ml-0.5" />
                )}
              </button>

              <button
                onClick={handleNext}
                className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Next"
              >
                <SkipForward className="w-5 h-5 fill-current" />
              </button>

              <div className="hidden lg:flex items-center gap-2 ml-2">
                <Volume2 className="w-4 h-4 text-white/70" />
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    if (audioRef.current) audioRef.current.volume = v;
                  }}
                  className="w-20 h-1 rounded-lg appearance-none bg-white/30 cursor-pointer"
                />
              </div>

              <button
                onClick={() => setNowPlayingOpen(true)}
                className="p-2 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Expand player"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-zinc-950/95 backdrop-blur-lg border-t border-white/10 flex items-center justify-around">
        <button
          onClick={() => setNavTab("home")}
          className={`flex flex-col items-center gap-0.5 text-[11px] cursor-pointer ${
            navTab === "home" ? "text-white font-semibold" : "text-zinc-400"
          }`}
        >
          <Home className="w-5 h-5" />
          Home
        </button>
        <button
          onClick={() => setNavTab("search")}
          className={`flex flex-col items-center gap-0.5 text-[11px] cursor-pointer ${
            navTab === "search" ? "text-white font-semibold" : "text-zinc-400"
          }`}
        >
          <Search className="w-5 h-5" />
          Search
        </button>
        <button
          onClick={() => setNavTab("library")}
          className={`flex flex-col items-center gap-0.5 text-[11px] cursor-pointer ${
            navTab === "library" ? "text-white font-semibold" : "text-zinc-400"
          }`}
        >
          <Library className="w-5 h-5" />
          Library
        </button>
      </nav>

      {/* Fullscreen Now Playing Modal */}
      {currentTrack && (
        <NowPlayingModal
          open={nowPlayingOpen}
          onClose={() => setNowPlayingOpen(false)}
          track={currentTrack}
          palette={palette}
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          shuffle={shuffle}
          repeatMode={repeatMode}
          isLiked={isCurrentLiked}
          onTogglePlay={togglePlay}
          onSeek={handleSeek}
          onPrev={handlePrev}
          onNext={handleNext}
          onToggleShuffle={() => setShuffle((s) => !s)}
          onCycleRepeat={() =>
            setRepeatMode((m) =>
              m === "off" ? "all" : m === "all" ? "one" : "off"
            )
          }
          onToggleLike={() => toggleLike(currentTrack)}
          lyricsSynced={lyricsSynced}
          lyricsPlain={lyricsPlain}
          lyricsLoading={lyricsLoading}
          lyricsInstrumental={lyricsInstrumental}
          queue={queue}
          onSelectQueueTrack={(t) => playTrack(t, queue)}
        />
      )}
    </div>
  );
}
