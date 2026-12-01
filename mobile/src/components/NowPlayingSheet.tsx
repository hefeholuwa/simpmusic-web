import React, { useMemo, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Slider from "@react-native-community/slider";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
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

  const activeLyricIdx = useMemo(() => {
    const ms = positionSec * 1000;
    let idx = -1;
    for (let i = 0; i < lyricsSynced.length; i++) {
      if (lyricsSynced[i].timeMs <= ms + 250) idx = i;
      else break;
    }
    return idx;
  }, [lyricsSynced, positionSec]);

  const safeDuration = durationSec > 0 ? durationSec : track.durationSeconds || 1;
  const sleepActive =
    sleepEndOfTrack || (sleepSecondsLeft !== null && sleepSecondsLeft > 0);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen">
      <View style={styles.outerBg}>
        <View style={styles.container}>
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
                    {t === "player" ? "Player" : t === "lyrics" ? "Lyrics" : "Queue"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              onPress={() => setSleepMenu((v) => !v)}
              style={[
                styles.iconBtn,
                sleepActive && { backgroundColor: "rgba(29,185,84,0.22)" },
              ]}
            >
              <Moon size={18} color={sleepActive ? "#1DB954" : "#FFFFFF"} />
            </TouchableOpacity>
          </View>

          {sleepMenu && (
            <View style={styles.sleepMenu}>
              <Text style={styles.sleepTitle}>Sleep Timer</Text>
              {[
                { label: "Off", opt: { type: "off" } as SleepTimerOption },
                { label: "15 minutes", opt: { type: "minutes", minutes: 15 } as SleepTimerOption },
                { label: "30 minutes", opt: { type: "minutes", minutes: 30 } as SleepTimerOption },
                { label: "60 minutes", opt: { type: "minutes", minutes: 60 } as SleepTimerOption },
                { label: "End of track", opt: { type: "end_of_track" } as SleepTimerOption },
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
                      style={styles.artwork}
                    />
                  ) : (
                    <View style={[styles.artwork, styles.artFallback]}>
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
                <TouchableOpacity onPress={onToggleLike} style={styles.likePill}>
                  <Heart
                    size={22}
                    color={isLiked ? "#1DB954" : "#FFFFFF"}
                    fill={isLiked ? "#1DB954" : "transparent"}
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
                  minimumTrackTintColor="#1DB954"
                  maximumTrackTintColor="rgba(255,255,255,0.22)"
                  thumbTintColor="#FFFFFF"
                />
                <View style={styles.timeRow}>
                  <Text style={styles.timeText}>{formatTime(positionSec)}</Text>
                  <Text style={styles.timeText}>{formatTime(safeDuration)}</Text>
                </View>
              </View>

              <View style={styles.controlsRow}>
                <TouchableOpacity onPress={onToggleShuffle} style={styles.ctrlBtn}>
                  <Shuffle
                    size={20}
                    color={shuffle ? "#1DB954" : "rgba(255,255,255,0.6)"}
                  />
                </TouchableOpacity>
                <TouchableOpacity onPress={onPrev} style={styles.ctrlBtn}>
                  <SkipBack size={28} color="#FFFFFF" fill="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity onPress={onTogglePlay} style={styles.playCircle}>
                  {isPlaying ? (
                    <Pause size={28} color="#000000" fill="#000000" />
                  ) : (
                    <Play size={28} color="#000000" fill="#000000" />
                  )}
                </TouchableOpacity>
                <TouchableOpacity onPress={onNext} style={styles.ctrlBtn}>
                  <SkipForward size={28} color="#FFFFFF" fill="#FFFFFF" />
                </TouchableOpacity>
                <TouchableOpacity onPress={onCycleRepeat} style={styles.ctrlBtn}>
                  {repeatMode === "one" ? (
                    <Repeat1 size={20} color="#1DB954" />
                  ) : (
                    <Repeat
                      size={20}
                      color={
                        repeatMode !== "off" ? "#1DB954" : "rgba(255,255,255,0.6)"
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
                  <Mic2 size={14} color="#B3B3B3" />
                  <Text style={styles.bottomChipText}>Lyrics</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setTab("queue")}
                  style={styles.bottomChip}
                >
                  <ListMusic size={14} color="#B3B3B3" />
                  <Text style={styles.bottomChipText}>
                    Up Next ({queue.length})
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Lyrics Tab */}
          {tab === "lyrics" && (
            <ScrollView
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
                      onPress={() => onSeek(line.timeMs / 1000)}
                      style={styles.lyricBtn}
                    >
                      <Text
                        style={[
                          styles.lyricLine,
                          past && { color: "rgba(255,255,255,0.3)" },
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
          )}

          {/* Up Next Queue Tab */}
          {tab === "queue" && (
            <ScrollView
              style={styles.scrollBody}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 32 }}
            >
              {queue.map((item, idx) => {
                const active = item.videoId === track.videoId;
                return (
                  <View
                    key={`${item.videoId}-${idx}`}
                    style={[styles.queueRow, active && styles.queueRowActive]}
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
                            active && { color: "#1DB954" },
                          ]}
                          numberOfLines={1}
                        >
                          {item.title}
                        </Text>
                        <Text style={styles.queueArtist} numberOfLines={1}>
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
                            color={idx === queue.length - 1 ? "#444" : "#B3B3B3"}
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
              })}
            </ScrollView>
          )}
        </View>
      </View>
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
    backgroundColor: "#0E1012",
    paddingTop: Platform.OS === "ios" ? 48 : 16,
    paddingHorizontal: 22,
  },
  handleRow: {
    alignItems: "center",
    marginBottom: 12,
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
    marginBottom: 16,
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
  tabBtnActive: { backgroundColor: "#FFFFFF" },
  tabBtnText: { color: "#B3B3B3", fontSize: 12, fontWeight: "700" },
  tabBtnTextActive: { color: "#000000" },
  sleepMenu: {
    position: "absolute",
    top: 100,
    right: 22,
    zIndex: 40,
    width: 170,
    backgroundColor: "#1E1E22",
    borderRadius: 14,
    padding: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  sleepTitle: {
    color: "#B3B3B3",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  sleepItem: { paddingHorizontal: 8, paddingVertical: 8, borderRadius: 8 },
  sleepItemText: { color: "#FFFFFF", fontSize: 13, fontWeight: "600" },
  playerBody: { flex: 1, justifyContent: "center", paddingBottom: 24 },
  artWrap: { alignItems: "center", marginBottom: 28 },
  artShadow: {
    borderRadius: 18,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.65,
    shadowRadius: 28,
    elevation: 16,
  },
  artwork: {
    width: 296,
    height: 296,
    borderRadius: 18,
    backgroundColor: "#181818",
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
    marginBottom: 16,
  },
  likePill: { padding: 6 },
  title: { color: "#FFFFFF", fontSize: 21, fontWeight: "800", letterSpacing: -0.4 },
  artist: { color: "#B3B3B3", fontSize: 15, marginTop: 4, fontWeight: "500" },
  sliderWrap: { marginBottom: 18 },
  slider: { width: "100%", height: 34 },
  timeRow: { flexDirection: "row", justifyContent: "space-between" },
  timeText: { color: "#B3B3B3", fontSize: 12, fontVariant: ["tabular-nums"] },
  controlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  ctrlBtn: { padding: 10 },
  playCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: "#FFFFFF",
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
  bottomChipText: { color: "#D4D4D8", fontSize: 12, fontWeight: "600" },
  scrollBody: { flex: 1 },
  lyricsContent: { paddingVertical: 20, gap: 14 },
  lyricBtn: { paddingVertical: 4 },
  lyricLine: { color: "rgba(255,255,255,0.55)", fontSize: 19, fontWeight: "600", lineHeight: 28 },
  lyricLineActive: { color: "#FFFFFF", fontSize: 23, fontWeight: "800", lineHeight: 32 },
  plainLyrics: { color: "rgba(255,255,255,0.85)", fontSize: 16, lineHeight: 26 },
  mutedText: { color: "#B3B3B3", fontSize: 14, textAlign: "center", marginTop: 40 },
  queueRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  queueRowActive: { backgroundColor: "rgba(255,255,255,0.1)" },
  queueTap: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  queueThumb: { width: 46, height: 46, borderRadius: 8, backgroundColor: "#282828" },
  queueMeta: { flex: 1 },
  queueTitle: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  queueArtist: { color: "#B3B3B3", fontSize: 12, marginTop: 2 },
  queueActions: { flexDirection: "row", alignItems: "center", gap: 2 },
  qIconBtn: { padding: 6 },
});
