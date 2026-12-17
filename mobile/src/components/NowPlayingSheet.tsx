import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import Slider from "@react-native-community/slider";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Download,
  Heart,
  ListMusic,
  Mic2,
  Moon,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  X,
} from "lucide-react-native";
import type { LyricLine, SleepTimerOption, TrackItem } from "../types";

interface NowPlayingSheetProps {
  visible: boolean;
  onClose: () => void;
  track: TrackItem;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  shuffle: boolean;
  repeatMode: "off" | "all" | "one";
  isLiked: boolean;
  onTogglePlay: () => void;
  onSeek: (sec: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: () => void;
  onDownloadTrack?: (track: TrackItem) => void;
  isDownloaded?: boolean;
  isDownloading?: boolean;
  sleepSecondsLeft: number | null;
  sleepEndOfTrack: boolean;
  onSetSleepTimer: (opt: SleepTimerOption) => void;
  lyricsSynced: LyricLine[];
  lyricsPlain: string | null;
  lyricsLoading: boolean;
  lyricsInstrumental?: boolean;
  queue: TrackItem[];
  onSelectQueueTrack: (track: TrackItem) => void;
  onMoveQueueItem: (from: number, to: number) => void;
  onRemoveQueueItem: (index: number) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function NowPlayingSheet({
  visible,
  onClose,
  track,
  isPlaying,
  positionSec,
  durationSec,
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
  isDownloaded,
  isDownloading,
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
}: NowPlayingSheetProps) {
  const [tab, setTab] = useState<"player" | "lyrics" | "queue">("player");
  const [sleepMenu, setSleepMenu] = useState(false);
  const { width, height } = useWindowDimensions();

  const lyricsScrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const lineYRef = useRef<Record<number, number>>({});

  const activeLyricIdx = useMemo(() => {
    const ms = positionSec * 1000;
    let idx = -1;
    for (let i = 0; i < lyricsSynced.length; i++) {
      if (lyricsSynced[i].timeMs <= ms + 250) idx = i;
      else break;
    }
    return idx;
  }, [lyricsSynced, positionSec]);

  // Reset stored line offsets when track changes
  useEffect(() => {
    lineYRef.current = {};
  }, [track.videoId]);

  // Auto-scroll synced lyrics smoothly as the track plays
  useEffect(() => {
    if (tab !== "lyrics" || activeLyricIdx < 0) return;
    const y = lineYRef.current[activeLyricIdx];
    if (typeof y === "number") {
      lyricsScrollRef.current?.scrollTo({
        y: Math.max(0, y - height * 0.22),
        animated: true,
      });
    }
  }, [activeLyricIdx, tab, height]);

  const artSize = Math.min(width - 64, height * 0.34, 300);
  const safeDuration =
    durationSec > 0 ? durationSec : track.durationSeconds || 1;
  const sleepActive =
    sleepEndOfTrack || (sleepSecondsLeft !== null && sleepSecondsLeft > 0);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaProvider>
        <View style={styles.outerBg}>
          <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
            {/* Subtle Deep Emerald Ambient Glow */}
            <View style={styles.emeraldGlow} />

            {/* Sheet Drag Handle */}
            <View style={styles.handleRow}>
              <View style={styles.dragHandle} />
            </View>

            {/* Header */}
            <View style={styles.header}>
              <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
                <ChevronDown size={22} color="#FFFFFF" />
              </TouchableOpacity>

              <View style={styles.tabPill}>
                {(["player", "lyrics", "queue"] as const).map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setTab(t)}
                    style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
                  >
                    <Text
                      style={[
                        styles.tabBtnText,
                        tab === t && styles.tabBtnTextActive,
                      ]}
                    >
                      {t === "player"
                        ? "Player"
                        : t === "lyrics"
                          ? "Lyrics"
                          : "Queue"}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity
                onPress={() => setSleepMenu((v) => !v)}
                style={[
                  styles.iconBtn,
                  sleepActive && { backgroundColor: "rgba(245,196,81,0.18)" },
                ]}
              >
                <Moon
                  size={18}
                  color={sleepActive ? "#F5C451" : "#FFFFFF"}
                />
              </TouchableOpacity>
            </View>

            {sleepMenu && (
              <View style={styles.sleepMenu}>
                <Text style={styles.sleepTitle}>Sleep Timer</Text>
                {[
                  { label: "Off", opt: { type: "off" } as SleepTimerOption },
                  {
                    label: "15 minutes",
                    opt: { type: "minutes", minutes: 15 } as SleepTimerOption,
                  },
                  {
                    label: "30 minutes",
                    opt: { type: "minutes", minutes: 30 } as SleepTimerOption,
                  },
                  {
                    label: "60 minutes",
                    opt: { type: "minutes", minutes: 60 } as SleepTimerOption,
                  },
                  {
                    label: "End of track",
                    opt: { type: "end_of_track" } as SleepTimerOption,
                  },
                ].map((item) => (
                  <TouchableOpacity
                    key={item.label}
                    onPress={() => {
                      onSetSleepTimer(item.opt);
                      setSleepMenu(false);
                    }}
                    style={styles.sleepItem}
                  >
                    <Text style={styles.sleepItemText}>{item.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Player Tab */}
            {tab === "player" && (
              <View style={styles.playerBody}>
                <View style={styles.artWrap}>
                  <View style={styles.artShadow}>
                    {track.thumbnail ? (
                      <Image
                        source={{ uri: track.thumbnail }}
                        style={[
                          styles.artwork,
                          { width: artSize, height: artSize },
                        ]}
                      />
                    ) : (
                      <View
                        style={[
                          styles.artwork,
                          styles.artFallback,
                          { width: artSize, height: artSize },
                        ]}
                      >
                        <Music2 size={48} color="rgba(255,255,255,0.3)" />
                      </View>
                    )}
                  </View>
                </View>

                <View style={styles.metaRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title} numberOfLines={2}>
                      {track.title}
                    </Text>
                    <Text style={styles.artist} numberOfLines={1}>
                      {track.artist}
                    </Text>
                  </View>
                  {onDownloadTrack && (
                    <TouchableOpacity
                      onPress={() => onDownloadTrack(track)}
                      disabled={Boolean(isDownloading)}
                      style={styles.likePill}
                    >
                      {isDownloaded ? (
                        <Check size={21} color="#F5C451" />
                      ) : (
                        <Download
                          size={21}
                          color={isDownloading ? "#F5C451" : "#FFFFFF"}
                        />
                      )}
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={onToggleLike}
                    style={styles.likePill}
                  >
                    <Heart
                      size={22}
                      color={isLiked ? "#F5C451" : "#FFFFFF"}
                      fill={isLiked ? "#F5C451" : "transparent"}
                    />
                  </TouchableOpacity>
                </View>

                <View style={styles.sliderWrap}>
                  <Slider
                    style={styles.slider}
                    minimumValue={0}
                    maximumValue={safeDuration}
                    value={Math.min(positionSec, safeDuration)}
                    onSlidingComplete={onSeek}
                    minimumTrackTintColor="#F5C451"
                    maximumTrackTintColor="rgba(255,255,255,0.22)"
                    thumbTintColor="#FFFFFF"
                  />
                  <View style={styles.timeRow}>
                    <Text style={styles.timeText}>
                      {formatTime(positionSec)}
                    </Text>
                    <Text style={styles.timeText}>
                      {formatTime(safeDuration)}
                    </Text>
                  </View>
                </View>

                <View style={styles.controlsRow}>
                  <TouchableOpacity
                    onPress={onToggleShuffle}
                    style={styles.ctrlBtn}
                  >
                    <Shuffle
                      size={20}
                      color={shuffle ? "#F5C451" : "rgba(255,255,255,0.6)"}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={onPrev} style={styles.ctrlBtn}>
                    <SkipBack size={28} color="#FFFFFF" fill="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={onTogglePlay}
                    style={styles.playCircle}
                  >
                    {isPlaying ? (
                      <Pause size={28} color="#071A12" fill="#071A12" />
                    ) : (
                      <Play size={28} color="#071A12" fill="#071A12" />
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity onPress={onNext} style={styles.ctrlBtn}>
                    <SkipForward size={28} color="#FFFFFF" fill="#FFFFFF" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={onCycleRepeat}
                    style={styles.ctrlBtn}
                  >
                    {repeatMode === "one" ? (
                      <Repeat1 size={20} color="#F5C451" />
                    ) : (
                      <Repeat
                        size={20}
                        color={
                          repeatMode !== "off"
                            ? "#F5C451"
                            : "rgba(255,255,255,0.6)"
                        }
                      />
                    )}
                  </TouchableOpacity>
                </View>

                {/* Quick Bottom Switchers */}
                <View style={styles.bottomActions}>
                  <TouchableOpacity
                    onPress={() => setTab("lyrics")}
                    style={styles.bottomChip}
                  >
                    <Mic2 size={14} color="#F5C451" />
                    <Text style={styles.bottomChipText}>Lyrics</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setTab("queue")}
                    style={styles.bottomChip}
                  >
                    <ListMusic size={14} color="#F5C451" />
                    <Text style={styles.bottomChipText}>
                      Up Next ({queue.length})
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* Lyrics Tab (Auto-Scrolling Synced) */}
            {tab === "lyrics" && (
              <View style={styles.subTabBody}>
                <View style={styles.miniContextBar}>
                  <Image
                    source={{ uri: track.thumbnail }}
                    style={styles.miniContextThumb}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.miniContextTitle} numberOfLines={1}>
                      {track.title}
                    </Text>
                    <Text style={styles.miniContextSub} numberOfLines={1}>
                      {track.artist}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={onTogglePlay}
                    style={styles.miniContextPlay}
                  >
                    {isPlaying ? (
                      <Pause size={16} color="#071A12" fill="#071A12" />
                    ) : (
                      <Play size={16} color="#071A12" fill="#071A12" />
                    )}
                  </TouchableOpacity>
                </View>

                <ScrollView
                  ref={lyricsScrollRef}
                  style={styles.scrollBody}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.lyricsContent}
                >
                  {lyricsLoading ? (
                    <Text style={styles.mutedText}>Loading lyrics...</Text>
                  ) : lyricsInstrumental ? (
                    <Text style={styles.mutedText}>Instrumental track</Text>
                  ) : lyricsSynced.length > 0 ? (
                    lyricsSynced.map((line, i) => {
                      const active = i === activeLyricIdx;
                      const past = i < activeLyricIdx;
                      return (
                        <TouchableOpacity
                          key={`${line.timeMs}-${i}`}
                          onLayout={(e) => {
                            lineYRef.current[i] = e.nativeEvent.layout.y;
                          }}
                          onPress={() => onSeek(line.timeMs / 1000)}
                          style={styles.lyricBtn}
                        >
                          <Text
                            style={[
                              styles.lyricLine,
                              past && { color: "rgba(255,255,255,0.28)" },
                              active && styles.lyricLineActive,
                            ]}
                          >
                            {line.text}
                          </Text>
                        </TouchableOpacity>
                      );
                    })
                  ) : lyricsPlain ? (
                    <Text style={styles.plainLyrics}>{lyricsPlain}</Text>
                  ) : (
                    <Text style={styles.mutedText}>
                      No lyrics found for this track
                    </Text>
                  )}
                </ScrollView>
              </View>
            )}

            {/* Up Next Queue Tab */}
            {tab === "queue" && (
              <View style={styles.subTabBody}>
                <Text style={styles.queueSectionLabel}>
                  Up Next · {queue.length}{" "}
                  {queue.length === 1 ? "track" : "tracks"}
                </Text>
                <ScrollView
                  style={styles.scrollBody}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={{ paddingBottom: 24 }}
                >
                  {queue.length === 0 ? (
                    <Text style={styles.mutedText}>Queue is empty</Text>
                  ) : (
                    queue.map((item, idx) => {
                      const active = item.videoId === track.videoId;
                      return (
                        <View
                          key={`${item.videoId}-${idx}`}
                          style={[
                            styles.queueRow,
                            active && styles.queueRowActive,
                          ]}
                        >
                          <TouchableOpacity
                            onPress={() => onSelectQueueTrack(item)}
                            style={styles.queueTap}
                          >
                            <Image
                              source={{ uri: item.thumbnail }}
                              style={styles.queueThumb}
                            />
                            <View style={styles.queueMeta}>
                              <Text
                                style={[
                                  styles.queueTitle,
                                  active && { color: "#F5C451" },
                                ]}
                                numberOfLines={1}
                              >
                                {item.title}
                              </Text>
                              <Text
                                style={styles.queueArtist}
                                numberOfLines={1}
                              >
                                {item.artist}
                              </Text>
                            </View>
                          </TouchableOpacity>

                          {!active && (
                            <View style={styles.queueActions}>
                              <TouchableOpacity
                                onPress={() => onMoveQueueItem(idx, idx - 1)}
                                disabled={idx === 0}
                                style={styles.qIconBtn}
                              >
                                <ArrowUp
                                  size={16}
                                  color={idx === 0 ? "#444" : "#B3B3B3"}
                                />
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => onMoveQueueItem(idx, idx + 1)}
                                disabled={idx === queue.length - 1}
                                style={styles.qIconBtn}
                              >
                                <ArrowDown
                                  size={16}
                                  color={
                                    idx === queue.length - 1
                                      ? "#444"
                                      : "#B3B3B3"
                                  }
                                />
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => onRemoveQueueItem(idx)}
                                style={styles.qIconBtn}
                              >
                                <X size={16} color="#B3B3B3" />
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            )}
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  outerBg: {
    flex: 1,
    backgroundColor: "#000000",
    alignItems: "center",
  },
  container: {
    flex: 1,
    width: "100%",
    maxWidth: Platform.OS === "web" ? 460 : undefined,
    backgroundColor: "#0B0E14",
    paddingTop: 8,
    paddingHorizontal: 20,
    overflow: "hidden",
  },
  emeraldGlow: {
    position: "absolute",
    top: -80,
    left: -60,
    right: -60,
    height: 300,
    borderRadius: 200,
    backgroundColor: "rgba(232, 185, 90, 0.12)",
  },
  handleRow: {
    alignItems: "center",
    marginBottom: 10,
  },
  dragHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.28)",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  tabPill: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 999,
    padding: 3,
  },
  tabBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  tabBtnActive: { backgroundColor: "#F5C451" },
  tabBtnText: { color: "#B3B3B3", fontSize: 12, fontWeight: "700" },
  tabBtnTextActive: { color: "#071A12" },
  sleepMenu: {
    position: "absolute",
    top: 86,
    right: 20,
    zIndex: 40,
    width: 170,
    backgroundColor: "#14241D",
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(245,196,81,0.25)",
  },
  sleepTitle: {
    color: "#F5C451",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sleepItem: { paddingHorizontal: 8, paddingVertical: 8, borderRadius: 8 },
  sleepItemText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },
  playerBody: { flex: 1, justifyContent: "space-evenly", paddingBottom: 16 },
  artWrap: { alignItems: "center" },
  artShadow: {
    borderRadius: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.65,
    shadowRadius: 28,
    elevation: 16,
  },
  artwork: {
    borderRadius: 18,
    backgroundColor: "#12241C",
  },
  artFallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  likePill: { padding: 6 },
  title: { color: "#FFFFFF", fontSize: 20, fontWeight: "800", letterSpacing: -0.4 },
  artist: { color: "#A1A1AA", fontSize: 14, marginTop: 4, fontWeight: "500" },
  sliderWrap: {},
  slider: { width: "100%", height: 34 },
  timeRow: { flexDirection: "row", justifyContent: "space-between" },
  timeText: { color: "#A1A1AA", fontSize: 12, fontVariant: ["tabular-nums"] },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ctrlBtn: { padding: 10 },
  playCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomActions: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 12,
  },
  bottomChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  bottomChipText: { color: "#E4E4E7", fontSize: 12, fontWeight: "600" },
  subTabBody: { flex: 1, minHeight: 0 },
  miniContextBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 12,
    padding: 8,
    marginBottom: 12,
  },
  miniContextThumb: { width: 38, height: 38, borderRadius: 6, backgroundColor: "#182B22" },
  miniContextTitle: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  miniContextSub: { color: "#A1A1AA", fontSize: 11 },
  miniContextPlay: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#F5C451",
    alignItems: "center",
    justifyContent: "center",
  },
  scrollBody: { flex: 1 },
  lyricsContent: { paddingVertical: 24, paddingBottom: 80, gap: 14 },
  lyricBtn: { paddingVertical: 4 },
  lyricLine: { color: "rgba(255,255,255,0.5)", fontSize: 18, fontWeight: "600", lineHeight: 26 },
  lyricLineActive: { color: "#F5C451", fontSize: 22, fontWeight: "800", lineHeight: 30 },
  plainLyrics: { color: "rgba(255,255,255,0.85)", fontSize: 16, lineHeight: 26 },
  mutedText: { color: "#A1A1AA", fontSize: 14, textAlign: "center", marginTop: 40 },
  queueSectionLabel: {
    color: "#A1A1AA",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  queueRowActive: { backgroundColor: "rgba(245,196,81,0.12)" },
  queueTap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  queueThumb: { width: 46, height: 46, borderRadius: 8, backgroundColor: "#182B22" },
  queueMeta: { flex: 1 },
  queueTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  queueArtist: { color: "#A1A1AA", fontSize: 12, marginTop: 2 },
  queueActions: { flexDirection: "row", alignItems: "center", gap: 2 },
  qIconBtn: { padding: 6 },
});
