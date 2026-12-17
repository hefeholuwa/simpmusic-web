import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as DocumentPicker from "expo-document-picker";
import { Directory, File, Paths } from "expo-file-system";
import { WebView } from "react-native-webview";
import {
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import {
  Disc3,
  Download,
  FolderOpen,
  Heart,
  Home,
  Library,
  ListMusic,
  ListPlus,
  Moon,
  Music2,
  Pause,
  Play,
  Plus,
  Search,
  SkipForward,
  Trash2,
  X,
} from "lucide-react-native";
import type {
  CustomPlaylist,
  GospelMood,
  LyricLine,
  SleepTimerOption,
  TrackItem,
} from "./src/types";
import {
  fetchMobileHomeFeed,
  resolveMobileAudioUrl,
  resolveMobileVideoUrl,
  searchMobileSongs,
} from "./src/api/innertubeMobile";
import { fetchLyrics } from "./src/api/lyricsMobile";
import {
  BIBLE_BOOKS,
  getBibleChapterTracks,
  type BibleBook,
  type BibleTranslation,
} from "./src/data/bibleBooks";
import NowPlayingSheet from "./src/components/NowPlayingSheet";

const LIKED_KEY = "simpmusic_mobile_liked_v1";
const RECENT_KEY = "simpmusic_mobile_recent_v1";
const PLAYLISTS_KEY = "simpmusic_mobile_playlists_v1";
const DOWNLOADS_KEY = "zionsound_mobile_downloads_v1";
const LOCAL_KEY = "zionsound_mobile_local_v1";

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
    subtitle: "Psalms, Proverbs, Gospels, and dramatized scripture",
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

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function App() {
  const [navTab, setNavTab] = useState<
    "home" | "search" | "library" | "playlist"
  >("home");
  const [selectedMood, setSelectedMood] = useState<GospelMood>("all");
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
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [query, setQuery] = useState("");
  const [gospelOnly, setGospelOnly] = useState(true);
  const [searchTracks, setSearchTracks] = useState<TrackItem[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);

  const [likedTracks, setLikedTracks] = useState<TrackItem[]>([]);
  const [recentTracks, setRecentTracks] = useState<TrackItem[]>([]);
  const [downloadedTracks, setDownloadedTracks] = useState<TrackItem[]>([]);
  const [localTracks, setLocalTracks] = useState<TrackItem[]>([]);
  const [downloadingIds, setDownloadingIds] = useState<Record<string, boolean>>(
    {}
  );
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [pickerTrack, setPickerTrack] = useState<TrackItem | null>(null);

  // Audio & Player state
  const player = useAudioPlayer(null);
  const playerStatus = useAudioPlayerStatus(player);
  const [currentTrack, setCurrentTrack] = useState<TrackItem | null>(null);
  const [queue, setQueue] = useState<TrackItem[]>([]);
  const [isResolvingStream, setIsResolvingStream] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [activeVideo, setActiveVideo] = useState<TrackItem | null>(null);
  const [activeVideoUrl, setActiveVideoUrl] = useState<string | null>(null);
  const [loadingVideoUrl, setLoadingVideoUrl] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const playRequestIdRef = useRef(0);
  const shouldAutoPlayRef = useRef(false);

  const isPlaying = playerStatus.playing;
  const isBuffering = isResolvingStream || playerStatus.isBuffering;
  const positionSec = playerStatus.currentTime || 0;
  const durationSec =
    playerStatus.duration > 0
      ? playerStatus.duration
      : currentTrack?.durationSeconds || 0;

  // Lyrics & Sleep Timer
  const [lyricsSynced, setLyricsSynced] = useState<LyricLine[]>([]);
  const [lyricsPlain, setLyricsPlain] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsInstrumental, setLyricsInstrumental] = useState(false);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);

  // Configure background audio & load persisted library
  useEffect(() => {
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const style = document.createElement("style");
      style.textContent =
        "* { scrollbar-width: none; -ms-overflow-style: none; } *::-webkit-scrollbar { display: none; }";
      document.head.appendChild(style);
    }
    setAudioModeAsync({
      shouldPlayInBackground: true,
      playsInSilentMode: true,
      interruptionMode: "doNotMix",
    }).catch(() => {});

    AsyncStorage.multiGet([LIKED_KEY, RECENT_KEY, PLAYLISTS_KEY, DOWNLOADS_KEY, LOCAL_KEY])
      .then((entries) => {
        for (const [k, v] of entries) {
          if (!v) continue;
          if (k === LIKED_KEY) setLikedTracks(JSON.parse(v));
          if (k === RECENT_KEY) setRecentTracks(JSON.parse(v));
          if (k === PLAYLISTS_KEY) setPlaylists(JSON.parse(v));
          if (k === DOWNLOADS_KEY) setDownloadedTracks(JSON.parse(v));
          if (k === LOCAL_KEY) setLocalTracks(JSON.parse(v));
        }
      })
      .catch(() => {});
  }, []);

  // Load Home Feed on mood change
  useEffect(() => {
    let cancelled = false;
    setLoadingFeed(true);
    setHomePage(1);
    fetchMobileHomeFeed(selectedMood, 1)
      .then((res) => {
        if (!cancelled) {
          setHomeTracks(res.tracks);
          setHomeHasMore(res.hasMore);
        }
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("Unable to load Gospel feed.");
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
      fetchMobileHomeFeed(shelf.id, 1)
        .then((res) => {
          if (!cancelled && res.tracks.length > 0) {
            setCategoryShelves((prev) => ({ ...prev, [shelf.id]: res.tracks }));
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

  // Handle Android hardware / system back button
  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (activeVideo) {
        setActiveVideo(null);
        return true;
      }
      if (nowPlayingOpen) {
        setNowPlayingOpen(false);
        return true;
      }
      if (pickerTrack) {
        setPickerTrack(null);
        return true;
      }
      if (creatingPlaylist) {
        setCreatingPlaylist(false);
        return true;
      }
      if (navTab === "playlist") {
        setNavTab("library");
        return true;
      }
      if (navTab === "search" || navTab === "library") {
        setNavTab("home");
        return true;
      }
      if (selectedMood !== "all") {
        setSelectedMood("all");
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [
    activeVideo,
    nowPlayingOpen,
    pickerTrack,
    creatingPlaylist,
    navTab,
    selectedMood,
  ]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || !homeHasMore || loadingFeed) return;
    const nextPage = homePage + 1;
    setLoadingMore(true);
    try {
      const res = await fetchMobileHomeFeed(selectedMood, nextPage);
      setHomeTracks((prev) => {
        const seen = new Set(prev.map((t) => t.videoId));
        return [...prev, ...res.tracks.filter((t) => !seen.has(t.videoId))];
      });
      setHomePage(nextPage);
      setHomeHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, homeHasMore, loadingFeed, homePage, selectedMood]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoadingSearch(true);
    setErrorMsg(null);
    try {
      const results = await searchMobileSongs(query, gospelOnly);
      setSearchTracks(results);
    } catch {
      setErrorMsg("Search failed. Check your connection.");
    } finally {
      setLoadingSearch(false);
    }
  };

  const playTrack = useCallback(
    async (track: TrackItem, customQueue?: TrackItem[]) => {
      const reqId = ++playRequestIdRef.current;
      shouldAutoPlayRef.current = true;
      setCurrentTrack(track);
      setIsResolvingStream(true);
      setErrorMsg(null);

      if (customQueue && customQueue.length > 0) {
        setQueue(customQueue);
      } else {
        setQueue((prev) => {
          const exists = prev.some((t) => t.videoId === track.videoId);
          if (exists) return prev;
          const base = homeTracks.length > 0 ? homeTracks : [track];
          return [track, ...base.filter((t) => t.videoId !== track.videoId)];
        });
      }

      setRecentTracks((prev) => {
        const next = [
          track,
          ...prev.filter((t) => t.videoId !== track.videoId),
        ].slice(0, 25);
        AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });

      setLyricsSynced([]);
      setLyricsPlain(null);
      setLyricsInstrumental(false);
      if (
        track.videoId.startsWith("local_") ||
        track.videoId.startsWith("kjv_") ||
        track.videoId.startsWith("web_")
      ) {
        setLyricsLoading(false);
      } else {
        setLyricsLoading(true);
        fetchLyrics(track.title, track.artist, track.durationSeconds)
          .then((res) => {
            setLyricsSynced(res.synced);
            setLyricsPlain(res.plain);
            setLyricsInstrumental(Boolean(res.instrumental));
          })
          .finally(() => setLyricsLoading(false));
      }

      try {
        const streamUrl =
          track.audioUrl || (await resolveMobileAudioUrl(track.videoId));
        if (reqId !== playRequestIdRef.current) return;
        if (!streamUrl) {
          shouldAutoPlayRef.current = false;
          setIsResolvingStream(false);
          setErrorMsg("Could not play this track. Try another one.");
          return;
        }

        player.replace({ uri: streamUrl });
        player.play();
        if (Platform.OS !== "web") {
          try {
            player.setActiveForLockScreen(
              true,
              {
                title: track.title,
                artist: track.artist,
                artworkUrl: track.thumbnail || undefined,
              },
              {
                showSeekForward: true,
                showSeekBackward: true,
                seekForwardIntervalSeconds: 15,
                seekBackwardIntervalSeconds: 15,
              }
            );
          } catch {}
        }
      } catch {
        if (reqId === playRequestIdRef.current) {
          shouldAutoPlayRef.current = false;
          setErrorMsg("Playback error. Please try another track.");
        }
      } finally {
        if (reqId === playRequestIdRef.current) {
          setIsResolvingStream(false);
        }
      }
    },
    [homeTracks, player]
  );

  const handleNext = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    if (repeatMode === "one") {
      player.seekTo(0).then(() => player.play());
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
      player.pause();
    }
  }, [currentTrack, queue, repeatMode, shuffle, playTrack, player]);

  useEffect(() => {
    if (shouldAutoPlayRef.current && playerStatus.isLoaded && !playerStatus.playing) {
      shouldAutoPlayRef.current = false;
      try {
        player.play();
      } catch {}
    } else if (playerStatus.playing) {
      shouldAutoPlayRef.current = false;
    }
  }, [playerStatus.isLoaded, playerStatus.playing, player]);

  useEffect(() => {
    if (!playerStatus.didJustFinish) return;
    if (sleepEndOfTrack) {
      setSleepEndOfTrack(false);
      player.pause();
      return;
    }
    handleNext();
  }, [playerStatus.didJustFinish, sleepEndOfTrack, handleNext, player]);

  const handlePrev = useCallback(() => {
    if (positionSec > 3) {
      player.seekTo(0);
      return;
    }
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex((t) => t.videoId === currentTrack.videoId);
    if (idx > 0) playTrack(queue[idx - 1], queue);
  }, [positionSec, currentTrack, queue, playTrack, player]);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      shouldAutoPlayRef.current = false;
      player.pause();
    } else {
      shouldAutoPlayRef.current = true;
      player.play();
    }
  }, [isPlaying, player]);

  const handleDownloadTrack = useCallback(
    async (track: TrackItem, isVideo = false) => {
      if (Platform.OS === "web") {
        const webUrl =
          track.audioUrl ||
          `${
            process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000"
          }/api/download?videoId=${encodeURIComponent(
            track.videoId
          )}&title=${encodeURIComponent(track.title)}`;
        Linking.openURL(webUrl).catch(() => {});
        return;
      }
      if (downloadingIds[track.videoId]) return;
      setDownloadingIds((prev) => ({ ...prev, [track.videoId]: true }));
      setErrorMsg(null);
      try {
        let sourceUrl: string | null = null;
        let ext = ".m4a";
        if (isVideo) {
          sourceUrl = await resolveMobileVideoUrl(track.videoId, true);
          if (!sourceUrl) {
            setErrorMsg(
              "This video is HLS-only. Tap Audio Mode and download the audio instead."
            );
            return;
          }
          ext = ".mp4";
        } else {
          sourceUrl =
            track.audioUrl || (await resolveMobileAudioUrl(track.videoId));
          if (!sourceUrl) {
            setErrorMsg("Could not resolve audio for download.");
            return;
          }
          if (sourceUrl.includes(".mp3")) ext = ".mp3";
        }

        const dir = new Directory(Paths.document, "downloads");
        if (!dir.exists) {
          dir.create({ intermediates: true, idempotent: true });
        }
        const dest = new File(dir, `${track.videoId}${ext}`);
        const saved = await File.downloadFileAsync(sourceUrl, dest, {
          idempotent: true,
        });
        const offlineItem: TrackItem = {
          ...track,
          audioUrl: saved.uri,
          album: isVideo ? "Offline Video" : "Offline Audio",
        };
        setDownloadedTracks((prev) => {
          const next = [
            offlineItem,
            ...prev.filter((t) => t.videoId !== track.videoId),
          ];
          AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(next)).catch(
            () => {}
          );
          return next;
        });
      } catch {
        setErrorMsg("Download failed. Check your connection and try again.");
      } finally {
        setDownloadingIds((prev) => {
          const next = { ...prev };
          delete next[track.videoId];
          return next;
        });
      }
    },
    [downloadingIds]
  );

  const handleRemoveDownload = useCallback((videoId: string) => {
    setDownloadedTracks((prev) => {
      const target = prev.find((t) => t.videoId === videoId);
      if (target?.audioUrl && target.audioUrl.startsWith("file://")) {
        try {
          const f = new File(target.audioUrl);
          if (f.exists) f.delete();
        } catch {}
      }
      const next = prev.filter((t) => t.videoId !== videoId);
      AsyncStorage.setItem(DOWNLOADS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const handleImportLocalAudio = useCallback(async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: "audio/*",
        multiple: true,
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets || res.assets.length === 0) return;
      const imported: TrackItem[] = res.assets.map((asset, idx) => ({
        videoId: `local_${Date.now()}_${idx}`,
        title: asset.name.replace(/\.[^.]+$/, ""),
        artist: "Local Device Audio",
        album: "On Device",
        thumbnail: "",
        audioUrl: asset.uri,
      }));
      setLocalTracks((prev) => {
        const next = [...imported, ...prev];
        if (Platform.OS !== "web") {
          AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
        }
        return next;
      });
    } catch {
      setErrorMsg("Could not import local audio files.");
    }
  }, []);

  const handleRemoveLocalTrack = useCallback((videoId: string) => {
    setLocalTracks((prev) => {
      const next = prev.filter((t) => t.videoId !== videoId);
      if (Platform.OS !== "web") {
        AsyncStorage.setItem(LOCAL_KEY, JSON.stringify(next)).catch(() => {});
      }
      return next;
    });
  }, []);

  const openVideo = useCallback(
    async (track: TrackItem) => {
      shouldAutoPlayRef.current = false;
      try {
        player.pause();
      } catch {}
      setActiveVideo(track);
      setActiveVideoUrl(null);
      if (Platform.OS !== "web") {
        setLoadingVideoUrl(true);
        try {
          const directUrl = await resolveMobileVideoUrl(track.videoId);
          setActiveVideoUrl(directUrl);
        } finally {
          setLoadingVideoUrl(false);
        }
      }
    },
    [player]
  );

  const handleSeek = useCallback(
    async (sec: number) => {
      await player.seekTo(Math.max(0, sec));
    },
    [player]
  );

  const toggleLike = (track: TrackItem) => {
    setLikedTracks((prev) => {
      const exists = prev.some((t) => t.videoId === track.videoId);
      const next = exists
        ? prev.filter((t) => t.videoId !== track.videoId)
        : [track, ...prev];
      AsyncStorage.setItem(LIKED_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const persistPlaylists = (next: CustomPlaylist[]) => {
    setPlaylists(next);
    AsyncStorage.setItem(PLAYLISTS_KEY, JSON.stringify(next)).catch(() => {});
  };

  const handleCreatePlaylist = () => {
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    const created: CustomPlaylist = {
      id: `pl_${Date.now()}`,
      name: trimmed,
      tracks: pickerTrack ? [pickerTrack] : [],
      createdAt: Date.now(),
    };
    persistPlaylists([created, ...playlists]);
    setNewPlaylistName("");
    setCreatingPlaylist(false);
    setPickerTrack(null);
    setActivePlaylistId(created.id);
    setNavTab("playlist");
  };

  const handleAddTrackToPlaylist = (playlistId: string, track: TrackItem) => {
    const next = playlists.map((p) =>
      p.id === playlistId && !p.tracks.some((t) => t.videoId === track.videoId)
        ? { ...p, tracks: [...p.tracks, track] }
        : p
    );
    persistPlaylists(next);
    setPickerTrack(null);
  };

  const handleSetSleepTimer = (opt: SleepTimerOption) => {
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
  };

  useEffect(() => {
    if (sleepSecondsLeft === null) return;
    if (sleepSecondsLeft <= 0) {
      player.pause();
      setSleepSecondsLeft(null);
      return;
    }
    const t = setTimeout(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(t);
  }, [sleepSecondsLeft, player]);

  const activePlaylist =
    navTab === "playlist"
      ? playlists.find((p) => p.id === activePlaylistId) || null
      : null;

  const isCurrentLiked = currentTrack
    ? likedTracks.some((t) => t.videoId === currentTrack.videoId)
    : false;

  const spotlightTrack = homeTracks[0] || null;
  const chartTracks = homeTracks.slice(1);

  const safeDuration =
    durationSec > 0 ? durationSec : currentTrack?.durationSeconds || 0;
  const progressPct =
    safeDuration > 0 ? Math.min(100, (positionSec / safeDuration) * 100) : 0;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.outerWrapper} edges={["top", "bottom"]}>
        <StatusBar barStyle="light-content" />

      <View style={styles.mobileShell}>
        {errorMsg && (
          <TouchableOpacity
            onPress={() => setErrorMsg(null)}
            style={styles.globalErrorBanner}
          >
            <Text style={styles.globalErrorText}>{errorMsg}</Text>
          </TouchableOpacity>
        )}
        {/* HOME TAB */}
        {navTab === "home" && (
          <View style={styles.screen}>
            <View style={styles.topHeader}>
              <View style={styles.brandRow}>
                <View style={styles.brandDot}>
                  <Disc3 size={18} color="#07110C" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.greeting}>{getGreeting()}</Text>
                  <Text style={styles.subGreeting}>Your Gospel Sanctuary</Text>
                </View>
                <View style={styles.badgePill}>
                  <View style={styles.badgeLiveDot} />
                  <Text style={styles.badgePillText}>ZIONSOUND</Text>
                </View>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsRow}
              >
                {MOOD_CHIPS.map((chip) => {
                  const active = selectedMood === chip.id;
                  return (
                    <TouchableOpacity
                      key={chip.id}
                      onPress={() => setSelectedMood(chip.id)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {chip.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>

            {errorMsg && <Text style={styles.errorBanner}>{errorMsg}</Text>}

            {loadingFeed ? (
              <View style={styles.centerLoader}>
                <ActivityIndicator size="large" color="#F5C451" />
              </View>
            ) : (
              <FlatList
                data={chartTracks}
                showsVerticalScrollIndicator={false}
                keyExtractor={(item) => item.videoId}
                contentContainerStyle={styles.feedContent}
                onEndReached={handleLoadMore}
                onEndReachedThreshold={0.4}
                ListHeaderComponent={
                  <View>
                    {selectedMood === "bible" && (
                      <View style={styles.bibleBrowserBox}>
                        <Text style={styles.bibleBrowserTitle}>
                          {bibleTranslation === "WEB"
                            ? "World English Bible (66 Books)"
                            : "KJV Audio Bible (66 Books)"}
                        </Text>
                        <Text style={styles.bibleBrowserSub}>
                          Free public-domain audio by book and chapter
                        </Text>
                        <View style={styles.testamentRow}>
                          {(["KJV", "WEB"] as const).map((tr) => (
                            <TouchableOpacity
                              key={tr}
                              onPress={() => setBibleTranslation(tr)}
                              style={[
                                styles.testamentBtn,
                                bibleTranslation === tr &&
                                  styles.bookChipActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.testamentText,
                                  bibleTranslation === tr &&
                                    styles.bookChipTextActive,
                                ]}
                              >
                                {tr === "KJV" ? "KJV" : "WEB (Modern)"}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <View style={styles.testamentRow}>
                          {(["Old", "New"] as const).map((t) => (
                            <TouchableOpacity
                              key={t}
                              onPress={() => {
                                setBibleTestament(t);
                                const first = BIBLE_BOOKS.find(
                                  (b) => b.testament === t
                                );
                                if (first) setSelectedBibleBook(first);
                              }}
                              style={[
                                styles.testamentBtn,
                                bibleTestament === t &&
                                  styles.testamentBtnActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.testamentText,
                                  bibleTestament === t &&
                                    styles.testamentTextActive,
                                ]}
                              >
                                {t} Testament
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ gap: 6, paddingVertical: 8 }}
                        >
                          {BIBLE_BOOKS.filter(
                            (b) => b.testament === bibleTestament
                          ).map((book) => {
                            const active = selectedBibleBook.id === book.id;
                            return (
                              <TouchableOpacity
                                key={book.id}
                                onPress={() => setSelectedBibleBook(book)}
                                style={[
                                  styles.bookChip,
                                  active && styles.bookChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.bookChipText,
                                    active && styles.bookChipTextActive,
                                  ]}
                                >
                                  {book.name} ({book.chapters})
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </ScrollView>
                        <Text style={styles.chapterHeading}>
                          {selectedBibleBook.name} · {selectedBibleBook.chapters}{" "}
                          {selectedBibleBook.chapters === 1
                            ? "Chapter"
                            : "Chapters"}
                        </Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          contentContainerStyle={{ gap: 6, paddingTop: 4 }}
                        >
                          {getBibleChapterTracks(
                            selectedBibleBook,
                            bibleTranslation
                          ).map(
                            (chTrack, idx, allCh) => {
                              const isActive =
                                currentTrack?.videoId === chTrack.videoId;
                              return (
                                <TouchableOpacity
                                  key={chTrack.videoId}
                                  onPress={() => playTrack(chTrack, allCh)}
                                  style={[
                                    styles.chapterPill,
                                    isActive && styles.chapterPillActive,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.chapterPillText,
                                      isActive && styles.chapterPillTextActive,
                                    ]}
                                  >
                                    Ch. {idx + 1}
                                  </Text>
                                </TouchableOpacity>
                              );
                            }
                          )}
                        </ScrollView>
                      </View>
                    )}

                    {selectedMood === "all" && spotlightTrack && (
                      <TouchableOpacity
                        activeOpacity={0.92}
                        onPress={() => playTrack(spotlightTrack)}
                        style={styles.heroCard}
                      >
                        <Image
                          source={{ uri: spotlightTrack.thumbnail }}
                          style={styles.heroArt}
                        />
                        <View style={styles.heroMeta}>
                          <Text style={styles.heroEyebrow}>
                            WORSHIP SPOTLIGHT
                          </Text>
                          <Text style={styles.heroTitle} numberOfLines={2}>
                            {spotlightTrack.title}
                          </Text>
                          <Text style={styles.heroArtist} numberOfLines={1}>
                            {spotlightTrack.artist}
                          </Text>
                          <View style={styles.heroActions}>
                            <View style={styles.heroPlayPill}>
                              {currentTrack?.videoId === spotlightTrack.videoId &&
                              isPlaying ? (
                                <Pause size={13} color="#0B0E14" fill="#0B0E14" />
                              ) : (
                                <Play size={13} color="#0B0E14" fill="#0B0E14" />
                              )}
                              <Text style={styles.heroPlayText}>
                                {currentTrack?.videoId === spotlightTrack.videoId &&
                                isPlaying
                                  ? "Playing"
                                  : "Play Spotlight"}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </TouchableOpacity>
                    )}

                    {selectedMood === "all" &&
                      HOME_SHELVES.map((shelf) => {
                        const tracks = categoryShelves[shelf.id] || [];
                        if (tracks.length === 0) return null;
                        return (
                          <View key={shelf.id} style={{ marginBottom: 24 }}>
                            <View style={styles.bibleHeaderRow}>
                              <View style={{ flex: 1, paddingRight: 12 }}>
                                <Text
                                  style={[styles.sectionHeading, { marginBottom: 2 }]}
                                >
                                  {shelf.title}
                                </Text>
                                <Text
                                  style={{ color: "#8B95A7", fontSize: 11 }}
                                  numberOfLines={1}
                                >
                                  {shelf.subtitle}
                                </Text>
                              </View>
                              <TouchableOpacity
                                onPress={() => setSelectedMood(shelf.id)}
                                hitSlop={8}
                              >
                                <Text style={styles.seeAllText}>See all</Text>
                              </TouchableOpacity>
                            </View>
                            <ScrollView
                              horizontal
                              showsHorizontalScrollIndicator={false}
                              contentContainerStyle={{ gap: 12, paddingRight: 8 }}
                            >
                              {tracks.slice(0, 10).map((t) => {
                                const active = currentTrack?.videoId === t.videoId;
                                return (
                                  <TouchableOpacity
                                    key={t.videoId}
                                    onPress={() =>
                                      shelf.id === "videos"
                                        ? openVideo(t)
                                        : playTrack(t, tracks)
                                    }
                                    style={[
                                      styles.bibleCard,
                                      active && { borderColor: "#E8B95A" },
                                    ]}
                                  >
                                    <View>
                                      <Image
                                        source={{ uri: t.thumbnail }}
                                        style={styles.bibleArt}
                                      />
                                      {active && (
                                        <View style={styles.playingBadge}>
                                          {isPlaying ? (
                                            <Pause size={13} color="#0B0E14" fill="#0B0E14" />
                                          ) : (
                                            <Play size={13} color="#0B0E14" fill="#0B0E14" />
                                          )}
                                        </View>
                                      )}
                                    </View>
                                    <Text
                                      style={[
                                        styles.cardTitle,
                                        active && { color: "#E8B95A" },
                                      ]}
                                      numberOfLines={2}
                                    >
                                      {t.title}
                                    </Text>
                                    <Text style={styles.cardArtist} numberOfLines={1}>
                                      {t.artist}
                                    </Text>
                                  </TouchableOpacity>
                                );
                              })}
                            </ScrollView>
                          </View>
                        );
                      })}
                    <Text style={styles.sectionHeading}>
                      {selectedMood === "all"
                        ? "Top Gospel Charts"
                        : HOME_SHELVES.find((s) => s.id === selectedMood)?.title ||
                          MOOD_CHIPS.find((c) => c.id === selectedMood)?.label ||
                          "Top Gospel Charts"}
                    </Text>
                  </View>
                }
                renderItem={({ item, index }) => {
                  const active = currentTrack?.videoId === item.videoId;
                  const liked = likedTracks.some(
                    (t) => t.videoId === item.videoId
                  );
                  return (
                    <TouchableOpacity
                      onPress={() =>
                        selectedMood === "videos"
                          ? openVideo(item)
                          : playTrack(item)
                      }
                      style={[
                        styles.chartRow,
                        active && styles.chartRowActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chartRank,
                          active && { color: "#E8B95A" },
                        ]}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </Text>
                      <Image
                        source={{ uri: item.thumbnail }}
                        style={styles.chartThumb}
                      />
                      <View style={styles.chartMeta}>
                        <Text
                          style={[
                            styles.listTitle,
                            active && { color: "#E8B95A" },
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.listArtist} numberOfLines={1}>
                          {item.artist}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setPickerTrack(item)}
                        style={styles.rowBtn}
                      >
                        <ListPlus size={17} color="#8B95A7" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => toggleLike(item)}
                        style={styles.rowBtn}
                      >
                        <Heart
                          size={17}
                          color={liked ? "#E8B95A" : "#8B95A7"}
                          fill={liked ? "#E8B95A" : "transparent"}
                        />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                }}
                ListFooterComponent={
                  loadingMore ? (
                    <ActivityIndicator
                      style={{ marginVertical: 20 }}
                      color="#F5C451"
                    />
                  ) : undefined
                }
              />
            )}
          </View>
        )}

        {/* SEARCH TAB */}
        {navTab === "search" && (
          <View style={styles.screen}>
            <View style={styles.topHeader}>
              <View style={styles.searchHeaderRow}>
                <Text style={styles.greeting}>Search</Text>
                <TouchableOpacity
                  onPress={() => setGospelOnly((v) => !v)}
                  style={[
                    styles.gospelPill,
                    gospelOnly && { backgroundColor: "#F5C451" },
                  ]}
                >
                  <Text
                    style={[
                      styles.gospelPillText,
                      gospelOnly && { color: "#000000" },
                    ]}
                  >
                    Gospel Only
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={styles.searchInputBox}>
                <Search size={18} color="#B3B3B3" />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={handleSearch}
                  returnKeyType="search"
                  placeholder="Search gospel songs, worship, or artists..."
                  placeholderTextColor="#888"
                  style={styles.searchInput}
                />
                {query.length > 0 && (
                  <TouchableOpacity onPress={() => setQuery("")}>
                    <X size={18} color="#B3B3B3" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {loadingSearch ? (
              <View style={styles.centerLoader}>
                <ActivityIndicator size="large" color="#F5C451" />
              </View>
            ) : (
              <FlatList
                data={searchTracks}
                showsVerticalScrollIndicator={false}
                keyExtractor={(item) => item.videoId}
                contentContainerStyle={{ padding: 16, paddingBottom: 150 }}
                ListEmptyComponent={
                  <View style={styles.browseWrap}>
                    <View style={styles.emptyBox}>
                      <Search size={30} color="#F5C451" />
                      <Text style={styles.emptyTitle}>Find your worship sound</Text>
                      <Text style={styles.emptySub}>
                        Search songs, Audio Bible, sermons, or tap a category below.
                      </Text>
                    </View>
                    <Text style={styles.browseHeading}>Browse Categories</Text>
                    <View style={styles.browseGrid}>
                      {HOME_SHELVES.map((cat) => (
                        <TouchableOpacity
                          key={cat.id}
                          onPress={() => {
                            setSelectedMood(cat.id);
                            setNavTab("home");
                          }}
                          style={styles.browseCard}
                        >
                          <Text style={styles.browseCardTitle}>{cat.title}</Text>
                          <Text style={styles.browseCardSub} numberOfLines={2}>
                            {cat.subtitle}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                }
                renderItem={({ item }) => {
                  const active = currentTrack?.videoId === item.videoId;
                  const liked = likedTracks.some(
                    (t) => t.videoId === item.videoId
                  );
                  return (
                    <TouchableOpacity
                      onPress={() =>
                        selectedMood === "videos"
                          ? openVideo(item)
                          : playTrack(item)
                      }
                      style={[
                        styles.listRow,
                        active && styles.listRowActive,
                      ]}
                    >
                      <Image
                        source={{ uri: item.thumbnail }}
                        style={styles.listThumb}
                      />
                      <View style={styles.listMeta}>
                        <Text
                          style={[
                            styles.listTitle,
                            active && { color: "#F5C451" },
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.listArtist} numberOfLines={1}>
                          {item.artist}
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => setPickerTrack(item)}
                        style={styles.rowBtn}
                      >
                        <ListPlus size={18} color="#B3B3B3" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => toggleLike(item)}
                        style={styles.rowBtn}
                      >
                        <Heart
                          size={18}
                          color={liked ? "#F5C451" : "#B3B3B3"}
                          fill={liked ? "#F5C451" : "transparent"}
                        />
                      </TouchableOpacity>
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </View>
        )}

        {/* LIBRARY TAB */}
        {navTab === "library" && (
          <View style={styles.screen}>
            <View style={styles.ambientGlowPurple} />
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ padding: 16, paddingBottom: 160 }}
            >
              <View style={styles.libHeader}>
                <Text style={styles.greeting}>Your Library</Text>
                <TouchableOpacity
                  onPress={() => setCreatingPlaylist((v) => !v)}
                  style={styles.iconCircle}
                >
                  <Plus size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {creatingPlaylist && (
                <View style={styles.newPlRow}>
                  <TextInput
                    value={newPlaylistName}
                    onChangeText={setNewPlaylistName}
                    placeholder="Playlist name..."
                    placeholderTextColor="#888"
                    style={styles.newPlInput}
                  />
                  <TouchableOpacity
                    onPress={handleCreatePlaylist}
                    style={styles.newPlSave}
                  >
                    <Text style={styles.newPlSaveText}>Save</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Featured Saved Worship Card */}
              <View style={styles.likedBanner}>
                <View style={styles.likedIconBox}>
                  <Heart size={22} color="#E8B95A" fill="#E8B95A" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.likedBannerTitle}>Saved Worship</Text>
                  <Text style={styles.likedBannerSub}>
                    Collection · {likedTracks.length}{" "}
                    {likedTracks.length === 1 ? "track" : "tracks"}
                  </Text>
                </View>
                {likedTracks.length > 0 && (
                  <TouchableOpacity
                    onPress={() => playTrack(likedTracks[0], likedTracks)}
                    style={styles.likedPlayBtn}
                  >
                    <Play size={18} color="#000" fill="#000" />
                  </TouchableOpacity>
                )}
              </View>

              {/* Import Local Device Audio */}
              <TouchableOpacity
                onPress={handleImportLocalAudio}
                style={styles.localImportBtn}
              >
                <FolderOpen size={18} color="#E8B95A" />
                <Text style={styles.localImportText}>
                  Import Local Music from Device
                </Text>
              </TouchableOpacity>

              {localTracks.length > 0 && (
                <View style={{ marginBottom: 16 }}>
                  <Text style={styles.sectionHeading}>
                    Local Music ({localTracks.length})
                  </Text>
                  {localTracks.map((item) => {
                    const active = currentTrack?.videoId === item.videoId;
                    return (
                      <TouchableOpacity
                        key={item.videoId}
                        onPress={() => playTrack(item, localTracks)}
                        style={[
                          styles.listRow,
                          active && styles.chartRowActive,
                        ]}
                      >
                        <View style={[styles.listThumb, styles.plFallback]}>
                          <Music2 size={20} color="#E8B95A" />
                        </View>
                        <View style={styles.listMeta}>
                          <Text
                            style={[
                              styles.listTitle,
                              active && { color: "#E8B95A" },
                            ]}
                            numberOfLines={1}
                          >
                            {item.title}
                          </Text>
                          <Text style={styles.listArtist} numberOfLines={1}>
                            {item.artist}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleRemoveLocalTrack(item.videoId)}
                          style={styles.rowBtn}
                        >
                          <Trash2 size={16} color="#8B95A7" />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Offline Downloads */}
              {downloadedTracks.length > 0 && (
                <View style={{ marginBottom: 16 }}>
                  <Text style={styles.sectionHeading}>
                    Offline Downloads ({downloadedTracks.length})
                  </Text>
                  {downloadedTracks.map((item) => {
                    const isVideoFile =
                      item.album === "Offline Video" ||
                      item.audioUrl?.endsWith(".mp4");
                    return (
                      <TouchableOpacity
                        key={`dl_${item.videoId}`}
                        onPress={() =>
                          isVideoFile && item.audioUrl
                            ? (() => {
                                shouldAutoPlayRef.current = false;
                                try {
                                  player.pause();
                                } catch {}
                                setActiveVideo(item);
                                setActiveVideoUrl(item.audioUrl || null);
                              })()
                            : playTrack(item, downloadedTracks)
                        }
                        style={styles.listRow}
                      >
                        <Image
                          source={{ uri: item.thumbnail }}
                          style={styles.listThumb}
                        />
                        <View style={styles.listMeta}>
                          <Text style={styles.listTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.listArtist} numberOfLines={1}>
                            {item.album || "Offline"} · {item.artist}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => handleRemoveDownload(item.videoId)}
                          style={styles.rowBtn}
                        >
                          <Trash2 size={16} color="#8B95A7" />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {/* Custom Playlists */}
              {playlists.map((pl) => (
                <TouchableOpacity
                  key={pl.id}
                  onPress={() => {
                    setActivePlaylistId(pl.id);
                    setNavTab("playlist");
                  }}
                  style={styles.listRow}
                >
                  <View style={[styles.listThumb, styles.plFallback]}>
                    <ListMusic size={20} color="#B3B3B3" />
                  </View>
                  <View style={styles.listMeta}>
                    <Text style={styles.listTitle}>{pl.name}</Text>
                    <Text style={styles.listArtist}>
                      Playlist · {pl.tracks.length} songs
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}

              {/* Liked Tracks */}
              {likedTracks.map((item) => (
                <TouchableOpacity
                  key={item.videoId}
                  onPress={() => playTrack(item, likedTracks)}
                  style={styles.listRow}
                >
                  <Image
                    source={{ uri: item.thumbnail }}
                    style={styles.listThumb}
                  />
                  <View style={styles.listMeta}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.listArtist} numberOfLines={1}>
                      {item.artist}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => toggleLike(item)}
                    style={styles.rowBtn}
                  >
                    <Heart size={18} color="#F5C451" fill="#F5C451" />
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}

              {recentTracks.length > 0 && (
                <>
                  <Text style={[styles.sectionHeading, { marginTop: 22 }]}>
                    Recently Played
                  </Text>
                  {recentTracks.slice(0, 10).map((item) => (
                    <TouchableOpacity
                      key={`rec-${item.videoId}`}
                      onPress={() => playTrack(item)}
                      style={styles.listRow}
                    >
                      <Image
                        source={{ uri: item.thumbnail }}
                        style={styles.listThumb}
                      />
                      <View style={styles.listMeta}>
                        <Text style={styles.listTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                        <Text style={styles.listArtist} numberOfLines={1}>
                          {item.artist}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        )}

        {/* PLAYLIST DETAIL TAB */}
        {navTab === "playlist" && activePlaylist && (
          <ScrollView
            style={styles.screen}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: 16, paddingBottom: 160 }}
          >
            <View style={styles.libHeader}>
              <TouchableOpacity onPress={() => setNavTab("library")}>
                <Text style={{ color: "#F5C451", fontWeight: "700" }}>
                  Back to Library
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  persistPlaylists(
                    playlists.filter((p) => p.id !== activePlaylist.id)
                  );
                  setNavTab("library");
                }}
              >
                <Trash2 size={18} color="#B3B3B3" />
              </TouchableOpacity>
            </View>
            <Text style={[styles.greeting, { marginBottom: 12 }]}>
              {activePlaylist.name}
            </Text>
            {activePlaylist.tracks.length > 0 && (
              <TouchableOpacity
                onPress={() =>
                  playTrack(activePlaylist.tracks[0], activePlaylist.tracks)
                }
                style={styles.playAllBtn}
              >
                <Text style={styles.playAllText}>Play All</Text>
              </TouchableOpacity>
            )}
            {activePlaylist.tracks.map((item) => (
              <TouchableOpacity
                key={item.videoId}
                onPress={() => playTrack(item, activePlaylist.tracks)}
                style={styles.listRow}
              >
                <Image
                  source={{ uri: item.thumbnail }}
                  style={styles.listThumb}
                />
                <View style={styles.listMeta}>
                  <Text style={styles.listTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.listArtist} numberOfLines={1}>
                    {item.artist}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() =>
                    persistPlaylists(
                      playlists.map((p) =>
                        p.id === activePlaylist.id
                          ? {
                              ...p,
                              tracks: p.tracks.filter(
                                (t) => t.videoId !== item.videoId
                              ),
                            }
                          : p
                      )
                    )
                  }
                >
                  <X size={18} color="#B3B3B3" />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Add to Playlist Modal */}
        <Modal
          visible={Boolean(pickerTrack)}
          transparent
          animationType="fade"
          onRequestClose={() => setPickerTrack(null)}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={styles.modalOverlay}
          >
            <View style={styles.pickerBox}>
              <View style={styles.libHeader}>
                <Text style={styles.sectionHeading}>Add to Playlist</Text>
                <TouchableOpacity onPress={() => setPickerTrack(null)}>
                  <X size={20} color="#B3B3B3" />
                </TouchableOpacity>
              </View>
              {playlists.map((pl) => (
                <TouchableOpacity
                  key={pl.id}
                  onPress={() =>
                    pickerTrack && handleAddTrackToPlaylist(pl.id, pickerTrack)
                  }
                  style={styles.pickerRow}
                >
                  <Text style={styles.listTitle}>{pl.name}</Text>
                  <Text style={styles.listArtist}>{pl.tracks.length}</Text>
                </TouchableOpacity>
              ))}
              <View style={styles.newPlRow}>
                <TextInput
                  value={newPlaylistName}
                  onChangeText={setNewPlaylistName}
                  placeholder="New playlist name..."
                  placeholderTextColor="#888"
                  style={styles.newPlInput}
                />
                <TouchableOpacity
                  onPress={handleCreatePlaylist}
                  style={styles.newPlSave}
                >
                  <Text style={styles.newPlSaveText}>Create</Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* FLOATING SPOTIFY MINI PLAYER */}
        {currentTrack && (
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={() => setNowPlayingOpen(true)}
            style={styles.miniPlayer}
          >
            <View style={styles.miniRow}>
              <Image
                source={{ uri: currentTrack.thumbnail }}
                style={styles.miniThumb}
              />
              <View style={styles.miniMeta}>
                <Text style={styles.miniTitle} numberOfLines={1}>
                  {currentTrack.title}
                </Text>
                <Text style={styles.miniArtist} numberOfLines={1}>
                  {currentTrack.artist}
                </Text>
              </View>
              {(sleepEndOfTrack ||
                (sleepSecondsLeft !== null && sleepSecondsLeft > 0)) && (
                <Moon size={15} color="#F5C451" style={{ marginRight: 4 }} />
              )}
              <TouchableOpacity
                onPress={() => toggleLike(currentTrack)}
                style={styles.miniBtn}
              >
                <Heart
                  size={18}
                  color={isCurrentLiked ? "#F5C451" : "#B3B3B3"}
                  fill={isCurrentLiked ? "#F5C451" : "transparent"}
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={togglePlay} style={styles.miniBtn}>
                {isBuffering ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : isPlaying ? (
                  <Pause size={20} color="#FFFFFF" fill="#FFFFFF" />
                ) : (
                  <Play size={20} color="#FFFFFF" fill="#FFFFFF" />
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={handleNext} style={styles.miniBtn}>
                <SkipForward size={20} color="#FFFFFF" fill="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Bottom progress hairline */}
            <View style={styles.miniProgressTrack}>
              <View
                style={[
                  styles.miniProgressFill,
                  { width: `${progressPct}%` },
                ]}
              />
            </View>
          </TouchableOpacity>
        )}

        {/* BOTTOM TAB BAR */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            onPress={() => setNavTab("home")}
            style={styles.tabBarItem}
          >
            <Home
              size={22}
              color={navTab === "home" ? "#F5C451" : "#8E8E93"}
            />
            <Text
              style={[
                styles.tabBarLabel,
                navTab === "home" && { color: "#F5C451" },
              ]}
            >
              Home
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setNavTab("search")}
            style={styles.tabBarItem}
          >
            <Search
              size={22}
              color={navTab === "search" ? "#F5C451" : "#8E8E93"}
            />
            <Text
              style={[
                styles.tabBarLabel,
                navTab === "search" && { color: "#F5C451" },
              ]}
            >
              Search
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setNavTab("library")}
            style={styles.tabBarItem}
          >
            <Library
              size={22}
              color={
                navTab === "library" || navTab === "playlist"
                  ? "#F5C451"
                  : "#8E8E93"
              }
            />
            <Text
              style={[
                styles.tabBarLabel,
                (navTab === "library" || navTab === "playlist") && {
                  color: "#F5C451",
                },
              ]}
            >
              Library
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* IN-APP VIDEO PLAYER MODAL */}
      <Modal
        visible={Boolean(activeVideo)}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setActiveVideo(null)}
      >
        <SafeAreaProvider>
          <SafeAreaView style={styles.videoModalWrap} edges={["top", "bottom"]}>
            {activeVideo && (
              <View style={styles.videoModalShell}>
                <View style={styles.videoHeader}>
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.videoTitle} numberOfLines={1}>
                      {activeVideo.title}
                    </Text>
                    <Text style={styles.videoArtist} numberOfLines={1}>
                      {activeVideo.artist}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => {
                      const t = activeVideo;
                      setActiveVideo(null);
                      playTrack(t);
                    }}
                    style={styles.videoAudioBtn}
                  >
                    <Text style={styles.videoAudioBtnText}>Audio Mode</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setActiveVideo(null)}
                    style={styles.iconCircle}
                  >
                    <X size={20} color="#FFFFFF" />
                  </TouchableOpacity>
                </View>

                <View style={styles.videoPlayerBox}>
                  {Platform.OS === "web" ? (
                    <iframe
                      src={`https://www.youtube.com/embed/${encodeURIComponent(
                        activeVideo.videoId
                      )}?autoplay=1&rel=0`}
                      title={activeVideo.title}
                      style={{ width: "100%", height: "100%", border: 0 }}
                      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                      allowFullScreen
                    />
                  ) : loadingVideoUrl ? (
                    <View style={styles.centerLoader}>
                      <ActivityIndicator size="large" color="#E8B95A" />
                    </View>
                  ) : activeVideoUrl ? (
                    <WebView
                      source={{
                        html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0"><style>html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden}video{width:100%;height:100%;object-fit:contain;background:#000}</style><script src="https://cdn.jsdelivr.net/npm/hls.js@1"></script></head><body><video id="v" controls autoplay playsinline></video><script>var v=document.getElementById("v");var u=${JSON.stringify(
                          activeVideoUrl
                        )};if(u.indexOf(".m3u8")!==-1&&window.Hls&&Hls.isSupported()){var h=new Hls();h.loadSource(u);h.attachMedia(v);h.on(Hls.Events.MANIFEST_PARSED,function(){v.play().catch(function(){});});}else{v.src=u;v.play().catch(function(){});}</script></body></html>`,
                      }}
                      originWhitelist={["*"]}
                      style={{ flex: 1, backgroundColor: "#000000" }}
                      allowsFullscreenVideo
                      allowsInlineMediaPlayback
                      mediaPlaybackRequiresUserAction={false}
                      javaScriptEnabled
                      domStorageEnabled
                      mixedContentMode="always"
                    />
                  ) : (
                    <WebView
                      source={{
                        baseUrl: "https://www.youtube.com",
                        html: `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1.0,maximum-scale=1.0"><style>html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden}iframe{width:100%;height:100%;border:0}</style></head><body><iframe src="https://www.youtube.com/embed/${encodeURIComponent(
                          activeVideo.videoId
                        )}?autoplay=1&playsinline=1&rel=0&origin=https://www.youtube.com" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></body></html>`,
                      }}
                      originWhitelist={["*"]}
                      style={{ flex: 1, backgroundColor: "#000000" }}
                      allowsFullscreenVideo
                      allowsInlineMediaPlayback
                      mediaPlaybackRequiresUserAction={false}
                      javaScriptEnabled
                      domStorageEnabled
                      mixedContentMode="always"
                    />
                  )}
                </View>

                <View style={styles.videoFooterRow}>
                  <TouchableOpacity
                    onPress={() => handleDownloadTrack(activeVideo, true)}
                    disabled={Boolean(downloadingIds[activeVideo.videoId])}
                    style={styles.videoFallbackBtn}
                  >
                    <Text style={styles.videoFallbackText}>
                      {downloadingIds[activeVideo.videoId]
                        ? "Downloading..."
                        : downloadedTracks.some(
                              (t) => t.videoId === activeVideo.videoId
                            )
                          ? "Saved Offline"
                          : "Download Video"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() =>
                      Linking.openURL(
                        `https://www.youtube.com/watch?v=${encodeURIComponent(
                          activeVideo.videoId
                        )}`
                      ).catch(() => {})
                    }
                    style={styles.videoFallbackBtn}
                  >
                    <Text style={styles.videoFallbackText}>
                      Open in YouTube App
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.upNextVideoBox}>
                  <Text style={styles.upNextVideoHeading}>Up Next Videos</Text>
                  <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 32 }}
                  >
                    {(selectedMood === "videos"
                      ? homeTracks
                      : categoryShelves.videos || []
                    )
                      .filter((v) => v.videoId !== activeVideo.videoId)
                      .slice(0, 20)
                      .map((v) => (
                        <TouchableOpacity
                          key={v.videoId}
                          onPress={() => openVideo(v)}
                          style={styles.upNextVideoRow}
                        >
                          <Image
                            source={{ uri: v.thumbnail }}
                            style={styles.upNextVideoThumb}
                          />
                          <View style={{ flex: 1 }}>
                            <Text
                              style={styles.upNextVideoTitle}
                              numberOfLines={2}
                            >
                              {v.title}
                            </Text>
                            <Text
                              style={styles.upNextVideoArtist}
                              numberOfLines={1}
                            >
                              {v.artist}
                              {v.durationText ? ` · ${v.durationText}` : ""}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      ))}
                  </ScrollView>
                </View>
              </View>
            )}
          </SafeAreaView>
        </SafeAreaProvider>
      </Modal>

      {/* FULLSCREEN NOW PLAYING SHEET */}
      {currentTrack && (
        <NowPlayingSheet
          visible={nowPlayingOpen}
          onClose={() => setNowPlayingOpen(false)}
          track={currentTrack}
          isPlaying={isPlaying}
          positionSec={positionSec}
          durationSec={durationSec}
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
          onDownloadTrack={(t) => handleDownloadTrack(t, false)}
          isDownloaded={downloadedTracks.some(
            (t) => t.videoId === currentTrack.videoId
          )}
          isDownloading={Boolean(downloadingIds[currentTrack.videoId])}
          sleepSecondsLeft={sleepSecondsLeft}
          sleepEndOfTrack={sleepEndOfTrack}
          onSetSleepTimer={handleSetSleepTimer}
          lyricsSynced={lyricsSynced}
          lyricsPlain={lyricsPlain}
          lyricsLoading={lyricsLoading}
          lyricsInstrumental={lyricsInstrumental}
          queue={queue}
          onSelectQueueTrack={(t) => playTrack(t, queue)}
          onMoveQueueItem={(from, to) =>
            setQueue((prev) => {
              if (from < 0 || to < 0 || from >= prev.length || to >= prev.length)
                return prev;
              const next = [...prev];
              const [m] = next.splice(from, 1);
              next.splice(to, 0, m);
              return next;
            })
          }
          onRemoveQueueItem={(idx) =>
            setQueue((prev) => prev.filter((_, i) => i !== idx))
          }
        />
      )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerWrapper: {
    flex: 1,
    backgroundColor: "#000000",
    alignItems: "center",
  },
  mobileShell: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 460 : undefined,
    backgroundColor: "#0B0E14",
    borderLeftWidth: Platform.OS === "web" ? 1 : 0,
    borderRightWidth: Platform.OS === "web" ? 1 : 0,
    borderColor: "rgba(255,255,255,0.08)",
  },
  screen: { flex: 1, backgroundColor: "#0B0E14", overflow: "hidden" },
  ambientGlowGreen: {
    position: "absolute",
    top: -60,
    left: -40,
    right: -40,
    height: 220,
    backgroundColor: "rgba(99,102,241,0.12)",
    borderRadius: 160,
  },
  ambientGlowPurple: {
    position: "absolute",
    top: -60,
    left: -40,
    right: -40,
    height: 220,
    backgroundColor: "rgba(232,185,90,0.1)",
    borderRadius: 160,
  },
  topHeader: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    backgroundColor: "#0F141E",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  brandDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#E8B95A",
    alignItems: "center",
    justifyContent: "center",
  },
  greeting: { color: "#F8FAFC", fontSize: 21, fontWeight: "800", letterSpacing: -0.4 },
  subGreeting: { color: "#8B95A7", fontSize: 11, fontWeight: "600", marginTop: 1 },
  badgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(232,185,90,0.12)",
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.28)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E8B95A",
  },
  badgePillText: {
    color: "#E8B95A",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  chipsRow: { gap: 8, paddingVertical: 2 },
  chip: {
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  chipActive: { backgroundColor: "#E8B95A", borderColor: "#E8B95A" },
  chipText: { color: "#CBD5E1", fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: "#0B0E14" },
  heroCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    backgroundColor: "#141A26",
    borderRadius: 18,
    padding: 14,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.24)",
  },
  heroArt: {
    width: 98,
    height: 98,
    borderRadius: 12,
    backgroundColor: "#1E2636",
  },
  heroMeta: { flex: 1, gap: 4 },
  heroEyebrow: {
    color: "#E8B95A",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  heroTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 20,
  },
  heroArtist: {
    color: "#94A3B8",
    fontSize: 12,
    fontWeight: "500",
  },
  heroActions: { flexDirection: "row", marginTop: 6 },
  heroPlayPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#E8B95A",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 10,
  },
  heroPlayText: {
    color: "#0B0E14",
    fontSize: 12,
    fontWeight: "800",
  },
  errorBanner: {
    color: "#FCA5A5",
    backgroundColor: "rgba(239,68,68,0.15)",
    padding: 10,
    marginHorizontal: 16,
    borderRadius: 8,
    fontSize: 12,
  },
  globalErrorBanner: {
    backgroundColor: "rgba(220,38,38,0.92)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 10,
  },
  globalErrorText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
    textAlign: "center",
  },
  centerLoader: { flex: 1, alignItems: "center", justifyContent: "center" },
  feedContent: { padding: 16, paddingBottom: 150 },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 22,
  },
  quickCard: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141C18",
    borderRadius: 12,
    overflow: "hidden",
    gap: 8,
    paddingRight: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  quickCardActive: {
    borderColor: "rgba(245,196,81,0.5)",
    backgroundColor: "#1A2820",
  },
  quickThumb: { width: 52, height: 52, backgroundColor: "#1E2D25" },
  quickTitle: { flex: 1, color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#F5C451",
  },
  sectionHeading: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
    marginBottom: 12,
  },
  bibleHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  seeAllText: {
    color: "#F5C451",
    fontSize: 12,
    fontWeight: "700",
  },
  bibleCard: {
    width: 146,
    backgroundColor: "transparent",
    padding: 0,
  },
  bibleBrowserBox: {
    backgroundColor: "#131823",
    borderRadius: 16,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.22)",
  },
  bibleBrowserTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "800",
  },
  bibleBrowserSub: {
    color: "#8B95A7",
    fontSize: 11,
    marginTop: 2,
    marginBottom: 10,
  },
  testamentRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 4,
  },
  testamentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  testamentBtnActive: {
    backgroundColor: "#E8B95A",
  },
  testamentText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
  },
  testamentTextActive: {
    color: "#0B0E14",
  },
  bookChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  bookChipActive: {
    backgroundColor: "#F8FAFC",
  },
  bookChipText: {
    color: "#CBD5E1",
    fontSize: 11,
    fontWeight: "700",
  },
  bookChipTextActive: {
    color: "#0B0E14",
  },
  chapterHeading: {
    color: "#E8B95A",
    fontSize: 12,
    fontWeight: "800",
    marginTop: 6,
    marginBottom: 4,
  },
  chapterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#1E2636",
  },
  chapterPillActive: {
    backgroundColor: "#E8B95A",
  },
  chapterPillText: {
    color: "#F8FAFC",
    fontSize: 12,
    fontWeight: "700",
  },
  chapterPillTextActive: {
    color: "#0B0E14",
  },
  bibleArt: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: "#1E2636",
    marginBottom: 8,
  },
  chartRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 9,
    paddingHorizontal: 6,
    borderRadius: 10,
    marginBottom: 2,
    backgroundColor: "transparent",
  },
  chartRowActive: {
    backgroundColor: "rgba(232,185,90,0.1)",
  },
  chartRank: {
    width: 24,
    color: "#64748B",
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
    fontVariant: ["tabular-nums"],
  },
  chartThumb: {
    width: 46,
    height: 46,
    borderRadius: 8,
    backgroundColor: "#1E2636",
  },
  chartMeta: { flex: 1 },
  gridRow: { justifyContent: "space-between", marginBottom: 12 },
  albumCard: {
    width: "48.5%",
    backgroundColor: "#121A16",
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  albumArt: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: "#1E2D25",
    marginBottom: 8,
  },
  playingBadge: {
    position: "absolute",
    bottom: 14,
    right: 6,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "700", lineHeight: 17 },
  cardMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    marginTop: 4,
  },
  cardArtist: { flex: 1, color: "#A1A1AA", fontSize: 11 },
  cardIcons: { flexDirection: "row", alignItems: "center", gap: 8 },
  searchHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  gospelPill: {
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  gospelPillText: { color: "#B3B3B3", fontSize: 12, fontWeight: "700" },
  searchInputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#141A26",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.22)",
  },
  searchInput: {
    flex: 1,
    color: "#FFFFFF",
    fontSize: 14,
    ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}),
  },
  browseWrap: { paddingBottom: 24 },
  emptyBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    gap: 8,
  },
  emptyTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "800", marginTop: 4 },
  emptySub: { color: "#8BA396", fontSize: 12, textAlign: "center" },
  browseHeading: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 12,
  },
  browseGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  browseCard: {
    width: "48.2%",
    backgroundColor: "#131823",
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.18)",
    gap: 4,
  },
  browseCardTitle: {
    color: "#F5C451",
    fontSize: 13,
    fontWeight: "800",
  },
  browseCardSub: {
    color: "#9AA8A0",
    fontSize: 11,
    lineHeight: 15,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  listRowActive: { backgroundColor: "rgba(255,255,255,0.08)" },
  listThumb: { width: 48, height: 48, borderRadius: 6, backgroundColor: "#282828" },
  plFallback: { alignItems: "center", justifyContent: "center" },
  listMeta: { flex: 1 },
  listTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  listArtist: { color: "#A1A1AA", fontSize: 12, marginTop: 2 },
  rowBtn: { padding: 6 },
  libHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  likedBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#141A26",
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.28)",
  },
  likedIconBox: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: "#1E2636",
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  likedBannerTitle: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  likedBannerSub: { color: "#A1A1AA", fontSize: 12, marginTop: 2 },
  likedPlayBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  localImportBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#141A26",
    borderWidth: 1,
    borderColor: "rgba(232,185,90,0.3)",
    borderRadius: 12,
    paddingVertical: 12,
    marginBottom: 16,
  },
  localImportText: {
    color: "#E8B95A",
    fontSize: 13,
    fontWeight: "800",
  },
  newPlRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  newPlInput: {
    flex: 1,
    backgroundColor: "#242424",
    color: "#FFFFFF",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  newPlSave: {
    backgroundColor: "#F5C451",
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  newPlSaveText: { color: "#000000", fontWeight: "700", fontSize: 13 },
  playAllBtn: {
    backgroundColor: "#F5C451",
    alignSelf: "flex-start",
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 999,
    marginBottom: 16,
  },
  playAllText: { color: "#000000", fontWeight: "800", fontSize: 13 },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  pickerBox: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#18181B",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  pickerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: "#242428",
    borderRadius: 8,
    marginBottom: 6,
  },
  miniPlayer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 58,
    backgroundColor: "#151B28",
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    overflow: "hidden",
    borderTopWidth: 1,
    borderColor: "rgba(232,185,90,0.28)",
  },
  miniRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    gap: 10,
  },
  miniThumb: { width: 44, height: 44, borderRadius: 10, backgroundColor: "#1E2636" },
  miniMeta: { flex: 1 },
  miniTitle: { color: "#F8FAFC", fontSize: 13, fontWeight: "700" },
  miniArtist: { color: "#94A3B8", fontSize: 11 },
  miniBtn: { padding: 6 },
  miniProgressTrack: {
    height: 2.5,
    width: "100%",
    backgroundColor: "rgba(255,255,255,0.1)",
  },
  miniProgressFill: {
    height: "100%",
    backgroundColor: "#E8B95A",
  },
  tabBar: {
    height: 58,
    backgroundColor: "#080A0F",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.07)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tabBarItem: { alignItems: "center", gap: 3 },
  tabBarLabel: { color: "#8E8E93", fontSize: 10, fontWeight: "600" },
  videoModalWrap: {
    flex: 1,
    backgroundColor: "#0B0E14",
    alignItems: "center",
  },
  videoModalShell: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 460 : undefined,
    backgroundColor: "#0B0E14",
  },
  videoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  videoTitle: {
    color: "#F8FAFC",
    fontSize: 15,
    fontWeight: "800",
  },
  videoArtist: {
    color: "#8B95A7",
    fontSize: 12,
    marginTop: 2,
  },
  videoAudioBtn: {
    backgroundColor: "#E8B95A",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  videoAudioBtnText: {
    color: "#0B0E14",
    fontSize: 11,
    fontWeight: "800",
  },
  videoPlayerBox: {
    width: "100%",
    aspectRatio: 16 / 9,
    backgroundColor: "#000000",
    marginTop: 8,
  },
  videoFooterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  videoFallbackBtn: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  videoFallbackText: {
    color: "#CBD5E1",
    fontSize: 12,
    fontWeight: "700",
  },
  upNextVideoBox: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  upNextVideoHeading: {
    color: "#E8B95A",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  upNextVideoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  upNextVideoThumb: {
    width: 112,
    height: 64,
    borderRadius: 8,
    backgroundColor: "#1E2636",
  },
  upNextVideoTitle: {
    color: "#F8FAFC",
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 17,
  },
  upNextVideoArtist: {
    color: "#8B95A7",
    fontSize: 11,
    marginTop: 3,
  },
});
