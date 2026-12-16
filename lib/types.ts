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

export interface LyricsResponse {
  synced: LyricLine[];
  plain: string | null;
  source: string;
  instrumental?: boolean;
}

export interface DynamicPalette {
  dominant: string;
  vibrant: string;
  muted: string;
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
