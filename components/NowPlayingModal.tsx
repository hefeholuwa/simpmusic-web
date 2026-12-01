"use client";

import { useState } from "react";
import {
  ChevronDown,
  Heart,
  ListMusic,
  Mic2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import type { DynamicPalette, LyricLine, TrackItem } from "@/lib/types";
import LyricsView from "./LyricsView";

interface NowPlayingModalProps {
  open: boolean;
  onClose: () => void;
  track: TrackItem;
  palette: DynamicPalette;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  repeatMode: "off" | "all" | "one";
  isLiked: boolean;
  onTogglePlay: () => void;
  onSeek: (seconds: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  lyricsSynced: LyricLine[];
  lyricsPlain: string | null;
  lyricsLoading: boolean;
  lyricsInstrumental?: boolean;
  queue: TrackItem[];
  onSelectQueueTrack: (track: TrackItem) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function NowPlayingModal({
  open,
  onClose,
  track,
  palette,
  isPlaying,
  currentTime,
  duration,
  shuffle,
  repeatMode,
  isLiked,
  onTogglePlay,
  onSeek,
  onPrev,
  onNext,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  lyricsSynced,
  lyricsPlain,
  lyricsLoading,
  lyricsInstrumental,
  queue,
  onSelectQueueTrack,
}: NowPlayingModalProps) {
  const [rightTab, setRightTab] = useState<"lyrics" | "queue">("lyrics");
  const [mobileTab, setMobileTab] = useState<"player" | "lyrics" | "queue">("player");

  if (!open) return null;

  const safeDuration = duration > 0 ? duration : track.durationSeconds || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col text-white transition-all duration-700 overflow-hidden"
      style={{
        background: `radial-gradient(circle at 20% 20%, ${palette.vibrant}44 0%, transparent 50%), linear-gradient(160deg, ${palette.dominant} 0%, ${palette.muted} 55%, #09090b 100%)`,
      }}
    >
      {/* Top header */}
      <div className="flex items-center justify-between px-4 sm:px-8 pt-4 pb-2 shrink-0">
        <button
          onClick={onClose}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
          aria-label="Minimize player"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        {/* Mobile view switcher */}
        <div className="flex lg:hidden items-center gap-1 bg-black/25 p-1 rounded-full border border-white/10">
          <button
            onClick={() => setMobileTab("player")}
            className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              mobileTab === "player" ? "bg-white text-black" : "text-white/75"
            }`}
          >
            Player
          </button>
          <button
            onClick={() => setMobileTab("lyrics")}
            className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              mobileTab === "lyrics" ? "bg-white text-black" : "text-white/75"
            }`}
          >
            Lyrics
          </button>
          <button
            onClick={() => setMobileTab("queue")}
            className={`px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
              mobileTab === "queue" ? "bg-white text-black" : "text-white/75"
            }`}
          >
            Up Next
          </button>
        </div>

        <span className="hidden lg:inline text-xs font-semibold tracking-widest uppercase text-white/60">
          Now Playing
        </span>

        <button
          onClick={onToggleLike}
          className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
          aria-label="Like track"
        >
          <Heart
            className={`w-5 h-5 ${isLiked ? "fill-rose-500 text-rose-500" : "text-white"}`}
          />
        </button>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-6 px-5 sm:px-10 py-4 max-w-7xl w-full mx-auto">
        {/* Left: Artwork + Controls (Always visible on lg, visible on mobile when mobileTab === 'player') */}
        <div
          className={`lg:col-span-5 flex-col justify-center items-center lg:items-start ${
            mobileTab === "player" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div className="w-full max-w-[320px] sm:max-w-[380px] aspect-square rounded-2xl overflow-hidden shadow-2xl border border-white/15 bg-black/30 mb-6">
            {track.thumbnail ? (
              <img
                src={track.thumbnail}
                alt={track.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/40">
                No Artwork
              </div>
            )}
          </div>

          <div className="w-full max-w-[380px]">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2 className="text-xl sm:text-2xl font-bold truncate">
                  {track.title}
                </h2>
                <p className="text-sm sm:text-base text-white/70 truncate">
                  {track.artist}
                </p>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mb-5">
              <input
                type="range"
                min={0}
                max={safeDuration || 100}
                value={Math.min(currentTime, safeDuration || 100)}
                onChange={(e) => onSeek(Number(e.target.value))}
                className="w-full h-1.5 rounded-lg appearance-none bg-white/25 cursor-pointer"
              />
              <div className="flex justify-between text-xs text-white/60 mt-1.5 font-mono">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(safeDuration)}</span>
              </div>
            </div>

            {/* Transport controls */}
            <div className="flex items-center justify-between">
              <button
                onClick={onToggleShuffle}
                className={`p-2 rounded-full transition cursor-pointer ${
                  shuffle ? "text-white bg-white/15" : "text-white/55 hover:text-white"
                }`}
                aria-label="Shuffle"
              >
                <Shuffle className="w-5 h-5" />
              </button>

              <button
                onClick={onPrev}
                className="p-2.5 rounded-full text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Previous"
              >
                <SkipBack className="w-7 h-7 fill-white" />
              </button>

              <button
                onClick={onTogglePlay}
                className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition cursor-pointer"
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <Pause className="w-7 h-7 fill-black" />
                ) : (
                  <Play className="w-7 h-7 fill-black ml-0.5" />
                )}
              </button>

              <button
                onClick={onNext}
                className="p-2.5 rounded-full text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Next"
              >
                <SkipForward className="w-7 h-7 fill-white" />
              </button>

              <button
                onClick={onCycleRepeat}
                className={`p-2 rounded-full transition cursor-pointer ${
                  repeatMode !== "off"
                    ? "text-white bg-white/15"
                    : "text-white/55 hover:text-white"
                }`}
                aria-label="Repeat"
              >
                {repeatMode === "one" ? (
                  <Repeat1 className="w-5 h-5" />
                ) : (
                  <Repeat className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Lyrics & Queue */}
        <div
          className={`lg:col-span-7 flex-col min-h-0 rounded-2xl bg-black/25 backdrop-blur-md border border-white/10 p-4 ${
            mobileTab === "player" ? "hidden lg:flex" : "flex"
          }`}
        >
          {/* Desktop tab bar */}
          <div className="hidden lg:flex items-center gap-2 mb-3 border-b border-white/10 pb-3 shrink-0">
            <button
              onClick={() => setRightTab("lyrics")}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                rightTab === "lyrics"
                  ? "bg-white text-black"
                  : "text-white/70 hover:text-white hover:bg-white/10"
              }`}
            >
              <Mic2 className="w-4 h-4" />
              Lyrics
            </button>
            <button
              onClick={() => setRightTab("queue")}
              className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium transition cursor-pointer ${
                rightTab === "queue"
                  ? "bg-white text-black"
                  : "text-white/70 hover:text-white hover:bg-white/10"
              }`}
            >
              <ListMusic className="w-4 h-4" />
              Up Next ({queue.length})
            </button>
          </div>

          {/* Content area */}
          <div className="flex-1 min-h-0">
            {(mobileTab === "lyrics" || (mobileTab === "player" && rightTab === "lyrics")) && (
              <LyricsView
                synced={lyricsSynced}
                plain={lyricsPlain}
                loading={lyricsLoading}
                instrumental={lyricsInstrumental}
                currentTimeMs={currentTime * 1000}
                onSeek={(ms) => onSeek(ms / 1000)}
              />
            )}

            {(mobileTab === "queue" || (mobileTab === "player" && rightTab === "queue")) && (
              <div className="h-full overflow-y-auto space-y-2 pr-1">
                {queue.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-sm text-white/55">
                    Queue is empty
                  </div>
                ) : (
                  queue.map((item) => {
                    const active = item.videoId === track.videoId;
                    return (
                      <button
                        key={item.videoId}
                        onClick={() => onSelectQueueTrack(item)}
                        className={`w-full flex items-center gap-3 p-2.5 rounded-xl text-left transition cursor-pointer ${
                          active
                            ? "bg-white/20 border border-white/20"
                            : "hover:bg-white/10"
                        }`}
                      >
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          className="w-11 h-11 rounded-lg object-cover shrink-0 bg-black/40"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-white/65 truncate">
                            {item.artist}
                          </div>
                        </div>
                        {item.durationText && (
                          <span className="text-xs text-white/50 font-mono shrink-0">
                            {item.durationText}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
