import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Audio } from "expo-av";
import {
  Disc3,
  Heart,
  Home,
  Library,
  ListMusic,
  ListPlus,
  Moon,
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
  searchMobileSongs,
} from "./src/api/innertubeMobile";
import { fetchLyrics } from "./src/api/lyricsMobile";
import NowPlayingSheet from "./src/components/NowPlayingSheet";

const LIKED_KEY = "simpmusic_mobile_liked_v1";
const RECENT_KEY = "simpmusic_mobile_recent_v1";
const PLAYLISTS_KEY = "simpmusic_mobile_playlists_v1";

const MOOD_CHIPS: { id: GospelMood; label: string }[] = [
  { id: "all", label: "All" },
  { id: "soaking", label: "Soaking & Worship" },
  { id: "praise", label: "Praise & Afro-Gospel" },
  { id: "urban", label: "Urban Gospel" },
  { id: "hymns", label: "Hymns" },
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
  const [playlists, setPlaylists] = useState<CustomPlaylist[]>([]);
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [pickerTrack, setPickerTrack] = useState<TrackItem | null>(null);

  // Audio & Player state
  const soundRef = useRef<Audio.Sound | null>(null);
  const [currentTrack, setCurrentTrack] = useState<TrackItem | null>(null);
  const [queue, setQueue] = useState<TrackItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Lyrics & Sleep Timer
  const [lyricsSynced, setLyricsSynced] = useState<LyricLine[]>([]);
  const [lyricsPlain, setLyricsPlain] = useState<string | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);
  const [lyricsInstrumental, setLyricsInstrumental] = useState(false);
  const [sleepSecondsLeft, setSleepSecondsLeft] = useState<number | null>(null);
  const [sleepEndOfTrack, setSleepEndOfTrack] = useState(false);

  // Configure background audio & load persisted library
  useEffect(() => {
    Audio.setAudioModeAsync({
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
    }).catch(() => {});

    AsyncStorage.multiGet([LIKED_KEY, RECENT_KEY, PLAYLISTS_KEY])
      .then((entries) => {
        for (const [k, v] of entries) {
          if (!v) continue;
          if (k === LIKED_KEY) setLikedTracks(JSON.parse(v));
          if (k === RECENT_KEY) setRecentTracks(JSON.parse(v));
          if (k === PLAYLISTS_KEY) setPlaylists(JSON.parse(v));
        }
      })
      .catch(() => {});

    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
    };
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
      setCurrentTrack(track);
      setIsBuffering(true);
      setPositionSec(0);
      setDurationSec(track.durationSeconds || 0);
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

      // Save recent
      setRecentTracks((prev) => {
        const next = [
          track,
          ...prev.filter((t) => t.videoId !== track.videoId),
        ].slice(0, 25);
        AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });

      // Fetch lyrics
      setLyricsLoading(true);
      setLyricsSynced([]);
      setLyricsPlain(null);
      setLyricsInstrumental(false);
      fetchLyrics(track.title, track.artist, track.durationSeconds)
        .then((res) => {
          setLyricsSynced(res.synced);
          setLyricsPlain(res.plain);
          setLyricsInstrumental(Boolean(res.instrumental));
        })
        .finally(() => setLyricsLoading(false));

      try {
        if (soundRef.current) {
          await soundRef.current.unloadAsync();
          soundRef.current = null;
        }
        const streamUrl = await resolveMobileAudioUrl(track.videoId);
        if (!streamUrl) {
          setIsBuffering(false);
          setIsPlaying(false);
          setErrorMsg("Could not resolve audio stream for this track.");
          return;
        }

        const { sound } = await Audio.Sound.createAsync(
          { uri: streamUrl },
          { shouldPlay: true },
          (status) => {
            if (!status.isLoaded) return;
            setIsPlaying(status.isPlaying);
            setIsBuffering(status.isBuffering);
            setPositionSec((status.positionMillis || 0) / 1000);
            if (status.durationMillis) {
              setDurationSec(status.durationMillis / 1000);
            }
            if (status.didJustFinish) {
              handleTrackEnded();
            }
          }
        );
        soundRef.current = sound;
      } catch {
        setIsBuffering(false);
        setIsPlaying(false);
        setErrorMsg("Playback error. Please try another track.");
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [homeTracks]
  );

  const handleNext = useCallback(() => {
    if (!currentTrack || queue.length === 0) return;
    if (repeatMode === "one") {
      soundRef.current?.setPositionAsync(0).then(() => soundRef.current?.playAsync());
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

  const handleTrackEnded = useCallback(() => {
    if (sleepEndOfTrack) {
      setSleepEndOfTrack(false);
      setIsPlaying(false);
      return;
    }
    handleNext();
  }, [sleepEndOfTrack, handleNext]);

  const handlePrev = useCallback(() => {
    if (positionSec > 3) {
      soundRef.current?.setPositionAsync(0);
      return;
    }
    if (!currentTrack || queue.length === 0) return;
    const idx = queue.findIndex((t) => t.videoId === currentTrack.videoId);
    if (idx > 0) playTrack(queue[idx - 1], queue);
  }, [positionSec, currentTrack, queue, playTrack]);

  const togglePlay = useCallback(async () => {
    if (!soundRef.current) return;
    if (isPlaying) {
      await soundRef.current.pauseAsync();
    } else {
      await soundRef.current.playAsync();
    }
  }, [isPlaying]);

  const handleSeek = useCallback(async (sec: number) => {
    if (!soundRef.current) return;
    await soundRef.current.setPositionAsync(Math.max(0, sec) * 1000);
    setPositionSec(sec);
  }, []);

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
      soundRef.current?.pauseAsync().catch(() => {});
      setIsPlaying(false);
      setSleepSecondsLeft(null);
      return;
    }
    const t = setTimeout(() => {
      setSleepSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(t);
  }, [sleepSecondsLeft]);

  const activePlaylist =
    navTab === "playlist"
      ? playlists.find((p) => p.id === activePlaylistId) || null
      : null;

  const isCurrentLiked = currentTrack
    ? likedTracks.some((t) => t.videoId === currentTrack.videoId)
    : false;

  const quickPicks = homeTracks.slice(0, 6);
  const shelfTracks = homeTracks.slice(6);

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* HOME TAB */}
      {navTab === "home" && (
        <View style={styles.screen}>
          <View style={styles.topHeader}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot}>
                <Disc3 size={16} color="#000000" />
              </View>
              <Text style={styles.greeting}>{getGreeting()}</Text>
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
              <ActivityIndicator size="large" color="#1DB954" />
            </View>
          ) : (
            <FlatList
              data={shelfTracks}
              numColumns={2}
              keyExtractor={(item) => item.videoId}
              columnWrapperStyle={styles.gridRow}
              contentContainerStyle={styles.feedContent}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.4}
              ListHeaderComponent={
                <View>
                  <View style={styles.quickGrid}>
                    {quickPicks.map((t) => {
                      const active = currentTrack?.videoId === t.videoId;
                      return (
                        <TouchableOpacity
                          key={t.videoId}
                          onPress={() => playTrack(t)}
                          style={styles.quickCard}
                        >
                          <Image
                            source={{ uri: t.thumbnail }}
                            style={styles.quickThumb}
                          />
                          <Text
                            style={[
                              styles.quickTitle,
                              active && { color: "#1DB954" },
                            ]}
                            numberOfLines={2}
                          >
                            {t.title}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <Text style={styles.sectionHeading}>Gospel & Worship</Text>
                </View>
              }
              renderItem={({ item }) => {
                const active = currentTrack?.videoId === item.videoId;
                const liked = likedTracks.some(
                  (t) => t.videoId === item.videoId
                );
                return (
                  <TouchableOpacity
                    onPress={() => playTrack(item)}
                    style={styles.albumCard}
                  >
                    <View>
                      <Image
                        source={{ uri: item.thumbnail }}
                        style={styles.albumArt}
                      />
                      <TouchableOpacity
                        onPress={() => setPickerTrack(item)}
                        style={styles.cardPlusBtn}
                      >
                        <ListPlus size={15} color="#FFFFFF" />
                      </TouchableOpacity>
                    </View>
                    <View style={styles.cardFooter}>
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[
                            styles.cardTitle,
                            active && { color: "#1DB954" },
                          ]}
                          numberOfLines={2}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.cardArtist} numberOfLines={1}>
                          {item.artist}
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => toggleLike(item)}>
                        <Heart
                          size={16}
                          color={liked ? "#1DB954" : "#B3B3B3"}
                          fill={liked ? "#1DB954" : "transparent"}
                        />
                      </TouchableOpacity>
                    </View>
                  </TouchableOpacity>
                );
              }}
              ListFooterComponent={
                loadingMore ? (
                  <ActivityIndicator
                    style={{ marginVertical: 20 }}
                    color="#1DB954"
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
                  gospelOnly && { backgroundColor: "#1DB954" },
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
              <ActivityIndicator size="large" color="#1DB954" />
            </View>
          ) : (
            <FlatList
              data={searchTracks}
              keyExtractor={(item) => item.videoId}
              contentContainerStyle={{ padding: 16, paddingBottom: 150 }}
              renderItem={({ item }) => {
                const active = currentTrack?.videoId === item.videoId;
                const liked = likedTracks.some(
                  (t) => t.videoId === item.videoId
                );
                return (
                  <TouchableOpacity
                    onPress={() => playTrack(item)}
                    style={styles.listRow}
                  >
                    <Image
                      source={{ uri: item.thumbnail }}
                      style={styles.listThumb}
                    />
                    <View style={styles.listMeta}>
                      <Text
                        style={[
                          styles.listTitle,
                          active && { color: "#1DB954" },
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
                        color={liked ? "#1DB954" : "#B3B3B3"}
                        fill={liked ? "#1DB954" : "transparent"}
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
        <ScrollView
          style={styles.screen}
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

          {/* Liked Songs */}
          <Text style={[styles.sectionHeading, { marginTop: 18 }]}>
            Liked Songs ({likedTracks.length})
          </Text>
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
                <Heart size={18} color="#1DB954" fill="#1DB954" />
              </TouchableOpacity>
            </TouchableOpacity>
          ))}

          {recentTracks.length > 0 && (
            <>
              <Text style={[styles.sectionHeading, { marginTop: 18 }]}>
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
      )}

      {/* PLAYLIST DETAIL TAB */}
      {navTab === "playlist" && activePlaylist && (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={{ padding: 16, paddingBottom: 160 }}
        >
          <View style={styles.libHeader}>
            <TouchableOpacity onPress={() => setNavTab("library")}>
              <Text style={{ color: "#1DB954", fontWeight: "700" }}>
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
      <Modal visible={Boolean(pickerTrack)} transparent animationType="fade">
        <View style={styles.modalOverlay}>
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
        </View>
      </Modal>

      {/* FLOATING SPOTIFY MINI PLAYER */}
      {currentTrack && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setNowPlayingOpen(true)}
          style={styles.miniPlayer}
        >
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
            <Moon size={15} color="#1DB954" style={{ marginRight: 6 }} />
          )}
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
        </TouchableOpacity>
      )}

      {/* BOTTOM TAB BAR */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          onPress={() => setNavTab("home")}
          style={styles.tabBarItem}
        >
          <Home size={22} color={navTab === "home" ? "#FFFFFF" : "#B3B3B3"} />
          <Text
            style={[
              styles.tabBarLabel,
              navTab === "home" && { color: "#FFFFFF" },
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
            color={navTab === "search" ? "#FFFFFF" : "#B3B3B3"}
          />
          <Text
            style={[
              styles.tabBarLabel,
              navTab === "search" && { color: "#FFFFFF" },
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
                ? "#FFFFFF"
                : "#B3B3B3"
            }
          />
          <Text
            style={[
              styles.tabBarLabel,
              (navTab === "library" || navTab === "playlist") && {
                color: "#FFFFFF",
              },
            ]}
          >
            Library
          </Text>
        </TouchableOpacity>
      </View>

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
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000000" },
  screen: { flex: 1, backgroundColor: "#121212" },
  topHeader: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  brandDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#1DB954",
    alignItems: "center",
    justifyContent: "center",
  },
  greeting: { color: "#FFFFFF", fontSize: 22, fontWeight: "800" },
  chipsRow: { gap: 8, paddingVertical: 4 },
  chip: {
    backgroundColor: "rgba(255,255,255,0.1)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
  },
  chipActive: { backgroundColor: "#FFFFFF" },
  chipText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  chipTextActive: { color: "#000000" },
  errorBanner: {
    color: "#FCA5A5",
    backgroundColor: "rgba(239,68,68,0.15)",
    padding: 10,
    marginHorizontal: 16,
    borderRadius: 8,
    fontSize: 12,
  },
  centerLoader: { flex: 1, alignItems: "center", justifyContent: "center" },
  feedContent: { padding: 16, paddingBottom: 150 },
  quickGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 20,
  },
  quickCard: {
    width: "48.5%",
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 6,
    overflow: "hidden",
    gap: 8,
    paddingRight: 8,
  },
  quickThumb: { width: 52, height: 52, backgroundColor: "#282828" },
  quickTitle: { flex: 1, color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  sectionHeading: { color: "#FFFFFF", fontSize: 18, fontWeight: "800", marginBottom: 12 },
  gridRow: { justifyContent: "space-between", marginBottom: 12 },
  albumCard: {
    width: "48.5%",
    backgroundColor: "#181818",
    borderRadius: 8,
    padding: 10,
  },
  albumArt: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 6,
    backgroundColor: "#282828",
    marginBottom: 8,
  },
  cardPlusBtn: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardFooter: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  cardTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  cardArtist: { color: "#B3B3B3", fontSize: 11, marginTop: 2 },
  searchHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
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
    backgroundColor: "#242424",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: { flex: 1, color: "#FFFFFF", fontSize: 14 },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  listThumb: { width: 48, height: 48, borderRadius: 6, backgroundColor: "#282828" },
  plFallback: { alignItems: "center", justifyContent: "center" },
  listMeta: { flex: 1 },
  listTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  listArtist: { color: "#B3B3B3", fontSize: 12, marginTop: 2 },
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
    backgroundColor: "#1DB954",
    borderRadius: 8,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  newPlSaveText: { color: "#000000", fontWeight: "700", fontSize: 13 },
  playAllBtn: {
    backgroundColor: "#1DB954",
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
    padding: 20,
  },
  pickerBox: {
    backgroundColor: "#181818",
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
    backgroundColor: "#242424",
    borderRadius: 8,
    marginBottom: 6,
  },
  miniPlayer: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 62,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#202026",
    borderRadius: 10,
    padding: 8,
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  miniThumb: { width: 42, height: 42, borderRadius: 6, backgroundColor: "#282828" },
  miniMeta: { flex: 1 },
  miniTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  miniArtist: { color: "#B3B3B3", fontSize: 11 },
  miniBtn: { padding: 6 },
  tabBar: {
    height: 56,
    backgroundColor: "#000000",
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
  },
  tabBarItem: { alignItems: "center", gap: 3 },
  tabBarLabel: { color: "#B3B3B3", fontSize: 10, fontWeight: "600" },
});
