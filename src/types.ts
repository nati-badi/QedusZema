export interface AudioInfo {
  url: string;
  size: number;
  hash: string;
}

export interface MuzmurVersion {
  id: string;
  label: string;
  title: string;
  length: "short" | "long";
  lineCount: number;
  refrain: string[];
  verses: string[][];
  translation: string[] | null;
  melody?: string | null;
  audio: AudioInfo | null;
}

export interface Muzmur {
  id: string;
  title: string;
  length: "short" | "long";
  lineCount: number;
  refrain: string[];
  verses: string[][];
  translation: string[] | null;
  melody?: string | null;
  audio: AudioInfo | null;
  versions?: MuzmurVersion[];
}

export interface PlayerTrack {
  muzmurId: string;
  versionId: string;
  title: string;
  versionLabel: string | null;
  audio: AudioInfo;
}

export interface Catalog {
  version: number;
  generatedAt: string;
  count: number;
  muzmurs: Muzmur[];
}

export type LengthFilter = "all" | "short" | "long";
export type ThemeMode = "auto" | "light" | "dark";
export type Language = "en" | "am";
export type RepeatMode = "off" | "all" | "one";
export type PlaybackSpeed = 0.75 | 1 | 1.25 | 1.5;
export type TabId = "muzmurs" | "favorites" | "playlists" | "settings";

export interface Playlist {
  id: string;
  name: string;
  muzmurIds: string[];
  createdAt: number;
  updatedAt: number;
}
