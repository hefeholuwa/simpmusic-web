export interface TrackItem {
  videoId: string;
  title: string;
  artist: string;
  album?: string;
  durationText?: string;
  durationSeconds?: number;
  thumbnail: string;
  audioUrl?: string;
}

export interface LyricLine {
  timeMs: number;
  text: string;
}

export interface LyricsResult {
  synced: LyricLine[];
  plain: string | null;
  instrumental?: boolean;
}

export type GospelMood =
  | "all"
  | "soaking"
  | "praise"
  | "urban"
  | "hymns"
  | "bible"
  | "sermons"
  | "prayers"
  | "videos";

export interface CustomPlaylist {
  id: string;
  name: string;
  tracks: TrackItem[];
  createdAt: number;
}

export type SleepTimerOption =
  | { type: "off" }
  | { type: "end_of_track" }
  | { type: "minutes"; minutes: number };
