"use client";

import { useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  Mic2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react";
import type { DynamicPalette, LyricLine, TrackItem } from "@/lib/types";
import LyricsView from "./LyricsView";
import ArtworkImage from "./ArtworkImage";

export type SleepTimerOption =
  | { type: "off" }
  | { type: "end_of_track" }
  | { type: "minutes"; minutes: number };

interface NowPlayingModalProps {
  open: boolean;
  initialTab?: "player" | "lyrics" | "queue";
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
  onDownloadTrack: (track: TrackItem) => void;
  sleepSecondsLeft: number | null;
  sleepEndOfTrack: boolean;
  onSetSleepTimer: (opt: SleepTimerOption) => void;
  lyricsSynced: LyricLine[];
  lyricsPlain: string | null;
  lyricsLoading: boolean;
  lyricsInstrumental?: boolean;
  queue: TrackItem[];
  onSelectQueueTrack: (track: TrackItem) => void;
  onMoveQueueItem: (fromIndex: number, toIndex: number) => void;
  onRemoveQueueItem: (index: number) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function NowPlayingModal({
  open,
  initialTab = "player",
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
  onDownloadTrack,
  sleepSecondsLeft,
  sleepEndOfTrack,
  onSetSleepTimer,
  lyricsSynced,
  lyricsPlain,
  lyricsLoading,
  lyricsInstrumental,
  queue,
  onSelectQueueTrack,
  onMoveQueueItem,
  onRemoveQueueItem,
}: NowPlayingModalProps) {
  const [rightTab, setRightTab] = useState<"lyrics" | "queue">("lyrics");
  const [mobileTab, setMobileTab] = useState<"player" | "lyrics" | "queue">("player");
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initialTab === "lyrics") {
      setRightTab("lyrics");
      setMobileTab("lyrics");
    } else if (initialTab === "queue") {
      setRightTab("queue");
      setMobileTab("queue");
    } else {
      setMobileTab("player");
    }
  }, [open, initialTab]);

  if (!open) return null;

  const safeDuration = duration > 0 ? duration : track.durationSeconds || 0;
  const progressPct =
    safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const sleepActive = sleepEndOfTrack || (sleepSecondsLeft !== null && sleepSecondsLeft > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#070709] text-white transition-colors duration-700 overflow-hidden"
      style={{
        backgroundColor: "#070709",
        backgroundImage: `radial-gradient(ellipse 80% 60% at 18% 22%, ${palette.vibrant}40 0%, transparent 60%), radial-gradient(ellipse 70% 70% at 85% 80%, ${palette.dominant}55 0%, transparent 65%), linear-gradient(165deg, ${palette.dominant}dd 0%, ${palette.muted}ee 48%, #070709 100%)`,
      }}
    >
      {/* Top header */}
      <header className="flex items-center justify-between px-4 sm:px-10 pt-5 pb-3 shrink-0">
        <button
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-95 cursor-pointer"
          aria-label="Minimize player"
        >
          <ChevronDown className="w-5 h-5" />
        </button>

        {/* Mobile view switcher */}
        <div className="flex lg:hidden items-center gap-1 bg-black/30 p-1 rounded-full border border-white/10">
          {(["player", "lyrics", "queue"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setMobileTab(tab)}
              className={`px-3.5 py-1 rounded-full text-xs font-medium transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] cursor-pointer ${
                mobileTab === tab
                  ? "bg-white text-black shadow-sm"
                  : "text-white/75 hover:text-white"
              }`}
            >
              {tab === "player" ? "Player" : tab === "lyrics" ? "Lyrics" : "Up Next"}
            </button>
          ))}
        </div>

        <div className="hidden lg:flex items-center gap-2 rounded-full bg-white/[0.07] border border-white/10 px-3.5 py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1DB954] animate-pulse" />
          <span className="text-[11px] font-medium tracking-[0.18em] uppercase text-white/75">
            Now Playing
          </span>
        </div>

        <div className="flex items-center gap-2 relative">
          {/* Sleep Timer Button */}
          <button
            onClick={() => setSleepMenuOpen((o) => !o)}
            className={`h-10 px-3 rounded-full border flex items-center gap-1.5 transition-all duration-300 cursor-pointer ${
              sleepActive
                ? "bg-[#1DB954]/20 border-[#1DB954]/50 text-[#1DB954]"
                : "bg-white/10 hover:bg-white/20 border-white/10 text-white"
            }`}
            aria-label="Sleep timer"
            title="Sleep timer"
          >
            <Moon className="w-4 h-4" />
            {sleepEndOfTrack ? (
              <span className="text-[11px] font-mono">End</span>
            ) : sleepSecondsLeft !== null && sleepSecondsLeft > 0 ? (
              <span className="text-[11px] font-mono tabular-nums">
                {formatTime(sleepSecondsLeft)}
              </span>
            ) : null}
          </button>

          {sleepMenuOpen && (
            <div className="absolute right-0 top-12 w-44 rounded-xl bg-[#181818] border border-white/15 shadow-2xl p-1.5 z-50">
              <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                Sleep Timer
              </div>
              {[
                { label: "Off", opt: { type: "off" } as SleepTimerOption },
                { label: "15 minutes", opt: { type: "minutes", minutes: 15 } as SleepTimerOption },
                { label: "30 minutes", opt: { type: "minutes", minutes: 30 } as SleepTimerOption },
                { label: "60 minutes", opt: { type: "minutes", minutes: 60 } as SleepTimerOption },
                { label: "End of track", opt: { type: "end_of_track" } as SleepTimerOption },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => {
                    onSetSleepTimer(item.opt);
                    setSleepMenuOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium text-white/90 hover:bg-white/10 transition cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}

          {/* Download M4A */}
          <button
            onClick={() => onDownloadTrack(track)}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-95 cursor-pointer"
            aria-label="Download M4A"
            title="Download M4A for offline listening"
          >
            <Download className="w-4 h-4" />
          </button>

          {/* Like */}
          <button
            onClick={onToggleLike}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-95 cursor-pointer"
            aria-label="Like track"
          >
            <Heart
              className={`w-5 h-5 transition-transform duration-300 ${
                isLiked ? "fill-[#1DB954] text-[#1DB954] scale-110" : "text-white"
              }`}
            />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-8 px-5 sm:px-10 py-4 max-w-7xl w-full mx-auto">
        {/* Left: Double-Bezel Artwork + Controls */}
        <div
          className={`lg:col-span-5 flex-col justify-center items-center lg:items-start ${
            mobileTab === "player" ? "flex" : "hidden lg:flex"
          }`}
        >
          <div
            className={`w-full max-w-[320px] sm:max-w-[390px] p-2 rounded-[2rem] bg-white/[0.06] border border-white/15 mb-7 transition-transform duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] ${
              isPlaying ? "scale-100" : "scale-[0.97]"
            }`}
            style={{
              boxShadow: `0 30px 80px -18px ${palette.dominant}cc, 0 12px 32px -10px rgba(0,0,0,0.6)`,
            }}
          >
            <div className="w-full aspect-square rounded-[calc(2rem-0.5rem)] overflow-hidden bg-black/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.2)]">
              <ArtworkImage
                src={track.thumbnail}
                alt={track.title}
                eager
                className="w-full h-full object-cover"
                iconClassName="w-12 h-12 text-white/40"
              />
            </div>
          </div>

          <div className="w-full max-w-[390px]">
            <div className="flex items-start justify-between gap-3 mb-5">
              <div className="min-w-0">
                <h2 className="text-2xl sm:text-[1.75rem] font-bold tracking-tight leading-tight truncate">
                  {track.title}
                </h2>
                <p className="text-sm sm:text-base text-white/70 truncate mt-1 font-medium">
                  {track.artist}
                </p>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mb-6">
              <div className="relative h-5 flex items-center group">
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-white group-hover:bg-[#1DB954] rounded-full transition-all duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={safeDuration || 100}
                  value={Math.min(currentTime, safeDuration || 100)}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  aria-label="Seek audio position"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <div className="flex justify-between text-xs text-white/60 mt-1 font-mono tabular-nums">
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(safeDuration)}</span>
              </div>
            </div>

            {/* Transport controls */}
            <div className="flex items-center justify-between">
              <button
                onClick={onToggleShuffle}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-90 cursor-pointer ${
                  shuffle
                    ? "text-[#1DB954] bg-white/15 border border-white/15"
                    : "text-white/55 hover:text-white hover:bg-white/10"
                }`}
                aria-label="Shuffle"
              >
                <Shuffle className="w-4 h-4" />
              </button>

              <button
                onClick={onPrev}
                className="w-12 h-12 rounded-full text-white hover:bg-white/10 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-90 cursor-pointer"
                aria-label="Previous"
              >
                <SkipBack className="w-6 h-6 fill-white" />
              </button>

              <button
                onClick={onTogglePlay}
                className="w-16 h-16 rounded-full bg-white text-black flex items-center justify-center shadow-[0_12px_32px_rgba(255,255,255,0.28)] hover:scale-105 active:scale-95 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] cursor-pointer"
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
                className="w-12 h-12 rounded-full text-white hover:bg-white/10 flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-90 cursor-pointer"
                aria-label="Next"
              >
                <SkipForward className="w-6 h-6 fill-white" />
              </button>

              <button
                onClick={onCycleRepeat}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] active:scale-90 cursor-pointer ${
                  repeatMode !== "off"
                    ? "text-[#1DB954] bg-white/15 border border-white/15"
                    : "text-white/55 hover:text-white hover:bg-white/10"
                }`}
                aria-label="Repeat"
              >
                {repeatMode === "one" ? (
                  <Repeat1 className="w-4 h-4" />
                ) : (
                  <Repeat className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Double-Bezel Lyrics & Queue */}
        <div
          className={`lg:col-span-7 flex-col min-h-0 p-1.5 rounded-[1.75rem] bg-white/[0.04] border border-white/12 ${
            mobileTab === "player" ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="flex-1 min-h-0 flex flex-col rounded-[calc(1.75rem-0.375rem)] bg-black/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] p-4 sm:p-5">
            {/* Desktop tab bar */}
            <div className="hidden lg:flex items-center gap-2 mb-3 border-b border-white/10 pb-3.5 shrink-0">
              <button
                onClick={() => setRightTab("lyrics")}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] cursor-pointer ${
                  rightTab === "lyrics"
                    ? "bg-white text-black shadow-sm"
                    : "text-white/65 hover:text-white hover:bg-white/10"
                }`}
              >
                <Mic2 className="w-4 h-4" />
                Lyrics
              </button>
              <button
                onClick={() => setRightTab("queue")}
                className={`flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] cursor-pointer ${
                  rightTab === "queue"
                    ? "bg-white text-black shadow-sm"
                    : "text-white/65 hover:text-white hover:bg-white/10"
                }`}
              >
                <ListMusic className="w-4 h-4" />
                Up Next
                <span className="font-mono tabular-nums text-xs opacity-75">
                  ({queue.length})
                </span>
              </button>
            </div>

            {/* Content area */}
            <div className="flex-1 min-h-0">
              {(mobileTab === "lyrics" ||
                (mobileTab === "player" && rightTab === "lyrics")) && (
                <LyricsView
                  synced={lyricsSynced}
                  plain={lyricsPlain}
                  loading={lyricsLoading}
                  instrumental={lyricsInstrumental}
                  currentTimeMs={currentTime * 1000}
                  onSeek={(ms) => onSeek(ms / 1000)}
                />
              )}

              {(mobileTab === "queue" ||
                (mobileTab === "player" && rightTab === "queue")) && (
                <div className="h-full overflow-y-auto space-y-1.5 pr-1">
                  {queue.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-white/55">
                      Queue is empty
                    </div>
                  ) : (
                    queue.map((item, idx) => {
                      const active = item.videoId === track.videoId;
                      return (
                        <div
                          key={`${item.videoId}-${idx}`}
                          className={`group w-full flex items-center gap-3 p-2 rounded-2xl transition-all duration-200 ${
                            active
                              ? "bg-white/15 border border-white/20"
                              : "border border-transparent hover:bg-white/[0.07]"
                          }`}
                        >
                          <button
                            onClick={() => onSelectQueueTrack(item)}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <ArtworkImage
                              src={item.thumbnail}
                              alt={item.title}
                              className="w-11 h-11 rounded-xl object-cover shrink-0 bg-black/40"
                            />
                            <div className="min-w-0 flex-1">
                              <div
                                className={`text-sm font-semibold truncate ${
                                  active ? "text-[#1DB954]" : "text-white"
                                }`}
                              >
                                {item.title}
                              </div>
                              <div className="text-xs text-white/65 truncate mt-0.5">
                                {item.artist}
                              </div>
                            </div>
                          </button>

                          {item.durationText && (
                            <span className="text-xs text-white/50 font-mono tabular-nums shrink-0">
                              {item.durationText}
                            </span>
                          )}

                          {!active && (
                            <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0">
                              <button
                                onClick={() => onMoveQueueItem(idx, idx - 1)}
                                disabled={idx === 0}
                                className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                                aria-label="Move up"
                                title="Move up"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onMoveQueueItem(idx, idx + 1)}
                                disabled={idx === queue.length - 1}
                                className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-25 cursor-pointer"
                                aria-label="Move down"
                                title="Move down"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => onRemoveQueueItem(idx)}
                                className="p-1.5 rounded-lg text-white/60 hover:text-rose-400 hover:bg-white/10 cursor-pointer"
                                aria-label="Remove from queue"
                                title="Remove from queue"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
