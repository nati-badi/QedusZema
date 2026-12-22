import type { Language } from "./types";

export interface Strings {
  appName: string;
  searchPlaceholder: string;
  clearSearch: string;
  filterAll: string;
  filterShort: string;
  filterLong: string;
  shortLabel: string;
  longLabel: string;
  back: string;
  translationHeading: string;
  lyricsOnly: string;
  hasAudio: string;
  textSize: string;
  decreaseTextSize: string;
  increaseTextSize: string;
  loading: string;
  loadError: string;
  retry: string;
  noResultsTitle: string;
  noResultsHint: string;
  clearFilters: string;
  muzmurCount: (shown: number, total: number) => string;
  themeAuto: string;
  themeLight: string;
  themeDark: string;
  themeLabel: string;
  languageLabel: string;
  // Player
  play: string;
  pause: string;
  playing: string;
  previous: string;
  next: string;
  seekBack5: string;
  seekForward5: string;
  seekBar: string;
  repeatOff: string;
  repeatAll: string;
  repeatOne: string;
  autoNext: string;
  speedLabel: string;
  nowPlaying: string;
  closePlayer: string;
  openPlayer: string;
  viewLyrics: string;
  holdToSeekHint: string;
  audioLoading: string;
  audioError: string;
  // Offline & Downloads
  offlineBanner: string;
  download: string;
  downloading: (percent: number) => string;
  downloaded: string;
  cancel: string;
  removeDownload: string;
  downloadError: string;
  downloadAll: (size: string) => string;
  downloadingAll: (done: number, total: number) => string;
  downloadedSummary: (done: number, total: number, size: string) => string;
  deleteAllDownloads: string;
  allDownloaded: string;
}

const en: Strings = {
  appName: "Qedus Zema",
  searchPlaceholder: "Search titles, lyrics, or translation…",
  clearSearch: "Clear search",
  filterAll: "All",
  filterShort: "Short",
  filterLong: "Long",
  shortLabel: "Short",
  longLabel: "Long",
  back: "Back",
  translationHeading: "Translation",
  lyricsOnly: "Lyrics only",
  hasAudio: "Audio available",
  textSize: "Text size",
  decreaseTextSize: "Decrease text size",
  increaseTextSize: "Increase text size",
  loading: "Loading muzmurs…",
  loadError: "Could not load the muzmur list. Please check your connection and try again.",
  retry: "Try again",
  noResultsTitle: "No matching muzmurs",
  noResultsHint: "Try a different word or clear the filter.",
  clearFilters: "Show all",
  muzmurCount: (shown, total) =>
    shown === total ? `${total} muzmurs` : `${shown} of ${total} muzmurs`,
  themeAuto: "Auto",
  themeLight: "Light",
  themeDark: "Dark",
  themeLabel: "Theme",
  languageLabel: "Language",
  play: "Play",
  pause: "Pause",
  playing: "Playing",
  previous: "Previous muzmur (hold to rewind 5s)",
  next: "Next muzmur (hold to forward 5s)",
  seekBack5: "-5s",
  seekForward5: "+5s",
  seekBar: "Seek audio",
  repeatOff: "Repeat off",
  repeatAll: "Repeat all",
  repeatOne: "Repeat one",
  autoNext: "Auto-next",
  speedLabel: "Playback speed",
  nowPlaying: "Now Playing",
  closePlayer: "Close player",
  openPlayer: "Open full player",
  viewLyrics: "Lyrics",
  holdToSeekHint: "Hold Previous or Next to seek 5s",
  audioLoading: "Loading audio…",
  audioError: "Could not play this recording. Check your connection and try again.",
  offlineBanner: "Offline mode — lyrics and downloaded audio are available.",
  download: "Download",
  downloading: (percent) => `Downloading ${percent}%`,
  downloaded: "Downloaded",
  cancel: "Cancel",
  removeDownload: "Remove download",
  downloadError: "Download failed. Retry",
  downloadAll: (size) => `Download all (${size})`,
  downloadingAll: (done, total) => `Downloading ${done} of ${total}…`,
  downloadedSummary: (done, total, size) =>
    done > 0 ? `${done}/${total} offline (${size})` : `0/${total} offline`,
  deleteAllDownloads: "Delete all",
  allDownloaded: "All audio offline",
};

