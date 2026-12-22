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
};

export const translations: Record<Language, Strings> = { en, am };
