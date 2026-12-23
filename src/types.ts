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
export type TabId = "muzmurs" | "favorites" | "playlists" | "add" | "settings";

export interface Playlist {
  id: string;
  name: string;
  muzmurIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface DraftAudioMeta {
  source: "existing" | "local";
  name: string;
  mimeType: string;
  size: number;
  /** Present when source === "existing" */
  existingAudio?: AudioInfo;
}

export interface DraftVersion {
  id: string;
  label: string;
  title: string;
  refrainText: string;
  verses: string[];
  translationText: string | null;
  melody: string;
  lengthOverride: "auto" | "short" | "long";
  audio: DraftAudioMeta | null;
}

export interface MuzmurDraft {
  id: string;
  kind: "new" | "edit";
  /** Original muzmur ID when editing an existing muzmur */
  sourceMuzmurId?: string;
  /** IDs of existing muzmurs moved into this draft as versions */
  mergedFromIds?: string[];
  title: string;
  versions: DraftVersion[];
  createdAt: number;
  updatedAt: number;
}

export interface LocalVersionMove {
  id: string;
  sourceMuzmurId: string;
  sourceTitle: string;
  targetMuzmurId: string;
  targetTitle: string;
  versionLabel: string;
  movedVersionIds: string[];
  createdAt: number;
}