const am: Strings = {
  appName: "ቅዱስ ዜማ",
  searchPlaceholder: "ርዕስ፣ ግጥም ወይም ትርጉም ይፈልጉ…",
  clearSearch: "ፍለጋ አጽዳ",
  filterAll: "ሁሉም",
  filterShort: "አጭር",
  filterLong: "ረዥም",
  shortLabel: "አጭር",
  longLabel: "ረዥም",
  back: "ተመለስ",
  translationHeading: "ትርጉም",
  lyricsOnly: "ግጥም ብቻ",
  hasAudio: "ድምፅ አለው",
  textSize: "የጽሑፍ መጠን",
  decreaseTextSize: "ጽሑፍ አሳንስ",
  increaseTextSize: "ጽሑፍ አሳድግ",
  loading: "መዝሙሮች በመጫን ላይ…",
  loadError: "የመዝሙር ዝርዝሩን መጫን አልተቻለም። እባክዎ እንደገና ይሞክሩ።",
  retry: "እንደገና ሞክር",
  noResultsTitle: "የሚመሳሰል መዝሙር አልተገኘም",
  noResultsHint: "ሌላ ቃል ይሞክሩ ወይም ማጣሪያውን ያጽዱ።",
  clearFilters: "ሁሉንም አሳይ",
  muzmurCount: (shown, total) =>
    shown === total ? `${total} መዝሙሮች` : `${shown} ከ ${total} መዝሙሮች`,
  themeAuto: "ራስ-ሰር",
  themeLight: "ብሩህ",
  themeDark: "ጨለማ",
  themeLabel: "ገጽታ",
  languageLabel: "ቋንቋ",
  play: "አጫውት",
  pause: "አቁም",
  playing: "በመጫወት ላይ",
  previous: "ቀዳሚ መዝሙር (ለ5 ሰከንድ ወደ ኋላ ለመመለስ ይጫኑ)",
  next: "ቀጣይ መዝሙር (ለ5 ሰከንድ ወደ ፊት ለመሄድ ይጫኑ)",
  seekBack5: "-5 ሰ",
  seekForward5: "+5 ሰ",
  seekBar: "ድምፅ መፈለጊያ",
  repeatOff: "ድግግሞሽ ጠፍቷል",
  repeatAll: "ሁሉንም ድገም",
  repeatOne: "አንዱን ድገም",
  autoNext: "ቀጣይ በራስ-ሰር",
  speedLabel: "የማጫወቻ ፍጥነት",
  nowPlaying: "አሁን በመጫወት ላይ",
  closePlayer: "ማጫወቻውን ዝጋ",
  openPlayer: "ሙሉ ማጫወቻ ክፈት",
  viewLyrics: "ግጥም",
  holdToSeekHint: "ለ5 ሰከንድ ለማሳለፍ ቀዳሚ/ቀጣይን ተጭነው ይያዙ",
  audioLoading: "ድምፅ በመጫን ላይ…",
  audioError: "ይህን ቅጂ ማጫወት አልተቻለም። ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።",
  offlineBanner: "ከመስመር ውጭ — ግጥሞች እና የወረዱ ድምፆች ይሰራሉ።",
  download: "አውርድ",
  downloading: (percent) => `በማውረድ ላይ ${percent}%`,
  downloaded: "ወርዷል",
  cancel: "ሰርዝ",
  removeDownload: "የወረደውን አጥፋ",
  downloadError: "ማውረድ አልተሳካም። እንደገና ሞክር",
  downloadAll: (size) => `ሁሉንም አውርድ (${size})`,
  downloadingAll: (done, total) => `${done} ከ ${total} በማውረድ ላይ…`,
  downloadedSummary: (done, total, size) =>
    done > 0 ? `${done}/${total} ወርዷል (${size})` : `0/${total} ወርዷል`,
  deleteAllDownloads: "ሁሉንም አጥፋ",
  allDownloaded: "ሁሉም ድምፆች ወርደዋል",
};

export const translations: Record<Language, Strings> = { en, am };
