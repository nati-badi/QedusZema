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
  // Stage 5: Tabs, Favorites, Playlists, Profile, Settings, Tour
  tabMuzmurs: string;
  tabFavorites: string;
  tabPlaylists: string;
  tabSettings: string;
  favoriteAdd: string;
  favoriteRemove: string;
  favoritesTitle: string;
  favoritesEmptyTitle: string;
  favoritesEmptyHint: string;
  playAll: string;
  playlistsTitle: string;
  playlistsEmptyTitle: string;
  playlistsEmptyHint: string;
  newPlaylist: string;
  playlistNameLabel: string;
  playlistNamePlaceholder: string;
  create: string;
  save: string;
  rename: string;
  delete: string;
  confirmDeletePlaylist: (name: string) => string;
  addToPlaylist: string;
  playlistCount: (count: number) => string;
  playlistEmptyHint: string;
  moveUp: string;
  moveDown: string;
  removeFromPlaylist: string;
  downloadPlaylist: (size: string) => string;
  settingsTitle: string;
  profileSection: string;
  profileNameLabel: string;
  profileNamePlaceholder: string;
  profileNameOptional: string;
  profileSaved: string;
  greeting: (name: string) => string;
  appearanceSection: string;
  reduceTransparency: string;
  reorder: string;
  done: string;
  downloadsSection: string;
  confirmDeleteAllDownloads: string;
  helpSection: string;
  helpDownloadingTitle: string;
  helpDownloadingBody: string;
  helpOfflineTitle: string;
  helpOfflineBody: string;
  helpSeekTitle: string;
  helpSeekBody: string;
  helpHomeScreenTitle: string;
  helpHomeScreenBody: string;
  replayTour: string;
  aboutSection: string;
  aboutDescription: string;
  aboutPrivacy: string;
  tourWelcomeTitle: string;
  tourWelcomeSubtitle: string;
  tourSkip: string;
  tourNext: string;
  tourBack: string;
  tourFinish: string;
  tourFeaturesTitle: string;
  tourFeature1: string;
  tourFeature2: string;
  tourFeature3: string;
  tourFeature4: string;
  tourInstallTitle: string;
  tourInstallAndroid: string;
  tourInstallIphone: string;
  // Versions
  versionsLabel: string;
  versionsCount: (count: number) => string;
  melodyLabel: string;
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
  tabMuzmurs: "Muzmurs",
  tabFavorites: "Favorites",
  tabPlaylists: "Playlists",
  tabSettings: "Settings",
  favoriteAdd: "Add to favorites",
  favoriteRemove: "Remove from favorites",
  favoritesTitle: "Favorites",
  favoritesEmptyTitle: "No favorites yet",
  favoritesEmptyHint: "Tap the heart on any muzmur to save it here.",
  playAll: "Play all",
  playlistsTitle: "Playlists",
  playlistsEmptyTitle: "No playlists yet",
  playlistsEmptyHint: "Create a playlist to group muzmurs for practice or service.",
  newPlaylist: "New playlist",
  playlistNameLabel: "Playlist name",
  playlistNamePlaceholder: "e.g. Sunday Practice",
  create: "Create",
  save: "Save",
  rename: "Rename",
  delete: "Delete",
  confirmDeletePlaylist: (name) => `Delete "${name}"?`,
  addToPlaylist: "Add to playlist",
  playlistCount: (count) => (count === 1 ? "1 muzmur" : `${count} muzmurs`),
  playlistEmptyHint: "Open any muzmur and tap “Add to playlist” to add it here.",
  moveUp: "Move up",
  moveDown: "Move down",
  removeFromPlaylist: "Remove from playlist",
  downloadPlaylist: (size) => `Download playlist (${size})`,
  settingsTitle: "Settings",
  profileSection: "Profile",
  profileNameLabel: "Your name",
  profileNamePlaceholder: "e.g. Abebe",
  profileNameOptional: "Optional — saved only on this phone",
  profileSaved: "Saved",
  greeting: (name) => `Selam, ${name}`,
  appearanceSection: "Appearance",
  reduceTransparency: "Reduce transparency",
  reorder: "Reorder",
  done: "Done",
  downloadsSection: "Offline downloads",
  confirmDeleteAllDownloads: "Delete all downloaded audio from this phone?",
  helpSection: "Help & Tour",
  helpDownloadingTitle: "Downloading audio",
  helpDownloadingBody: "Audio downloads automatically when you play it online, or tap Download on a muzmur, playlist, or in Settings.",
  helpOfflineTitle: "Offline use",
  helpOfflineBody: "All lyrics work offline after your first visit. Any downloaded recording plays even in airplane mode.",
  helpSeekTitle: "Hold to seek",
  helpSeekBody: "Tap Previous or Next to switch muzmurs. Hold either button to jump 5 seconds back or forward, or drag the seek bar.",
  helpHomeScreenTitle: "Add to Home Screen",
  helpHomeScreenBody: "iPhone (Safari): tap Share, then Add to Home Screen. Android (Chrome): tap the menu (⋮), then Add to Home screen or Install app.",
  replayTour: "Replay welcome tour",
  aboutSection: "About",
  aboutDescription: "Qedus Zema is a simple, offline muzmur book and audio player for senbet students.",
  aboutPrivacy: "Your name, favorites, playlists, and downloads stay only on this phone. Nothing is sent to any server.",
  tourWelcomeTitle: "Welcome to Qedus Zema",
  tourWelcomeSubtitle: "Your offline muzmur book and audio player. What should we call you?",
  tourSkip: "Skip",
  tourNext: "Next",
  tourBack: "Back",
  tourFinish: "Get started",
  tourFeaturesTitle: "How it works",
  tourFeature1: "Search titles, lyrics, or translations — same-sounding Amharic letters match automatically.",
  tourFeature2: "Play recordings from any muzmur. Hold Previous or Next to jump 5 seconds.",
  tourFeature3: "All lyrics work offline. Download recordings to listen without internet.",
  tourFeature4: "Save favorites and build playlists for practice. Everything stays on your phone.",
  tourInstallTitle: "Add to your Home Screen",
  tourInstallAndroid: "Android (Chrome): tap the ⋮ menu at the top right, then choose “Install app” or “Add to Home screen”.",
  tourInstallIphone: "iPhone (Safari): tap the Share button at the bottom, then choose “Add to Home Screen”.",
  versionsLabel: "Versions",
  versionsCount: (count) => `${count} versions`,
  melodyLabel: "Melody",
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
  tabMuzmurs: "መዝሙሮች",
  tabFavorites: "ተወዳጆች",
  tabPlaylists: "ዝርዝሮች",
  tabSettings: "ቅንብሮች",
  favoriteAdd: "ወደ ተወዳጆች ጨምር",
  favoriteRemove: "ከተወዳጆች አውጣ",
  favoritesTitle: "ተወዳጆች",
  favoritesEmptyTitle: "ምንም ተወዳጅ የለም",
  favoritesEmptyHint: "እዚህ ለማስቀመጥ በማንኛውም መዝሙር ላይ ያለውን ልብ ይንኩ።",
  playAll: "ሁሉንም አጫውት",
  playlistsTitle: "የመዝሙር ዝርዝሮች",
  playlistsEmptyTitle: "ምንም ዝርዝር የለም",
  playlistsEmptyHint: "ለልምምድ ወይም ለአገልግሎት መዝሙሮችን ለመሰብሰብ ዝርዝር ይፍጠሩ።",
  newPlaylist: "አዲስ ዝርዝር",
  playlistNameLabel: "የዝርዝሩ ስም",
  playlistNamePlaceholder: "ለምሳሌ፡ የእሁድ ልምምድ",
  create: "ፍጠር",
  save: "አስቀምጥ",
  rename: "ስም ቀይር",
  delete: "አጥፋ",
  confirmDeletePlaylist: (name) => `«${name}» ይጥፋ?`,
  addToPlaylist: "ወደ ዝርዝር ጨምር",
  playlistCount: (count) => (count === 1 ? "1 መዝሙር" : `${count} መዝሙሮች`),
  playlistEmptyHint: "ማንኛውንም መዝሙር ከፍተው «ወደ ዝርዝር ጨምር» በመንካት እዚህ ይጨምሩ።",
  moveUp: "ወደ ላይ ውሰድ",
  moveDown: "ወደ ታች ውሰድ",
  removeFromPlaylist: "ከዝርዝሩ አውጣ",
  downloadPlaylist: (size) => `ዝርዝሩን አውርድ (${size})`,
  settingsTitle: "ቅንብሮች",
  profileSection: "መገለጫ",
  profileNameLabel: "ስምዎ",
  profileNamePlaceholder: "ለምሳሌ፡ አበበ",
  profileNameOptional: "አማራጭ — በዚህ ስልክ ላይ ብቻ ይቀመጣል",
  profileSaved: "ተቀምጧል",
  greeting: (name) => `ሰላም፣ ${name}`,
  appearanceSection: "ገጽታ",
  reduceTransparency: "ግልጽነት ቀንስ",
  reorder: "ቅደም ተከተል",
  done: "ተጠናቀቀ",
  downloadsSection: "ከመስመር ውጭ ማውረዶች",
  confirmDeleteAllDownloads: "የወረዱ ድምፆች ሁሉ ከዚህ ስልክ ይጥፉ?",
  helpSection: "እገዛ እና መመሪያ",
  helpDownloadingTitle: "ድምፅ ማውረድ",
  helpDownloadingBody: "ኢንተርኔት ሲኖር ድምፅ ሲያጫውቱ በራስ-ሰር ይወርዳል፤ ወይም በመዝሙር፣ በዝርዝር ወይም በቅንብሮች ውስጥ አውርድን ይንኩ።",
  helpOfflineTitle: "ከመስመር ውጭ መጠቀም",
  helpOfflineBody: "ከመጀመሪያው ጉብኝት በኋላ ሁሉም ግጥሞች ያለ ኢንተርኔት ይሰራሉ። የወረደ ድምፅ በአውሮፕላን ሁኔታም ይጫወታል።",
  helpSeekTitle: "ለማሳለፍ ተጭነው ይያዙ",
  helpSeekBody: "መዝሙር ለመቀየር ቀዳሚ/ቀጣይን ይንኩ። ለ5 ሰከንድ ወደ ኋላ ወይም ወደ ፊት ለመሄድ ተጭነው ይያዙ ወይም መፈለጊያውን ይጎትቱ።",
  helpHomeScreenTitle: "ወደ መነሻ ገጽ መጨመር",
  helpHomeScreenBody: "iPhone (Safari)፡ Share ይንኩ፣ ከዚያ Add to Home Screen ይምረጡ። Android (Chrome)፡ ምናሌውን (⋮) ይንኩ፣ ከዚያ Add to Home screen ወይም Install app ይምረጡ።",
  replayTour: "የመግቢያ መመሪያውን እንደገና አሳይ",
  aboutSection: "ስለ መተግበሪያው",
  aboutDescription: "ቅዱስ ዜማ ለሰንበት ተማሪዎች የተዘጋጀ ቀላል፣ ከመስመር ውጭ የሚሰራ የመዝሙር መጽሐፍ እና ማጫወቻ ነው።",
  aboutPrivacy: "ስምዎ፣ ተወዳጆችዎ፣ ዝርዝሮችዎ እና ማውረዶችዎ በዚህ ስልክ ላይ ብቻ ይቀመጣሉ። ምንም መረጃ ወደ ሰርቨር አይላክም።",
  tourWelcomeTitle: "እንኳን ወደ ቅዱስ ዜማ በደህና መጡ",
  tourWelcomeSubtitle: "ከመስመር ውጭ የሚሰራ የመዝሙር መጽሐፍ እና ማጫወቻ። ማን እንበልዎ?",
  tourSkip: "ዝለል",
  tourNext: "ቀጣይ",
  tourBack: "ተመለስ",
  tourFinish: "ጀምር",
  tourFeaturesTitle: "እንዴት ይሰራል",
  tourFeature1: "ርዕስ፣ ግጥም ወይም ትርጉም ይፈልጉ — ተመሳሳይ ድምፅ ያላቸው ፊደላት (ሀ/ሐ/ኀ፣ ሰ/ሠ…) በራስ-ሰር ይመሳሰላሉ።",
  tourFeature2: "ከማንኛውም መዝሙር ድምፅ ያጫውቱ። ለ5 ሰከንድ ለማሳለፍ ቀዳሚ ወይም ቀጣይን ተጭነው ይያዙ።",
  tourFeature3: "ሁሉም ግጥሞች ያለ ኢንተርኔት ይሰራሉ። ድምፆችን አውርደው ያለ ኢንተርኔት ያዳምጡ።",
  tourFeature4: "ተወዳጆችን ያስቀምጡ እና የመዝሙር ዝርዝሮችን ይፍጠሩ። ሁሉም በስልክዎ ላይ ይቀመጣል።",
  tourInstallTitle: "ወደ መነሻ ገጽ ይጨምሩ",
  tourInstallAndroid: "Android (Chrome)፡ ከላይ በቀኝ ያለውን ⋮ ይንኩ፣ ከዚያ «Install app» ወይም «Add to Home screen» ይምረጡ።",
  tourInstallIphone: "iPhone (Safari)፡ ከታች ያለውን Share ይንኩ፣ ከዚያ «Add to Home Screen» ይምረጡ።",
  versionsLabel: "ዓይነቶች",
  versionsCount: (count) => `${count} ዓይነቶች`,
  melodyLabel: "ዜማ",
};

export const translations: Record<Language, Strings> = { en, am };
