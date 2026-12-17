"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Disc3,
  Download,
  FolderOpen,
  Heart,
  Home,
  Library,
  ListMusic,
  ListPlus,
  Loader2,
  Maximize2,
  Mic2,
  Moon,
  Pause,
  Play,
  Plus,
  Repeat,
  Repeat1,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  CustomPlaylist,
  DynamicPalette,
  GospelMood,
  LyricLine,
  TrackItem,
} from "@/lib/types";
import { extractPaletteFromImage } from "@/lib/colorExtract";
import {
  BIBLE_BOOKS,
  getBibleChapterTracks,
  type BibleBook,
  type BibleTranslation,
} from "@/lib/bibleBooks";
import NowPlayingModal, {
  type SleepTimerOption,
} from "@/components/NowPlayingModal";
import ArtworkImage from "@/components/ArtworkImage";

const DEFAULT_PALETTE: DynamicPalette = {
  dominant: "#1f3a2e",
  vibrant: "#1db954",
  muted: "#121212",
};

const LIKED_STORAGE_KEY = "simpmusic_web_liked_v1";
const RECENT_STORAGE_KEY = "simpmusic_web_recent_v1";
const PLAYLISTS_STORAGE_KEY = "simpmusic_web_playlists_v1";

const MOOD_CHIPS: { id: GospelMood; label: string }[] = [
  { id: "all", label: "All" },
  { id: "soaking", label: "Soaking & Worship" },
  { id: "praise", label: "Praise & Afro-Gospel" },
  { id: "urban", label: "Urban Gospel" },
  { id: "hymns", label: "Hymns" },
  { id: "bible", label: "Audio Bible" },
  { id: "sermons", label: "Sermons" },
  { id: "prayers", label: "Declarations & Prayers" },
  { id: "videos", label: "Videos" },
];

const HOME_SHELVES: {
  id: GospelMood;
  title: string;
  subtitle: string;
}[] = [
  {
    id: "soaking",
    title: "Soaking & Prayer",
    subtitle: "Deep worship, instrumental prayer, and quiet time",
  },
  {
    id: "praise",
    title: "Praise & Afro-Gospel",
    subtitle: "High-energy praise, Afro-gospel, and celebration",
  },
  {
    id: "bible",
    title: "Audio Bible & Scripture",
    subtitle: "Listen to Psalms, Proverbs, Gospels, and dramatized scripture",
  },
  {
    id: "sermons",
    title: "Sermons & Teachings",
    subtitle: "Full gospel messages, teachings, and faith-building sermons",
  },
  {
    id: "prayers",
    title: "Declarations & Prayers",
    subtitle: "Morning devotions, prophetic declarations, and prayer sessions",
  },
  {
    id: "hymns",
    title: "Classic Hymns",
    subtitle: "Timeless hymns and choir classics",
  },
  {
    id: "videos",
    title: "Gospel Videos",
    subtitle: "Live worship concerts, music videos, and video sermons",
  },
];

function formatShortTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function EqualizerBars() {
  return (
    <div className="flex items-end gap-[2.5px] h-3.5" aria-hidden="true">
      <span className="w-[2.5px] h-full bg-[#1DB954] rounded-full origin-bottom animate-eq-1" />
      <span className="w-[2.5px] h-full bg-[#1DB954] rounded-full origin-bottom animate-eq-2" />
      <span className="w-[2.5px] h-full bg-[#1DB954] rounded-full origin-bottom animate-eq-3" />
    </div>
  );
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function SimpMusicWebPage() {
  const [navTab, setNavTab] = useState<
    "home" | "search" | "library" | "playlist"
  >("home");
  const [query, setQuery] = useState("");
  const [gospelOnly, setGospelOnly] = useState(true);
  const [selectedMood, setSelectedMood] = useState<GospelMood>("all");
  const [greeting, setGreeting] = useState("Welcome");
  const [homeTracks, setHomeTracks] = useState<TrackItem[]>([]);
  const [categoryShelves, setCategoryShelves] = useState<
    Partial<Record<GospelMood, TrackItem[]>>
  >({});
  const [bibleTranslation, setBibleTranslation] =
    useState<BibleTranslation>("KJV");
  const [bibleTestament, setBibleTestament] = useState<"Old" | "New">("Old");
  const [selectedBibleBook, setSelectedBibleBook] = useState<BibleBook>(
    BIBLE_BOOKS[18]
  );
  const [homePage, setHomePage] = useState(1);
  const [homeHasMore, setHomeHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchTracks, setSearchTracks] = useState<TrackItem[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [likedTracks, setLikedTracks] = useState<TrackItem[]>([]);
  const [localTracks, setLocalTracks] = useState<TrackItem[]>([]);
  const localFileInputRef = useRef<HTMLInputElement | null>(null);
  const [recentTracks, setRecentTracks] = useState<TrackItem[]>([]);
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [playlistPickerTrack, setPlaylistPickerTrack] =
    useState<TrackItem | null>(null);

  // Player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [currentTrack, setCurrentTrack] = useState<TrackItem | null>(null);
  const [queue, setQueue] = useState<TrackItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState<TrackItem | null>(null);
  const [nowPlayingTab, setNowPlayingTab] = useState<
    "player" | "lyrics" | "queue"
  >("player");

  const openNowPlaying = useCallback(
    (tab: "player" | "lyrics" | "queue" = "player") => {
      setNowPlayingTab(tab);
      setNowPlayingOpen(true);
    },
    []
  );

  const openVideo = useCallback((track: TrackItem) => {
    if (audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
      setIsPlaying(false);
    }
    setActiveVideo(track);
  }, []);

  // Sleep timer
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);

  // Dynamic theme + lyrics
  const [palette, setPalette] = useState<DynamicPalette>(DEFAULT_PALETTE);
  const [lyricsSynced, setLyricsSynced] = useState<LyricLine[]>([]);
  const [lyricsPlain, setLyricsPlain] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsInstrumental, setLyricsInstrumental] = useState(false);

  // Load persisted library & client greeting
  useEffect(() => {
    setGreeting(getGreeting());
    try {
      const liked = localStorage.getItem(LIKED_STORAGE_KEY);
      if (liked) setLikedTracks(JSON.parse(liked));
      const recent = localStorage.getItem(RECENT_STORAGE_KEY);
      if (recent) setRecentTracks(JSON.parse(recent));
      const savedPlaylists = localStorage.getItem(PLAYLISTS_STORAGE_KEY);
      if (savedPlaylists) setPlaylists(JSON.parse(savedPlaylists));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const persistPlaylists = useCallback((next: CustomPlaylist[]) => {
    setPlaylists(next);
    try {
      localStorage.setItem(PLAYLISTS_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const handleCreatePlaylist = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    const created: CustomPlaylist = {
      id: `pl_${Date.now()}`,
      name: trimmed,
      tracks: playlistPickerTrack ? [playlistPickerTrack] : [],
      createdAt: Date.now(),
    };
    persistPlaylists([created, ...playlists]);
    setNewPlaylistName("");
    setCreatingPlaylist(false);
    setPlaylistPickerTrack(null);
    setActivePlaylistId(created.id);
    setNavTab("playlist");
  };

  const handleDeletePlaylist = (id: string) => {
    const next = playlists.filter((p) => p.id !== id);
    persistPlaylists(next);
    if (activePlaylistId === id) {
      setActivePlaylistId(null);
      setNavTab("home");
    }
  };

  const handleAddTrackToPlaylist = (playlistId: string, track: TrackItem) => {
    const next = playlists.map((p) => {
      if (p.id !== playlistId) return p;
      if (p.tracks.some((t) => t.videoId === track.videoId)) return p;
      return { ...p, tracks: [...p.tracks, track] };
    });
    persistPlaylists(next);
    setPlaylistPickerTrack(null);
  };

  const handleRemoveTrackFromPlaylist = (
    playlistId: string,
    videoId: string
  ) => {
    const next = playlists.map((p) =>
      p.id === playlistId
        ? { ...p, tracks: p.tracks.filter((t) => t.videoId !== videoId) }
        : p
    );
    persistPlaylists(next);
  };

  // Load Home feed on mount or mood change
  useEffect(() => {
    let cancelled = false;
    setLoadingFeed(true);
    setHomePage(1);
    const params = new URLSearchParams();
    if (selectedMood !== "all") params.set("mood", selectedMood);
    const url = params.toString()
      ? `/api/search?${params.toString()}`
      : "/api/search";

    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setHomeTracks(Array.isArray(data.tracks) ? data.tracks : []);
          setHomeHasMore(Boolean(data.hasMore));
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
  }, [selectedMood]);

  // Load categorized shelves once on mount
  useEffect(() => {
    let cancelled = false;
    HOME_SHELVES.forEach((shelf) => {
      fetch(`/api/search?mood=${shelf.id}&page=1`)
        .then((res) => res.json())
        .then((data) => {
          if (!cancelled && Array.isArray(data.tracks) && data.tracks.length > 0) {
            setCategoryShelves((prev) => ({ ...prev, [shelf.id]: data.tracks }));
          }
        })
        .catch(() => {
          // Ignore individual shelf prefetch errors
        });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoadMoreHome = useCallback(async () => {
    if (loadingMore || !homeHasMore || loadingFeed) return;
    const nextPage = homePage + 1;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ page: String(nextPage) });
      if (selectedMood !== "all") params.set("mood", selectedMood);
      const res = await fetch(`/api/search?${params.toString()}`);
      const data = await res.json();
      const incoming: TrackItem[] = Array.isArray(data.tracks)
        ? data.tracks
        : [];
      setHomeTracks((prev) => {
        const seen = new Set(prev.map((t) => t.videoId));
        return [...prev, ...incoming.filter((t) => !seen.has(t.videoId))];
      });
      setHomePage(nextPage);
      setHomeHasMore(Boolean(data.hasMore));
    } catch {
      // Ignore load more error
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, homeHasMore, loadingFeed, homePage, selectedMood]);

  // Endless scroll observer for Home feed
  useEffect(() => {
    if (navTab !== "home" || !homeHasMore || loadingFeed) return;
    const target = loadMoreRef.current;
    const root = mainScrollRef.current;
    if (!target) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          handleLoadMoreHome();
        }
      },
      { root, rootMargin: "400px" }
    );

    observer.observe(target);
    return () => observer.disconnect();
  }, [navTab, homeHasMore, loadingFeed, handleLoadMoreHome]);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setNavTab("search");
    setLoadingSearch(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/search?q=${encodeURIComponent(trimmed)}&gospel=${gospelOnly}`
      );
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

      if (track.thumbnail) {
        extractPaletteFromImage(track.thumbnail).then(setPalette);
      } else {
        setPalette(DEFAULT_PALETTE);
      }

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

      const audio = audioRef.current;
      if (audio) {
        setErrorMsg(null);
        audio.src =
          track.audioUrl ||
          `/api/stream?videoId=${encodeURIComponent(track.videoId)}`;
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
              setErrorMsg(
                `Playback failed: ${err?.message || "tap play to retry"}`
              );
            }
          });
      }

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
    if (sleepEndOfTrack) {
      setSleepEndOfTrack(false);
      setIsPlaying(false);
      return;
    }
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
  }, [
    sleepEndOfTrack,
    currentTrack,
    queue,
    repeatMode,
    shuffle,
    playTrack,
  ]);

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

  const handleSeek = useCallback((seconds: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const clamped = Math.max(0, seconds);
    audio.currentTime = clamped;
    setCurrentTime(clamped);
  }, []);

  const toggleLike = useCallback((track: TrackItem) => {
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
  }, []);

  const handleImportLocalFiles = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (!files || files.length === 0) return;
      const imported: TrackItem[] = Array.from(files).map((file, idx) => ({
        videoId: `local_${Date.now()}_${idx}`,
        title: file.name.replace(/\.[^.]+$/, ""),
        artist: "Local Device Audio",
        album: "On Computer",
        thumbnail: "",
        audioUrl: URL.createObjectURL(file),
      }));
      setLocalTracks((prev) => [...imported, ...prev]);
      e.target.value = "";
    },
    []
  );

  const handleDownloadTrack = useCallback((track: TrackItem) => {
    const link = document.createElement("a");
    if (track.audioUrl) {
      link.href = track.audioUrl;
      link.download = `${track.title}.mp3`;
      link.target = "_blank";
    } else {
      const params = new URLSearchParams({
        videoId: track.videoId,
        title: track.title,
        artist: track.artist,
      });
      link.href = `/api/download?${params.toString()}`;
      link.download = `${track.artist} - ${track.title}.m4a`;
    }
    document.body.appendChild(link);
    link.click();
    link.remove();
  }, []);

  const handleMoveQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }, []);

  const handleRemoveQueueItem = useCallback((index: number) => {
    setQueue((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSetSleepTimer = useCallback((opt: SleepTimerOption) => {
    if (opt.type === "off") {
      setSleepSecondsLeft(null);
      setSleepEndOfTrack(false);
    } else if (opt.type === "end_of_track") {
      setSleepSecondsLeft(null);
      setSleepEndOfTrack(true);
    } else {
      setSleepEndOfTrack(false);
      setSleepSecondsLeft(opt.minutes * 60);
    }
  }, []);

  // Sleep timer countdown effect
  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    if (sleepSecondsLeft <= 0) {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
      setIsPlaying(false);
      setSleepSecondsLeft(null);
      return;
    }
    const timer = setTimeout(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [sleepSecondsLeft]);

  // MediaSession integration
  useEffect(() => {
    if (
      !currentTrack ||
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator)
    ) {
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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.code === "Space" && currentTrack) {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight" && currentTrack) {
        e.preventDefault();
        handleSeek(currentTime + 5);
      } else if (e.key === "ArrowLeft" && currentTrack) {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if ((e.key === "m" || e.key === "M") && audioRef.current) {
        const nextMuted = !muted;
        setMuted(nextMuted);
        audioRef.current.muted = nextMuted;
      } else if ((e.key === "n" || e.key === "N") && currentTrack) {
        handleNext();
      } else if ((e.key === "p" || e.key === "P") && currentTrack) {
        handlePrev();
      } else if ((e.key === "l" || e.key === "L") && currentTrack) {
        toggleLike(currentTrack);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    currentTrack,
    currentTime,
    muted,
    togglePlay,
    handleSeek,
    handleNext,
    handlePrev,
    toggleLike,
  ]);

  const activePlaylist =
    navTab === "playlist"
      ? playlists.find((p) => p.id === activePlaylistId) || null
      : null;

  const isCurrentLiked = currentTrack
    ? likedTracks.some((t) => t.videoId === currentTrack.videoId)
    : false;

  const displayedTracks =
    navTab === "search"
      ? searchTracks
      : navTab === "library"
        ? likedTracks
        : navTab === "playlist"
          ? activePlaylist?.tracks || []
          : homeTracks;

  const quickGridTracks = navTab === "home" ? homeTracks.slice(0, 6) : [];
  const shelfTracks = navTab === "home" ? homeTracks.slice(6) : [];

  const safeDuration =
    duration > 0 ? duration : currentTrack?.durationSeconds || 0;
  const progressPct =
    safeDuration > 0 ? Math.min(100, (currentTime / safeDuration) * 100) : 0;
  const sleepActive =
    sleepEndOfTrack || (sleepSecondsLeft !== null && sleepSecondsLeft > 0);

  return (
    <div className="h-[100dvh] flex flex-col bg-black text-white overflow-hidden">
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

      {/* Main 2-column Spotify Desktop Shell */}
      <div className="flex-1 min-h-0 flex gap-2 md:p-2 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="hidden md:flex md:w-[272px] lg:w-[300px] shrink-0 flex-col gap-2 min-h-0">
          {/* Top Nav Card */}
          <div className="rounded-lg bg-[#121212] p-3 space-y-1">
            <div className="flex items-center gap-2.5 px-3 py-2 mb-1">
              <div className="w-7 h-7 rounded-full bg-[#1DB954] flex items-center justify-center text-black shadow-sm">
                <Disc3
                  className={`w-4 h-4 ${
                    isPlaying ? "animate-[spin_6s_linear_infinite]" : ""
                  }`}
                />
              </div>
              <span className="font-bold text-sm tracking-tight text-white">
                ZionSound
              </span>
            </div>

            <button
              onClick={() => setNavTab("home")}
              className={`w-full flex items-center gap-4 px-3 py-2.5 rounded-md text-sm font-bold transition-colors cursor-pointer ${
                navTab === "home"
                  ? "text-white"
                  : "text-[#b3b3b3] hover:text-white"
              }`}
            >
              <Home className="w-5 h-5" />
              Home
            </button>

            <button
              onClick={() => {
                setNavTab("search");
                setTimeout(() => searchInputRef.current?.focus(), 50);
              }}
              className={`w-full flex items-center gap-4 px-3 py-2.5 rounded-md text-sm font-bold transition-colors cursor-pointer ${
                navTab === "search"
                  ? "text-white"
                  : "text-[#b3b3b3] hover:text-white"
              }`}
            >
              <Search className="w-5 h-5" />
              Search
            </button>
          </div>

          {/* Your Library Card */}
          <div className="flex-1 min-h-0 rounded-lg bg-[#121212] flex flex-col overflow-hidden">
            <div className="px-4 pt-4 pb-3 flex items-center justify-between shrink-0">
              <button
                onClick={() => setNavTab("library")}
                className={`flex items-center gap-3 text-sm font-bold transition-colors cursor-pointer ${
                  navTab === "library"
                    ? "text-white"
                    : "text-[#b3b3b3] hover:text-white"
                }`}
              >
                <Library className="w-5 h-5" />
                Your Library
              </button>
              <button
                onClick={() => setCreatingPlaylist((v) => !v)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#b3b3b3] hover:text-white hover:bg-white/10 transition cursor-pointer"
                aria-label="Create playlist"
                title="Create playlist"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {creatingPlaylist && (
              <form
                onSubmit={handleCreatePlaylist}
                className="px-3 pb-3 flex items-center gap-1.5 shrink-0"
              >
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Playlist name..."
                  autoFocus
                  className="flex-1 min-w-0 bg-[#242424] rounded-md px-2.5 py-1.5 text-xs text-white placeholder:text-[#b3b3b3] focus:outline-none focus:ring-1 focus:ring-white/60"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1.5 rounded-md bg-[#1DB954] text-black text-xs font-bold cursor-pointer"
                >
                  Save
                </button>
              </form>
            )}

            <div className="flex-1 overflow-y-auto px-2 pb-3 space-y-1">
              {/* Pinned Liked Songs */}
              <button
                onClick={() => setNavTab("library")}
                className={`w-full flex items-center gap-3 p-2 rounded-md text-left transition-colors cursor-pointer ${
                  navTab === "library" ? "bg-[#232323]" : "hover:bg-[#1a1a1a]"
                }`}
              >
                <div className="w-12 h-12 rounded-md bg-gradient-to-br from-[#450af5] via-[#7c5df9] to-[#c4efd9] flex items-center justify-center shrink-0 shadow">
                  <Heart className="w-5 h-5 fill-white text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold truncate text-white">
                    Liked Songs
                  </div>
                  <div className="text-xs text-[#b3b3b3] truncate mt-0.5">
                    Playlist · {likedTracks.length}{" "}
                    {likedTracks.length === 1 ? "song" : "songs"}
                  </div>
                </div>
              </button>

              {/* Custom Playlists */}
              {playlists.map((pl) => {
                const active =
                  navTab === "playlist" && activePlaylistId === pl.id;
                return (
                  <button
                    key={pl.id}
                    onClick={() => {
                      setActivePlaylistId(pl.id);
                      setNavTab("playlist");
                    }}
                    className={`w-full flex items-center gap-3 p-2 rounded-md text-left transition-colors cursor-pointer ${
                      active ? "bg-[#232323]" : "hover:bg-[#1a1a1a]"
                    }`}
                  >
                    <div className="w-12 h-12 rounded-md bg-[#282828] flex items-center justify-center shrink-0 overflow-hidden">
                      {pl.tracks[0]?.thumbnail ? (
                        <ArtworkImage
                          src={pl.tracks[0].thumbnail}
                          alt={pl.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ListMusic className="w-5 h-5 text-[#b3b3b3]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate text-white">
                        {pl.name}
                      </div>
                      <div className="text-xs text-[#b3b3b3] truncate mt-0.5">
                        Playlist · {pl.tracks.length}{" "}
                        {pl.tracks.length === 1 ? "song" : "songs"}
                      </div>
                    </div>
                  </button>
                );
              })}

              {/* Recently Played */}
              {recentTracks.length > 0 && (
                <>
                  <div className="px-2 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[#b3b3b3]/70">
                    Recently Played
                  </div>
                  {recentTracks.slice(0, 10).map((t) => {
                    const active = currentTrack?.videoId === t.videoId;
                    return (
                      <button
                        key={t.videoId}
                        onClick={() => playTrack(t)}
                        className={`w-full flex items-center gap-3 p-2 rounded-md text-left transition-colors cursor-pointer ${
                          active ? "bg-[#232323]" : "hover:bg-[#1a1a1a]"
                        }`}
                      >
                        <ArtworkImage
                          src={t.thumbnail}
                          alt={t.title}
                          className="w-11 h-11 rounded object-cover shrink-0 bg-[#282828]"
                          iconClassName="w-4 h-4 text-[#b3b3b3]"
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-medium truncate ${
                              active ? "text-[#1DB954]" : "text-white"
                            }`}
                          >
                            {t.title}
                          </div>
                          <div className="text-xs text-[#b3b3b3] truncate mt-0.5">
                            {t.artist}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content Panel */}
        <main
          ref={mainScrollRef}
          className="relative flex-1 min-w-0 md:rounded-lg bg-[#121212] overflow-y-auto pb-36 md:pb-8"
        >
          {/* Dynamic Spotify-style Top Gradient Wash */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-72 transition-colors duration-1000"
            aria-hidden="true"
            style={{
              background:
                navTab === "library"
                  ? "linear-gradient(180deg, rgba(80,56,160,0.55) 0%, rgba(18,18,18,0) 100%)"
                  : currentTrack
                    ? `linear-gradient(180deg, ${palette.dominant}88 0%, rgba(18,18,18,0) 100%)`
                    : "linear-gradient(180deg, rgba(29,185,84,0.22) 0%, rgba(18,18,18,0) 100%)",
            }}
          />

          {/* Sticky Top Bar */}
          <header className="sticky top-0 z-20 backdrop-blur-md bg-[#121212]/75 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
            <div className="flex md:hidden items-center gap-2 shrink-0">
              <div className="w-8 h-8 rounded-full bg-[#1DB954] flex items-center justify-center text-black">
                <Disc3 className="w-4 h-4" />
              </div>
            </div>

            <form onSubmit={handleSearch} className="flex-1 max-w-md relative">
              <Search className="w-4 h-4 text-[#b3b3b3] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search gospel songs, worship, or artists..."
                className="w-full bg-[#242424] hover:bg-[#2a2a2a] focus:bg-[#2a2a2a] rounded-full pl-10 pr-12 py-2.5 text-sm text-white placeholder:text-[#b3b3b3] focus:outline-none focus:ring-2 focus:ring-white/80 transition"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#b3b3b3] hover:text-white cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : (
                <kbd className="hidden sm:inline-flex items-center justify-center absolute right-3.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px] font-mono text-[#b3b3b3] bg-white/10 rounded pointer-events-none">
                  /
                </kbd>
              )}
            </form>

            {/* Quick filter pills */}
            <div className="hidden lg:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setGospelOnly((v) => !v)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  gospelOnly
                    ? "bg-[#1DB954] text-zinc-950"
                    : "bg-white/10 text-[#b3b3b3] hover:text-white hover:bg-white/15"
                }`}
                title="Scope search results to gospel and worship music"
              >
                Gospel Only
              </button>
              {(
                [
                  { id: "home", label: "Home" },
                  { id: "search", label: "Search" },
                  { id: "library", label: "Liked" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setNavTab(tab.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    navTab === tab.id
                      ? "bg-white text-zinc-950"
                      : "bg-white/10 text-white hover:bg-white/15"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </header>

          {/* Main Content Body */}
          <div className="relative z-10 px-4 sm:px-6 py-4">
            {errorMsg && (
              <div className="mb-5 rounded-lg bg-rose-500/15 border border-rose-500/30 px-4 py-3 text-sm text-rose-200 flex items-center justify-between gap-3">
                <span>{errorMsg}</span>
                <button
                  onClick={() => setErrorMsg(null)}
                  className="text-rose-200/70 hover:text-white cursor-pointer"
                  aria-label="Dismiss error"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Home Mood & Genre Chips */}
            {navTab === "home" && (
              <div className="flex items-center gap-2 overflow-x-auto pb-4 no-scrollbar">
                {MOOD_CHIPS.map((chip) => {
                  const active = selectedMood === chip.id;
                  return (
                    <button
                      key={chip.id}
                      onClick={() => setSelectedMood(chip.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        active
                          ? "bg-white text-zinc-950"
                          : "bg-white/10 text-white hover:bg-white/15"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Loading Skeleton */}
            {(navTab === "home" && loadingFeed) ||
            (navTab === "search" && loadingSearch) ? (
              <div className="space-y-6">
                <div className="h-8 w-48 rounded-md bg-white/10 animate-pulse" />
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-16 rounded-md bg-white/[0.07] animate-pulse"
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-[#181818] space-y-3 animate-pulse"
                    >
                      <div className="aspect-square rounded-md bg-white/[0.08]" />
                      <div className="h-3.5 w-3/4 rounded bg-white/[0.08]" />
                      <div className="h-3 w-1/2 rounded bg-white/[0.05]" />
                    </div>
                  ))}
                </div>
              </div>
            ) : navTab === "home" ? (
              <div className="space-y-8">
                {/* Greeting + 2x3 Quick Access Grid */}
                <section aria-label="Quick Picks">
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mb-4">
                    {greeting}
                  </h2>

                  {quickGridTracks.length === 0 ? (
                    <div className="rounded-lg bg-[#181818] p-8 text-center text-sm text-[#b3b3b3]">
                      No tracks available right now. Try searching above.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {quickGridTracks.map((track) => {
                        const isActive =
                          currentTrack?.videoId === track.videoId;
                        return (
                          <div
                            key={track.videoId}
                            onClick={() => playTrack(track)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                playTrack(track);
                              }
                            }}
                            className="group relative flex items-center gap-3 rounded-md overflow-hidden bg-white/[0.08] hover:bg-white/[0.16] transition-colors cursor-pointer pr-3"
                          >
                            <ArtworkImage
                              src={track.thumbnail}
                              alt={track.title}
                              eager
                              className="w-14 h-14 sm:w-16 sm:h-16 object-cover shrink-0 bg-[#282828] shadow-md"
                            />
                            <div className="min-w-0 flex-1 py-1">
                              <div
                                className={`text-sm font-bold truncate ${
                                  isActive ? "text-[#1DB954]" : "text-white"
                                }`}
                              >
                                {track.title}
                              </div>
                              <div className="text-xs text-[#b3b3b3] truncate mt-0.5">
                                {track.artist}
                              </div>
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                if (isActive) togglePlay();
                                else playTrack(track);
                              }}
                              aria-label={
                                isActive && isPlaying
                                  ? `Pause ${track.title}`
                                  : `Play ${track.title}`
                              }
                              className={`w-10 h-10 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-[0_8px_16px_rgba(0,0,0,0.45)] hover:scale-105 hover:bg-[#1ed760] transition-all duration-200 shrink-0 ${
                                isActive
                                  ? "opacity-100"
                                  : "opacity-0 group-hover:opacity-100"
                              }`}
                            >
                              {isActive && isPlaying ? (
                                <Pause className="w-4 h-4 fill-black" />
                              ) : (
                                <Play className="w-4 h-4 fill-black ml-0.5" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 66-Book KJV Audio Bible Browser */}
                {selectedMood === "bible" && (
                  <section
                    aria-label="KJV Audio Bible Books"
                    className="rounded-xl bg-[#181818] border border-white/10 p-4 sm:p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-white">
                          {bibleTranslation === "WEB"
                            ? "World English Bible (All 66 Books · 1,189 Chapters)"
                            : "KJV Audio Bible (All 66 Books · 1,189 Chapters)"}
                        </h3>
                        <p className="text-xs text-[#b3b3b3]">
                          Free public-domain audio streamed by book and chapter
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-full border border-white/10">
                          {(["KJV", "WEB"] as const).map((tr) => (
                            <button
                              key={tr}
                              onClick={() => setBibleTranslation(tr)}
                              className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                bibleTranslation === tr
                                  ? "bg-white text-black"
                                  : "text-[#b3b3b3] hover:text-white"
                              }`}
                            >
                              {tr === "KJV" ? "KJV" : "WEB (Modern)"}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-full border border-white/10">
                          {(["Old", "New"] as const).map((t) => (
                            <button
                              key={t}
                              onClick={() => {
                                setBibleTestament(t);
                                const first = BIBLE_BOOKS.find(
                                  (b) => b.testament === t
                                );
                                if (first) setSelectedBibleBook(first);
                              }}
                              className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                                bibleTestament === t
                                  ? "bg-[#1DB954] text-black"
                                  : "text-[#b3b3b3] hover:text-white"
                              }`}
                            >
                              {t} Testament
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {BIBLE_BOOKS.filter(
                        (b) => b.testament === bibleTestament
                      ).map((book) => {
                        const active = selectedBibleBook.id === book.id;
                        return (
                          <button
                            key={book.id}
                            onClick={() => setSelectedBibleBook(book)}
                            className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                              active
                                ? "bg-white text-black"
                                : "bg-[#242424] text-[#d4d4d8] hover:bg-[#2f2f2f]"
                            }`}
                          >
                            {book.name} ({book.chapters})
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-white/10">
                      <div className="text-xs font-bold text-[#1DB954] mb-2">
                        {selectedBibleBook.name} · {selectedBibleBook.chapters}{" "}
                        {selectedBibleBook.chapters === 1
                          ? "Chapter"
                          : "Chapters"}
                      </div>
                      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-1.5 max-h-56 overflow-y-auto pr-1">
                        {getBibleChapterTracks(
                          selectedBibleBook,
                          bibleTranslation
                        ).map(
                          (chTrack, idx, allCh) => {
                            const isActive =
                              currentTrack?.videoId === chTrack.videoId;
                            return (
                              <button
                                key={chTrack.videoId}
                                onClick={() => playTrack(chTrack, allCh)}
                                className={`py-1.5 px-2 rounded text-xs font-bold transition cursor-pointer ${
                                  isActive
                                    ? "bg-[#1DB954] text-black"
                                    : "bg-[#242424] text-white hover:bg-[#323232]"
                                }`}
                              >
                                Ch. {idx + 1}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>
                  </section>
                )}

                {/* Categorized Horizontal Shelves */}
                {selectedMood === "all" &&
                  HOME_SHELVES.map((shelf) => {
                    const tracks = categoryShelves[shelf.id] || [];
                    if (tracks.length === 0) return null;
                    return (
                      <section key={shelf.id} aria-label={shelf.title}>
                        <div className="flex items-center justify-between mb-4">
                          <div>
                            <h3 className="text-xl font-bold tracking-tight">
                              {shelf.title}
                            </h3>
                            <p className="text-xs text-[#b3b3b3] mt-0.5">
                              {shelf.subtitle}
                            </p>
                          </div>
                          <button
                            onClick={() => setSelectedMood(shelf.id)}
                            className="text-xs font-bold text-[#1DB954] hover:text-[#1ed760] transition cursor-pointer"
                          >
                            See all
                          </button>
                        </div>

                        <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
                          {tracks.slice(0, 10).map((track) => {
                            const isActive =
                              currentTrack?.videoId === track.videoId;
                            return (
                              <div
                                key={track.videoId}
                                onClick={() =>
                                  shelf.id === "videos"
                                    ? openVideo(track)
                                    : playTrack(track, tracks)
                                }
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    if (shelf.id === "videos") openVideo(track);
                                    else playTrack(track, tracks);
                                  }
                                }}
                                className="group shrink-0 w-40 sm:w-44 rounded-lg bg-[#181818] hover:bg-[#282828] p-3 transition-colors duration-200 cursor-pointer flex flex-col"
                              >
                                <div className="relative aspect-square w-full rounded-md overflow-hidden bg-[#282828] shadow-[0_8px_24px_rgba(0,0,0,0.5)] mb-2.5">
                                  <ArtworkImage
                                    src={track.thumbnail}
                                    alt={track.title}
                                    className="w-full h-full object-cover"
                                  />
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (isActive) togglePlay();
                                      else playTrack(track, tracks);
                                    }}
                                    aria-label={
                                      isActive && isPlaying
                                        ? `Pause ${track.title}`
                                        : `Play ${track.title}`
                                    }
                                    className={`absolute bottom-2 right-2 w-10 h-10 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-[0_8px_16px_rgba(0,0,0,0.5)] hover:scale-105 hover:bg-[#1ed760] transition-all duration-200 ${
                                      isActive
                                        ? "opacity-100 translate-y-0"
                                        : "opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0"
                                    }`}
                                  >
                                    {isActive && isPlaying ? (
                                      <Pause className="w-4 h-4 fill-current" />
                                    ) : (
                                      <Play className="w-4 h-4 fill-current ml-0.5" />
                                    )}
                                  </button>
                                </div>
                                <div
                                  className={`text-sm font-bold truncate ${
                                    isActive ? "text-[#1DB954]" : "text-white"
                                  }`}
                                >
                                  {track.title}
                                </div>
                                <div className="text-xs text-[#b3b3b3] truncate mt-1">
                                  {track.artist}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    );
                  })}

                {/* Square Album Art Shelf Grid */}
                {shelfTracks.length > 0 && (
                  <section aria-label="Trending Today">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-xl font-bold tracking-tight">
                        {selectedMood === "all"
                          ? "Trending Today"
                          : HOME_SHELVES.find((s) => s.id === selectedMood)
                              ?.title ||
                            MOOD_CHIPS.find((c) => c.id === selectedMood)
                              ?.label ||
                            "Trending Today"}
                      </h3>
                      <span className="text-xs font-semibold text-[#b3b3b3]">
                        {shelfTracks.length} picks
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4">
                      {shelfTracks.map((track) => {
                        const isActive =
                          currentTrack?.videoId === track.videoId;
                        const liked = likedTracks.some(
                          (t) => t.videoId === track.videoId
                        );
                        return (
                          <div
                            key={track.videoId}
                            onClick={() => playTrack(track)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                playTrack(track);
                              }
                            }}
                            className="group rounded-lg bg-[#181818] hover:bg-[#282828] p-3.5 transition-colors duration-200 cursor-pointer flex flex-col"
                          >
                            <div className="relative aspect-square w-full rounded-md overflow-hidden bg-[#282828] shadow-[0_8px_24px_rgba(0,0,0,0.5)] mb-3">
                              <ArtworkImage
                                src={track.thumbnail}
                                alt={track.title}
                                className="w-full h-full object-cover"
                              />
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPlaylistPickerTrack(track);
                                }}
                                aria-label="Add to playlist"
                                title="Add to playlist"
                                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-black/90 transition-all duration-200 cursor-pointer"
                              >
                                <ListPlus className="w-4 h-4" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isActive) togglePlay();
                                  else playTrack(track);
                                }}
                                aria-label={
                                  isActive && isPlaying
                                    ? `Pause ${track.title}`
                                    : `Play ${track.title}`
                                }
                                className={`absolute bottom-2 right-2 w-11 h-11 rounded-full bg-[#1DB954] text-black flex items-center justify-center shadow-[0_8px_16px_rgba(0,0,0,0.5)] hover:scale-105 hover:bg-[#1ed760] transition-all duration-200 ${
                                  isActive
                                    ? "opacity-100 translate-y-0"
                                    : "opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0"
                                }`}
                              >
                                {isActive && isPlaying ? (
                                  <Pause className="w-5 h-5 fill-black" />
                                ) : (
                                  <Play className="w-5 h-5 fill-black ml-0.5" />
                                )}
                              </button>
                            </div>

                            <div className="flex items-start justify-between gap-1.5 min-w-0">
                              <div className="min-w-0 flex-1">
                                <div
                                  className={`text-sm font-bold leading-snug line-clamp-2 ${
                                    isActive ? "text-[#1DB954]" : "text-white"
                                  }`}
                                >
                                  {track.title}
                                </div>
                                <div className="text-xs text-[#b3b3b3] truncate mt-1">
                                  {track.artist}
                                </div>
                              </div>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleLike(track);
                                }}
                                aria-label="Toggle like"
                                className="p-1 text-[#b3b3b3] hover:text-white transition shrink-0"
                              >
                                <Heart
                                  className={`w-4 h-4 ${
                                    liked
                                      ? "fill-[#1DB954] text-[#1DB954]"
                                      : ""
                                  }`}
                                />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Infinite scroll sentinel */}
                    <div
                      ref={loadMoreRef}
                      className="flex justify-center pt-6 pb-2 min-h-[48px]"
                    >
                      {loadingMore && (
                        <div className="flex items-center gap-2 text-xs text-[#b3b3b3]">
                          <Loader2 className="w-4 h-4 animate-spin text-[#1DB954]" />
                          <span>Loading more gospel tracks...</span>
                        </div>
                      )}
                    </div>
                  </section>
                )}
              </div>
            ) : (
              /* Search, Library & Custom Playlist Track Table */
              <div className="space-y-6">
                {navTab === "library" ? (
                  <div className="space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-2">
                      <div className="flex flex-col sm:flex-row sm:items-end gap-5">
                        <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-md bg-gradient-to-br from-[#450af5] via-[#7c5df9] to-[#c4efd9] flex items-center justify-center shadow-2xl shrink-0">
                          <Heart className="w-16 h-16 fill-white text-white" />
                        </div>
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                            Playlist
                          </span>
                          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight mt-1">
                            Liked Songs
                          </h2>
                          <p className="text-sm text-[#b3b3b3] mt-2 font-medium">
                            {likedTracks.length}{" "}
                            {likedTracks.length === 1 ? "song" : "songs"}
                          </p>
                        </div>
                      </div>
                      <div>
                        <input
                          ref={localFileInputRef}
                          type="file"
                          accept="audio/*"
                          multiple
                          className="hidden"
                          onChange={handleImportLocalFiles}
                        />
                        <button
                          onClick={() => localFileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1DB954] hover:bg-[#1ed760] text-black text-xs font-bold transition cursor-pointer"
                        >
                          <FolderOpen className="w-4 h-4" />
                          Import Local Audio
                        </button>
                      </div>
                    </div>

                    {localTracks.length > 0 && (
                      <div className="rounded-xl bg-[#181818] border border-white/10 p-4 space-y-2">
                        <h3 className="text-sm font-bold text-white">
                          Local Music ({localTracks.length})
                        </h3>
                        <div className="space-y-1">
                          {localTracks.map((lt) => {
                            const isActive =
                              currentTrack?.videoId === lt.videoId;
                            return (
                              <button
                                key={lt.videoId}
                                onClick={() => playTrack(lt, localTracks)}
                                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition cursor-pointer ${
                                  isActive
                                    ? "bg-white/15 text-[#1DB954]"
                                    : "hover:bg-white/[0.06] text-white"
                                }`}
                              >
                                <span className="text-xs font-semibold truncate pr-4">
                                  {lt.title}
                                </span>
                                <span className="text-[11px] text-[#b3b3b3] shrink-0">
                                  Local File
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : navTab === "playlist" && activePlaylist ? (
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 pb-2">
                    <div className="flex flex-col sm:flex-row sm:items-end gap-5">
                      <div className="w-36 h-36 sm:w-44 sm:h-44 rounded-md bg-[#282828] flex items-center justify-center shadow-2xl shrink-0 overflow-hidden">
                        {activePlaylist.tracks[0]?.thumbnail ? (
                          <ArtworkImage
                            src={activePlaylist.tracks[0].thumbnail}
                            alt={activePlaylist.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ListMusic className="w-16 h-16 text-[#b3b3b3]" />
                        )}
                      </div>
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider text-white/80">
                          Custom Playlist
                        </span>
                        <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight mt-1">
                          {activePlaylist.name}
                        </h2>
                        <p className="text-sm text-[#b3b3b3] mt-2 font-medium">
                          {activePlaylist.tracks.length}{" "}
                          {activePlaylist.tracks.length === 1 ? "song" : "songs"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {activePlaylist.tracks.length > 0 && (
                        <button
                          onClick={() =>
                            playTrack(
                              activePlaylist.tracks[0],
                              activePlaylist.tracks
                            )
                          }
                          className="px-5 py-2.5 rounded-full bg-[#1DB954] text-black text-sm font-bold hover:scale-105 transition cursor-pointer"
                        >
                          Play All
                        </button>
                      )}
                      <button
                        onClick={() => handleDeletePlaylist(activePlaylist.id)}
                        className="p-2.5 rounded-full bg-white/10 text-[#b3b3b3] hover:text-rose-400 hover:bg-white/15 transition cursor-pointer"
                        aria-label="Delete playlist"
                        title="Delete playlist"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <h2 className="text-2xl font-bold tracking-tight">
                      {query ? `Results for "${query}"` : "Search Music"}
                    </h2>
                  </div>
                )}

                {displayedTracks.length === 0 ? (
                  <div className="rounded-lg bg-[#181818] px-6 py-14 text-center">
                    <p className="text-sm font-semibold text-white">
                      {navTab === "search"
                        ? "Search for any gospel song, worship, or artist above"
                        : navTab === "playlist"
                          ? "This playlist is empty"
                          : "Songs you like will appear here"}
                    </p>
                    <p className="text-xs text-[#b3b3b3] mt-1.5">
                      {navTab === "search"
                        ? "Press / anytime to focus the search bar."
                        : navTab === "playlist"
                          ? "Use the + icon on any track to add songs here."
                          : "Click the heart icon on any track to save it."}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    <div className="grid grid-cols-[28px_1fr_auto] sm:grid-cols-[36px_1fr_auto_64px] items-center gap-3 px-3 py-2 border-b border-white/10 text-xs font-medium text-[#b3b3b3] uppercase tracking-wider">
                      <span className="text-center">#</span>
                      <span>Title</span>
                      <span aria-hidden="true" className="w-20" />
                      <span className="hidden sm:block text-right">Time</span>
                    </div>

                    {displayedTracks.map((track, idx) => {
                      const isActive =
                        currentTrack?.videoId === track.videoId;
                      const liked = likedTracks.some(
                        (t) => t.videoId === track.videoId
                      );
                      return (
                        <div
                          key={track.videoId}
                          onClick={() =>
                            playTrack(
                              track,
                              navTab === "playlist"
                                ? displayedTracks
                                : undefined
                            )
                          }
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              playTrack(track);
                            }
                          }}
                          className={`group grid grid-cols-[28px_1fr_auto] sm:grid-cols-[36px_1fr_auto_64px] items-center gap-3 px-3 py-2 rounded-md transition-colors cursor-pointer ${
                            isActive
                              ? "bg-white/[0.12]"
                              : "hover:bg-white/[0.07]"
                          }`}
                        >
                          <div className="flex items-center justify-center text-sm font-mono tabular-nums text-[#b3b3b3]">
                            {isActive && isPlaying ? (
                              <EqualizerBars />
                            ) : (
                              <>
                                <span className="group-hover:hidden">
                                  {idx + 1}
                                </span>
                                <Play className="w-3.5 h-3.5 fill-white text-white hidden group-hover:block" />
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-3 min-w-0">
                            <ArtworkImage
                              src={track.thumbnail}
                              alt={track.title}
                              className="w-10 h-10 rounded object-cover shrink-0 bg-[#282828]"
                            />
                            <div className="min-w-0">
                              <div
                                className={`text-sm font-semibold truncate ${
                                  isActive ? "text-[#1DB954]" : "text-white"
                                }`}
                              >
                                {track.title}
                              </div>
                              <div className="text-xs text-[#b3b3b3] truncate">
                                {track.artist}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-0.5">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDownloadTrack(track);
                              }}
                              className="hidden sm:flex p-1.5 text-[#b3b3b3] hover:text-white opacity-0 group-hover:opacity-100 transition cursor-pointer"
                              aria-label="Download M4A"
                              title="Download M4A"
                            >
                              <Download className="w-4 h-4" />
                            </button>

                            {navTab === "playlist" && activePlaylist ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRemoveTrackFromPlaylist(
                                    activePlaylist.id,
                                    track.videoId
                                  );
                                }}
                                className="p-1.5 text-[#b3b3b3] hover:text-rose-400 transition cursor-pointer"
                                aria-label="Remove from playlist"
                                title="Remove from playlist"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            ) : (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPlaylistPickerTrack(track);
                                }}
                                className="p-1.5 text-[#b3b3b3] hover:text-white opacity-80 sm:opacity-0 group-hover:opacity-100 transition cursor-pointer"
                                aria-label="Add to playlist"
                                title="Add to playlist"
                              >
                                <ListPlus className="w-4 h-4" />
                              </button>
                            )}

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleLike(track);
                              }}
                              className="p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer"
                              aria-label="Toggle like"
                            >
                              <Heart
                                className={`w-4 h-4 ${
                                  liked ? "fill-[#1DB954] text-[#1DB954]" : ""
                                }`}
                              />
                            </button>
                          </div>

                          <span className="hidden sm:block text-right text-xs font-mono tabular-nums text-[#b3b3b3]">
                            {track.durationText || "--:--"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Add to Playlist Picker Modal */}
      {playlistPickerTrack && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPlaylistPickerTrack(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-[#181818] border border-white/15 p-4 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-white">Add to Playlist</h4>
              <button
                onClick={() => setPlaylistPickerTrack(null)}
                className="p-1 text-[#b3b3b3] hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#b3b3b3] truncate">
              {playlistPickerTrack.title} · {playlistPickerTrack.artist}
            </p>

            <div className="space-y-1 max-h-48 overflow-y-auto">
              {playlists.length === 0 ? (
                <p className="text-xs text-[#b3b3b3] py-2">
                  No custom playlists yet. Create one below.
                </p>
              ) : (
                playlists.map((pl) => (
                  <button
                    key={pl.id}
                    onClick={() =>
                      handleAddTrackToPlaylist(pl.id, playlistPickerTrack)
                    }
                    className="w-full flex items-center justify-between px-3 py-2 rounded-lg bg-[#242424] hover:bg-[#2f2f2f] text-left text-xs font-semibold text-white transition cursor-pointer"
                  >
                    <span className="truncate">{pl.name}</span>
                    <span className="text-[#b3b3b3] font-mono">
                      {pl.tracks.length}
                    </span>
                  </button>
                ))
              )}
            </div>

            <form
              onSubmit={handleCreatePlaylist}
              className="flex items-center gap-2 pt-2 border-t border-white/10"
            >
              <input
                type="text"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                placeholder="New playlist name..."
                className="flex-1 min-w-0 bg-[#242424] rounded-lg px-3 py-2 text-xs text-white placeholder:text-[#b3b3b3] focus:outline-none focus:ring-1 focus:ring-white/60"
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg bg-[#1DB954] text-black text-xs font-bold cursor-pointer"
              >
                Create
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Spotify-Style Bottom Player Bar */}
      {currentTrack && (
        <footer className="shrink-0 bg-black border-t border-white/[0.08] px-3 sm:px-4 py-2.5 z-30 mb-14 md:mb-0">
          <div className="flex items-center justify-between gap-4">
            {/* Left */}
            <div className="flex items-center gap-3 min-w-0 flex-1 md:flex-none md:w-[30%]">
              <button
                onClick={() => openNowPlaying("player")}
                className="flex items-center gap-3 min-w-0 text-left cursor-pointer group"
              >
                <ArtworkImage
                  src={currentTrack.thumbnail}
                  alt={currentTrack.title}
                  eager
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded object-cover shrink-0 bg-[#282828] shadow"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate text-white group-hover:underline">
                    {currentTrack.title}
                  </div>
                  <div className="text-xs text-[#b3b3b3] truncate">
                    {currentTrack.artist}
                  </div>
                </div>
              </button>
              <button
                onClick={() => toggleLike(currentTrack)}
                className="hidden sm:flex p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer shrink-0"
                aria-label="Toggle like current track"
              >
                <Heart
                  className={`w-4 h-4 ${
                    isCurrentLiked ? "fill-[#1DB954] text-[#1DB954]" : ""
                  }`}
                />
              </button>
            </div>

            {/* Center */}
            <div className="flex flex-col items-center gap-1.5 md:w-[40%] max-w-xl">
              <div className="flex items-center gap-2 sm:gap-4">
                <button
                  onClick={() => setShuffle((s) => !s)}
                  className={`hidden md:flex relative p-1.5 transition cursor-pointer ${
                    shuffle
                      ? "text-[#1DB954]"
                      : "text-[#b3b3b3] hover:text-white"
                  }`}
                  aria-label="Shuffle"
                >
                  <Shuffle className="w-4 h-4" />
                  {shuffle && (
                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1DB954]" />
                  )}
                </button>

                <button
                  onClick={handlePrev}
                  className="hidden sm:flex p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer"
                  aria-label="Previous"
                >
                  <SkipBack className="w-5 h-5 fill-current" />
                </button>

                <button
                  onClick={togglePlay}
                  className="w-9 h-9 rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition cursor-pointer"
                  aria-label={isPlaying ? "Pause" : "Play"}
                >
                  {isBuffering ? (
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                  ) : isPlaying ? (
                    <Pause className="w-4 h-4 fill-black" />
                  ) : (
                    <Play className="w-4 h-4 fill-black ml-0.5" />
                  )}
                </button>

                <button
                  onClick={handleNext}
                  className="p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer"
                  aria-label="Next"
                >
                  <SkipForward className="w-5 h-5 fill-current" />
                </button>

                <button
                  onClick={() =>
                    setRepeatMode((m) =>
                      m === "off" ? "all" : m === "all" ? "one" : "off"
                    )
                  }
                  className={`hidden md:flex relative p-1.5 transition cursor-pointer ${
                    repeatMode !== "off"
                      ? "text-[#1DB954]"
                      : "text-[#b3b3b3] hover:text-white"
                  }`}
                  aria-label="Repeat"
                >
                  {repeatMode === "one" ? (
                    <Repeat1 className="w-4 h-4" />
                  ) : (
                    <Repeat className="w-4 h-4" />
                  )}
                  {repeatMode !== "off" && (
                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#1DB954]" />
                  )}
                </button>
              </div>

              <div className="hidden md:flex items-center gap-2 w-full">
                <span className="text-[11px] font-mono tabular-nums text-[#b3b3b3] w-9 text-right">
                  {formatShortTime(currentTime)}
                </span>
                <div className="relative flex-1 h-3 flex items-center group">
                  <div className="w-full h-1 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-white group-hover:bg-[#1DB954] rounded-full transition-colors"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={safeDuration || 100}
                    value={Math.min(currentTime, safeDuration || 100)}
                    onChange={(e) => handleSeek(Number(e.target.value))}
                    aria-label="Seek track"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
                <span className="text-[11px] font-mono tabular-nums text-[#b3b3b3] w-9">
                  {formatShortTime(safeDuration)}
                </span>
              </div>
            </div>

            {/* Right */}
            <div className="flex items-center justify-end gap-2 md:w-[30%] shrink-0">
              {sleepActive && (
                <button
                  onClick={() => setNowPlayingOpen(true)}
                  className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-full bg-[#1DB954]/15 text-[#1DB954] text-[11px] font-mono cursor-pointer"
                  title="Sleep timer active"
                >
                  <Moon className="w-3 h-3" />
                  {sleepEndOfTrack
                    ? "End"
                    : sleepSecondsLeft !== null
                      ? formatShortTime(sleepSecondsLeft)
                      : ""}
                </button>
              )}

              <button
                onClick={() => handleDownloadTrack(currentTrack)}
                className="hidden sm:flex p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer"
                aria-label="Download M4A"
                title="Download M4A"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                onClick={() => openNowPlaying("lyrics")}
                className="hidden sm:flex p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer"
                aria-label="Open lyrics"
                title="Lyrics"
              >
                <Mic2 className="w-4 h-4" />
              </button>

              <button
                onClick={() => openNowPlaying("queue")}
                className="hidden sm:flex p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer"
                aria-label="Open queue"
                title="Queue"
              >
                <ListMusic className="w-4 h-4" />
              </button>

              <div className="hidden lg:flex items-center gap-2 ml-1">
                <button
                  onClick={() => {
                    if (!audioRef.current) return;
                    const nextMuted = !muted;
                    setMuted(nextMuted);
                    audioRef.current.muted = nextMuted;
                  }}
                  className="text-[#b3b3b3] hover:text-white cursor-pointer"
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    setMuted(v === 0);
                    if (audioRef.current) {
                      audioRef.current.volume = v;
                      audioRef.current.muted = v === 0;
                    }
                  }}
                  aria-label="Volume"
                  className="w-20 h-1 rounded-lg appearance-none bg-white/25 cursor-pointer"
                />
              </div>

              <button
                onClick={() => setNowPlayingOpen(true)}
                className="p-1.5 text-[#b3b3b3] hover:text-white transition cursor-pointer"
                aria-label="Expand player"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 bg-black/95 backdrop-blur-lg border-t border-white/10 flex items-center justify-around"
      >
        <button
          onClick={() => setNavTab("home")}
          className={`flex flex-col items-center gap-0.5 text-[11px] cursor-pointer transition ${
            navTab === "home" ? "text-white font-semibold" : "text-[#b3b3b3]"
          }`}
        >
          <Home className="w-5 h-5" />
          Home
        </button>
        <button
          onClick={() => setNavTab("search")}
          className={`flex flex-col items-center gap-0.5 text-[11px] cursor-pointer transition ${
            navTab === "search" ? "text-white font-semibold" : "text-[#b3b3b3]"
          }`}
        >
          <Search className="w-5 h-5" />
          Search
        </button>
        <button
          onClick={() => setNavTab("library")}
          className={`flex flex-col items-center gap-0.5 text-[11px] cursor-pointer transition ${
            navTab === "library"
              ? "text-white font-semibold"
              : "text-[#b3b3b3]"
          }`}
        >
          <Library className="w-5 h-5" />
          Library
        </button>
      </nav>

      {/* In-App Gospel Video Player Modal */}
      {activeVideo && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="w-full max-w-3xl rounded-2xl bg-[#141416] border border-white/15 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="min-w-0 pr-3">
                <h4 className="text-sm font-bold text-white truncate">
                  {activeVideo.title}
                </h4>
                <p className="text-xs text-[#b3b3b3] truncate">
                  {activeVideo.artist}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleDownloadTrack(activeVideo)}
                  className="px-3 py-1.5 rounded-full bg-white/10 text-white hover:bg-white/20 text-xs font-bold cursor-pointer"
                >
                  Download Audio
                </button>
                <button
                  onClick={() => {
                    const t = activeVideo;
                    setActiveVideo(null);
                    playTrack(t);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#1DB954] text-black text-xs font-bold cursor-pointer"
                >
                  Listen as Audio
                </button>
                <button
                  onClick={() => setActiveVideo(null)}
                  className="p-1.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                  aria-label="Close video"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${encodeURIComponent(
                  activeVideo.videoId
                )}?autoplay=1&rel=0`}
                title={activeVideo.title}
                className="w-full h-full border-0"
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
              />
            </div>
            <div className="p-4 border-t border-white/10 max-h-56 overflow-y-auto">
              <h5 className="text-xs font-bold uppercase tracking-wider text-[#b3b3b3] mb-2.5">
                Up Next Videos
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(selectedMood === "videos"
                  ? homeTracks
                  : categoryShelves.videos || []
                )
                  .filter((v) => v.videoId !== activeVideo.videoId)
                  .slice(0, 12)
                  .map((v) => (
                    <button
                      key={v.videoId}
                      onClick={() => openVideo(v)}
                      className="flex items-center gap-3 p-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-left transition cursor-pointer"
                    >
                      <ArtworkImage
                        src={v.thumbnail}
                        alt={v.title}
                        className="w-20 h-12 rounded object-cover shrink-0 bg-[#282828]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white line-clamp-2">
                          {v.title}
                        </div>
                        <div className="text-[11px] text-[#b3b3b3] truncate mt-0.5">
                          {v.artist}
                        </div>
                      </div>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Now Playing Modal */}
      {currentTrack && (
        <NowPlayingModal
          open={nowPlayingOpen}
          initialTab={nowPlayingTab}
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
          onDownloadTrack={handleDownloadTrack}
          sleepSecondsLeft={sleepSecondsLeft}
          sleepEndOfTrack={sleepEndOfTrack}
          onSetSleepTimer={handleSetSleepTimer}
          lyricsSynced={lyricsSynced}
          lyricsPlain={lyricsPlain}
          lyricsLoading={lyricsLoading}
          lyricsInstrumental={lyricsInstrumental}
          queue={queue}
          onSelectQueueTrack={(t) => playTrack(t, queue)}
          onMoveQueueItem={handleMoveQueueItem}
          onRemoveQueueItem={handleRemoveQueueItem}
        />
      )}
    </div>
  );
}
