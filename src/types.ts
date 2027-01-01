export interface AudioInfo {
  url: string;
  size: number;
  hash: string;
}

export interface SyncedLyricCue {
  /** Timestamp in seconds (e.g. 12.45) */
  time: number;
  /** 0-based index into flattened lines [refrain..., ...verses.flat()], or -1 for instrumental pause */
  lineIndex: number;
  /** Optional 0-based word index within the line (for word-by-word tap sync) */
  wordIndex?: number;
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
  syncedLyrics?: SyncedLyricCue[] | null;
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
  syncedLyrics?: SyncedLyricCue[] | null;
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
  playlists?: Playlist[];
}

export type LengthFilter = "all" | "short" | "long";
export type CategoryFilter =
  | "all"
  | "with-audio"
  | "lyrics-only"
  | "downloaded"
  | "has-translation";
export type ThemeMode = "auto" | "light" | "dark" | "rose" | "midnight";
export type AmharicFont = "default" | "balderasu" | "nokia" | "chiret";
export type Language = "en" | "am";
export type RepeatMode = "off" | "all" | "one";
export type PlaybackSpeed = 0.5 | 0.75 | 1 | 1.25 | 1.5 | 2;
export type TabId = "muzmurs" | "favorites" | "playlists" | "add" | "settings";

export interface Playlist {
  id: string;
  name: string;
  muzmurIds: string[];
  createdAt: number;
  updatedAt: number;
  builtIn?: boolean;
  parentId?: string;
  cover?: string;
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
  syncedLyrics?: SyncedLyricCue[] | null;
}

export interface MuzmurDraft {
  id: string;
  kind: "new" | "edit" | "delete";
  /** Original muzmur ID when editing an existing muzmur */
  sourceMuzmurId?: string;
  /** Original version IDs present when the edit started (used to detect removed versions & conflicts) */
  originalVersionIds?: string[];
  /** Snapshot of serialized .txt content per version ID when editing started (conflict detection) */
  baseSnapshot?: Record<string, string>;
  /** IDs of existing muzmurs moved into this draft as versions */
  mergedFromIds?: string[];
  title: string;
  versions: DraftVersion[];
  /** Optional user playlists to add this muzmur to upon publishing */
  targetPlaylistIds?: string[];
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

export interface AudioRepoEntry {
  /** Repository slug in "owner/repo" format */
  repo: string;
  /** Public base URL (e.g. "https://owner.github.io/audio-1/audio/") */
  baseUrl: string;
  /** Branch name (defaults to repo's default branch, e.g. "main") */
  branch?: string;
}

export interface AudioReposManifest {
  /** Active audio repo slug ("owner/repo"), or null to use the main repo's public/audio/ */
  activeRepo: string | null;
  /** Registered audio stash repositories shared across all admins */
  repos: AudioRepoEntry[];
}

export interface AudioRepoWithStatus extends AudioRepoEntry {
  sizeMB: number | null;
  warn: boolean;
  accessible: boolean;
}

export interface AdminConfig {
  /** Fine-grained GitHub PAT stored ONLY on this phone (never in code, logs, or repo) */
  token: string;
  /** Primary content/app repository in "owner/repo" format */
  repo: string;
  /** Target branch (e.g. "main") */
  branch: string;
  /** Optional separate audio repository in "owner/repo" format */
  audioRepo?: string;
  /** Optional public base URL for separate audio repository (e.g. https://owner.github.io/audio-repo/audio/) */
  audioBaseUrl?: string;
  verifiedAt: number;
}

export type PublishStage =
  | "checking"
  | "loading-ffmpeg"
  | "compressing"
  | "uploading"
  | "done";

export interface PublishProgress {
  stage: PublishStage;
  /** 0..100 */
  percent: number;
  detail?: string;
}
