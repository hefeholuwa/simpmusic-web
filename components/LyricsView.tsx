"use client";

import { useEffect, useMemo, useRef } from "react";
import { Music2 } from "lucide-react";
import type { LyricLine } from "@/lib/types";

interface LyricsViewProps {
  synced: LyricLine[];
  plain: string | null;
  loading: boolean;
  instrumental?: boolean;
  currentTimeMs: number;
  onSeek: (timeMs: number) => void;
}

export default function LyricsView({
  synced,
  plain,
  loading,
  instrumental,
  currentTimeMs,
  onSeek,
}: LyricsViewProps) {
  const activeRef = useRef<HTMLButtonElement | null>(null);

  const activeIndex = useMemo(() => {
    if (!synced.length) return -1;
    let idx = -1;
    for (let i = 0; i < synced.length; i++) {
      if (synced[i].timeMs <= currentTimeMs + 250) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [synced, currentTimeMs]);

  useEffect(() => {
    if (activeRef.current) {
      activeRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeIndex]);

  if (loading) {
    return (
      <div className="flex h-full flex-col justify-center gap-4 px-6 py-8">
        {[65, 82, 54, 76, 48, 70].map((w, i) => (
          <div
            key={i}
            className="h-6 rounded-lg bg-white/10 animate-pulse"
            style={{ width: `${w}%`, animationDelay: `${i * 80}ms` }}
          />
        ))}
      </div>
    );
  }

  if (instrumental) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-white/55">
        <div className="w-12 h-12 rounded-2xl bg-white/8 border border-white/10 flex items-center justify-center">
          <Music2 className="w-5 h-5" />
        </div>
        <span className="text-sm font-medium tracking-wide">Instrumental track</span>
      </div>
    );
  }

  if (synced.length > 0) {
    return (
      <div className="h-full overflow-y-auto px-3 sm:px-5 py-12 space-y-3 lyrics-mask">
        {synced.map((line, idx) => {
          const isActive = idx === activeIndex;
          const isPast = idx < activeIndex;
          return (
            <button
              key={`${line.timeMs}-${idx}`}
              ref={isActive ? activeRef : null}
              onClick={() => onSeek(line.timeMs)}
              className={`block w-full text-left rounded-xl px-3 py-2 cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] origin-left ${
                isActive
                  ? "text-white text-2xl sm:text-[1.85rem] leading-snug font-bold tracking-tight scale-[1.01] drop-shadow-[0_2px_16px_rgba(255,255,255,0.22)]"
                  : isPast
                    ? "text-white/30 text-lg sm:text-xl leading-relaxed font-medium hover:text-white/65"
                    : "text-white/55 text-lg sm:text-xl leading-relaxed font-medium hover:text-white/85"
              }`}
            >
              {line.text}
            </button>
          );
        })}
      </div>
    );
  }

  if (plain) {
    return (
      <div className="h-full overflow-y-auto px-4 sm:px-6 py-8 whitespace-pre-line text-base sm:text-lg leading-relaxed text-white/80 lyrics-mask max-w-[65ch]">
        {plain}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col items-center justify-center gap-2 text-white/50">
      <span className="text-sm font-medium">No lyrics available for this track</span>
    </div>
  );
}
