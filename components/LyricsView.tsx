"use client";

import { useEffect, useMemo, useRef } from "react";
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
      <div className="flex h-full items-center justify-center text-sm text-white/60">
        Loading lyrics...
      </div>
    );
  }

  if (instrumental) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-white/60">
        Instrumental track
      </div>
    );
  }

  if (synced.length > 0) {
    return (
      <div className="h-full overflow-y-auto px-2 py-8 space-y-4">
        {synced.map((line, idx) => {
          const isActive = idx === activeIndex;
          const isPast = idx < activeIndex;
          return (
            <button
              key={`${line.timeMs}-${idx}`}
              ref={isActive ? activeRef : null}
              onClick={() => onSeek(line.timeMs)}
              className={`block w-full text-left transition-all duration-300 rounded-lg px-3 py-1.5 cursor-pointer ${
                isActive
                  ? "text-white text-2xl sm:text-3xl font-bold scale-[1.01] origin-left"
                  : isPast
                    ? "text-white/40 text-lg sm:text-xl font-medium hover:text-white/75"
                    : "text-white/60 text-lg sm:text-xl font-medium hover:text-white/85"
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
      <div className="h-full overflow-y-auto px-3 py-6 whitespace-pre-line text-base sm:text-lg leading-relaxed text-white/80">
        {plain}
      </div>
    );
  }

  return (
    <div className="flex h-full items-center justify-center text-sm text-white/55">
      No lyrics found for this track
    </div>
  );
}
