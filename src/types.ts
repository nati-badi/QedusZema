export interface AudioInfo {
  url: string;
  size: number;
  hash: string;
}

export interface Muzmur {
  id: string;
  title: string;
  length: "short" | "long";
  lineCount: number;
  refrain: string[];
  verses: string[][];
  translation: string[] | null;
  audio: AudioInfo | null;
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
