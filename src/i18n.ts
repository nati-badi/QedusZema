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
  showFilteredCount: (count: number) => string;
  muzmurCount: (shown: number, total: number) => string;
  loadMore: (remaining: number) => string;
  shareLyrics: string;
  shareSync: string;
  copiedSyncLink: string;
  syncLyricsAction: string;
  importSyncTitle: string;
  importSyncMessage: (title: string) => string;
  importSyncConfirm: string;
  playerMoreOptions: string;
  playerLyricsBtn: string;
  toggleOn: string;
  toggleOff: string;
  copiedLyrics: string;
  themeAuto: string;
  themeLight: string;
  themeDark: string;
  themeRose: string;
  themeMidnight: string;
  themeLabel: string;
  amharicFontLabel: string;
  fontDefault: string;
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
  volumeLabel: string;
  mute: string;
  unmute: string;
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
  playlistsTabBuiltIn: string;
  playlistsTabMine: string;
  playlistsEmptyTitle: string;
  playlistsEmptyHint: string;
  newPlaylist: string;
  playlistNameLabel: string;
  playlistNamePlaceholder: string;
  create: string;
  save: string;
  rename: string;
  delete: string;
  discardDraftChanges: string;
  deleteDraft: string;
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
  greetingEyebrow: string;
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
  aboutCredit: string;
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
  // Group 4: Add tab, Editor, Drafts, Auto-format, Move as version
  tabAdd: string;
  addTabTitle: string;
  addLocalOnlyNote: string;
  newMuzmur: string;
  moveIntoVersion: string;
  draftsHeading: string;
  draftsEmptyTitle: string;
  draftsEmptyHint: string;
  untitledDraft: string;
  draftKindNew: string;
  draftKindEdit: string;
  draftKindMerged: string;
  draftKindDelete: string;
  selectDrafts: string;
  selectAll: string;
  deselectAll: string;
  discardSelected: (count: number) => string;
  confirmDiscardSelected: (count: number) => string;
  publishSelected: (count: number) => string;
  publishBatchSuccessBanner: (count: number) => string;
  deleteQueuedBanner: (title: string) => string;
  undoDelete: string;
  confirmDeleteDraft: (title: string) => string;
  draftSavedOnPhone: string;
  draftSaving: string;
  editorNewTitle: string;
  editorEditTitle: string;
  editMuzmur: string;
  previewAsStudent: string;
  backToEditor: string;
  previewBanner: string;
  fieldTitleLabel: string;
  fieldTitlePlaceholder: string;
  fieldVersionLabel: string;
  fieldVersionLabelPlaceholder: string;
  fieldVersionTitleLabel: string;
  fieldVersionTitlePlaceholder: string;
  fieldMelodyLabel: string;
  fieldMelodyPlaceholder: string;
  fieldLengthLabel: string;
  lengthAuto: (resolved: string, lines: number) => string;
  fieldRefrainLabel: string;
  fieldRefrainPlaceholder: string;
  fieldVerseLabel: (index: number) => string;
  fieldVersePlaceholder: string;
  fieldTranslationLabel: string;
  fieldTranslationPlaceholder: string;
  optionalTag: string;
  removeSection: string;
  removeVersion: string;
  confirmRemoveVersion: (label: string) => string;
  splitVersion: string;
  confirmSplitVersion: (label: string) => string;
  manualRefrain: string;
  manualVerse: string;
  manualTranslation: string;
  manualAddVersion: string;
  lightAutoFormat: string;
  autoFormatDoneTitle: string;
  autoFormatNoChanges: string;
  autoFormatTrimmed: (count: number) => string;
  autoFormatRepeats: (count: number) => string;
  autoFormatAz: (count: number) => string;
  autoFormatTranslation: string;
  undo: string;
  dismiss: string;
  recordingSection: string;
  chooseAudioFile: string;
  recordFromMic: string;
  stopRecording: string;
  recordingLive: (seconds: number) => string;
  micPermissionError: string;
  micUnsupportedError: string;
  removeRecording: string;
  existingRecordingTag: string;
  phoneRecordingTag: string;
  moveSheetTitle: string;
  moveSheetSubtitle: string;
  moveSourceLabel: string;
  moveTargetLabel: string;
  moveSearchPlaceholder: string;
  moveVersionLabelInput: string;
  movePreserveNote: string;
  moveConfirmButton: string;
  moveSuccessBanner: (source: string, target: string) => string;
  localMovesHeading: string;
  undoMove: string;
  openTarget: string;
  moveThisIntoAnother: string;
  pullExistingAsVersion: string;
  // Group 5: Admin unlock, GitHub publishing, compression, delete, 850 MB warning
  adminSection: string;
  adminLockedBadge: string;
  adminUnlockedBadge: string;
  adminIntro: string;
  adminSetupTitle: string;
  adminStep1: string;
  adminStep2: string;
  adminStep3: string;
  adminStep4: string;
  adminStep5: string;
  adminTokenLabel: string;
  adminTokenPlaceholder: string;
  adminRepoLabel: string;
  adminAdvancedOptions: string;
  adminAudioRepoLabel: string;
  adminAudioRepoPlaceholder: string;
  adminAudioBaseUrlLabel: string;
  adminAudioBaseUrlPlaceholder: string;
  adminVerifyUnlock: string;
  adminVerifying: string;
  adminConnectedRepo: (repo: string) => string;
  adminStorageUsage: (sizeMB: number) => string;
  adminRemoveKey: string;
  confirmRemoveAdminKey: string;
  audioRepoWarning: (sizeMB: number) => string;
  audioStashTitle: string;
  audioStashHint: string;
  audioStashMainRepo: string;
  audioStashActiveBadge: string;
  audioStashSetActive: string;
  audioStashRemove: string;
  audioStashAddTitle: string;
  audioStashAddBtn: string;
  audioStashAdding: string;
  audioStashSaving: string;
  audioStashNoAccess: string;
  audioStashSizeLabel: (sizeMB: number) => string;
  confirmRemoveAudioStash: (repo: string) => string;
  publishToGitHub: string;
  saveDraftBtn: string;
  publishingInSeconds: (sec: number) => string;
  deleteThisVersion: string;
  confirmDeleteVersion: (label: string, title: string) => string;
  addToPlaylistsOptional: string;
  publishing: string;
  publishStageChecking: string;
  publishStageLoadingFfmpeg: string;
  publishStageCompressing: (percent: number, detail?: string) => string;
  publishStageUploading: string;
  publishStageDone: string;
  publishSuccessBanner: (title: string) => string;
  publishErrorHint: string;
  deleteMuzmur: string;
  deletingMuzmur: string;
  confirmDeleteMuzmur: (title: string) => string;
  deleteSuccessBanner: (title: string) => string;
  publishReadyNote: string;
  // Group 6: Scan photo (OCR), crop & rotate, multiple photos, paste text
  scanPhoto: string;
  pasteFromApp: string;
  scanPanelTitle: string;
  scanDraftOnlyNote: string;
  scanCameraWarning: string;
  fullscreenEdit: string;
  scanTakePhoto: string;
  scanChooseGallery: string;
  scanAddMoreHint: string;
  scanEmptyHint: string;
  scanPhotoLabel: (index: number) => string;
  scanRotateLeft: string;
  scanRotateRight: string;
  scanCropToggle: string;
  scanCropDone: string;
  scanCropReset: string;
  scanCropHint: string;
  scanRemovePhoto: string;
  scanRunCurrent: string;
  scanRunAll: (count: number) => string;
  scanRunning: string;
  scanStagePreparing: string;
  scanStageLoadingEngine: string;
  scanStageLoadingLang: string;
  scanStageRecognizing: string;
  scanConfidence: (pct: number) => string;
  scanTextLabel: string;
  scanTextPlaceholder: string;
  scanCombinedBadge: (count: number) => string;
  scanApplyRefrain: string;
  scanAppendRefrain: string;
  scanApplyVerse: string;
  scanApplyTranslation: string;
  scanAppliedNotice: string;
  scanClose: string;
  scanErrorGeneric: string;
  pastePanelTitle: string;
  pastePanelHint: string;
  pasteReadClipboard: string;
  pasteClipboardBlocked: string;
  pasteTextareaPlaceholder: string;
  pasteApplyAutoFormat: string;
  // UI Cleanup: Filter sheet, menus, Settings sub-pages
  filterButton: string;
  filterTitle: string;
  filterLengthHeading: string;
  filterCategoryHeading: string;
  categoryAll: string;
  categoryWithAudio: string;
  categoryLyricsOnly: string;
  categoryDownloaded: string;
  categoryHasTranslation: string;
  moreActions: string;
  openLyrics: string;
  editorToolsTitle: string;
  versionDetailsToggle: string;
  settingsProfileSub: string;
  settingsAppearanceSub: string;
  settingsDownloadsSub: string;
  settingsHelpSub: string;
  settingsAdminSub: string;
  // Synced lyrics & Admin Tap-to-Sync
  syncedLyricsBadge: string;
  syncFollowLyrics: string;
  syncTapLineHint: string;
  syncOpenRecorder: string;
  syncCuesCount: (count: number) => string;
  syncRecorderTitle: string;
  syncRecorderSubtitle: string;
  syncTapNext: string;
  syncTapRefrain: string;
  syncInterlude: string;
  syncClearAll: string;
  confirmClearSync: string;
  syncAllDone: string;
  syncNeedAudioAndLyrics: string;
  syncSpacebarHint: string;
}

const en: Strings = {
  appName: "ቅዱስ ዜማ",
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
  loading: "Loading songs…",
  loadError: "Could not load the song list. Please check your connection and try again.",
  retry: "Try again",
  noResultsTitle: "No matching songs",
  noResultsHint: "Try a different word or clear the filter.",
  clearFilters: "Reset",
  showFilteredCount: (count) => `Show ${count} songs`,
  muzmurCount: (shown, total) =>
    shown === total ? `${total} songs` : `${shown} of ${total} songs`,
  loadMore: (remaining) => `Load more (${remaining} left)`,
  shareLyrics: "Share / Copy lyrics",
  shareSync: "Share synced lyrics",
  copiedSyncLink: "Sync link copied!",
  syncLyricsAction: "Sync lyrics",
  importSyncTitle: "Import synced lyrics?",
  importSyncMessage: (title: string) =>
    `Someone shared synced lyrics for "${title}". Save it to your device?`,
  importSyncConfirm: "Import",
  playerMoreOptions: "Player options",
  playerLyricsBtn: "Lyrics",
  toggleOn: "On",
  toggleOff: "Off",
  copiedLyrics: "Copied!",
  themeAuto: "Auto",
  themeLight: "Light",
  themeDark: "Dark",
  themeRose: "Rose",
  themeMidnight: "Midnight",
  themeLabel: "Theme",
  amharicFontLabel: "Amharic font",
  fontDefault: "Default",
  languageLabel: "Language",
  play: "Play",
  pause: "Pause",
  playing: "Playing",
  previous: "Previous song (hold to rewind 5s)",
  next: "Next song (hold to forward 5s)",
  seekBack5: "-5s",
  seekForward5: "+5s",
  seekBar: "Seek audio",
  repeatOff: "Repeat off",
  repeatAll: "Repeat all",
  repeatOne: "Repeat one",
  autoNext: "Auto-next",
  speedLabel: "Playback speed",
  volumeLabel: "Volume",
  mute: "Mute",
  unmute: "Unmute",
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
  tabMuzmurs: "Songs",
  tabFavorites: "Favorites",
  tabPlaylists: "Playlists",
  tabSettings: "Settings",
  favoriteAdd: "Add to favorites",
  favoriteRemove: "Remove from favorites",
  favoritesTitle: "Favorites",
  favoritesEmptyTitle: "No favorites yet",
  favoritesEmptyHint: "Tap the heart on any song to save it here.",
  playAll: "Play all",
  playlistsTitle: "Playlists",
  playlistsTabBuiltIn: "Built-in",
  playlistsTabMine: "My Playlists",
  playlistsEmptyTitle: "No playlists yet",
  playlistsEmptyHint: "Create a playlist to group songs for practice or service.",
  newPlaylist: "New playlist",
  playlistNameLabel: "Playlist name",
  playlistNamePlaceholder: "e.g. የእሁድ ልምምድ",
  create: "Create",
  save: "Save",
  rename: "Rename",
  delete: "Delete",
  discardDraftChanges: "Discard changes",
  deleteDraft: "Delete draft",
  confirmDeletePlaylist: (name) => `Delete "${name}"?`,
  addToPlaylist: "Add to playlist",
  playlistCount: (count) => (count === 1 ? "1 song" : `${count} songs`),
  playlistEmptyHint: "Open any song and tap “Add to playlist” to add it here.",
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
  greetingEyebrow: "Selam",
  appearanceSection: "Appearance",
  reduceTransparency: "Reduce transparency",
  reorder: "Reorder",
  done: "Done",
  downloadsSection: "Offline downloads",
  confirmDeleteAllDownloads: "Delete all downloaded audio from this phone?",
  helpSection: "Help & Tour",
  helpDownloadingTitle: "Downloading audio",
  helpDownloadingBody: "Audio downloads automatically when you play it online, or tap Download on a song, playlist, or in Settings.",
  helpOfflineTitle: "Offline use",
  helpOfflineBody: "All lyrics work offline after your first visit. Any downloaded recording plays even in airplane mode.",
  helpSeekTitle: "Hold to seek",
  helpSeekBody: "Tap Previous or Next to switch songs. Hold either button to jump 5 seconds back or forward, or drag the seek bar.",
  helpHomeScreenTitle: "Add to Home Screen",
  helpHomeScreenBody: "iPhone (Safari): tap Share, then Add to Home Screen. Android (Chrome): tap the menu (⋮), then Add to Home screen or Install app.",
  replayTour: "Replay welcome tour",
  aboutSection: "About",
  aboutDescription: "Qedus Zema is a simple, offline song book and audio player for senbet students.",
  aboutPrivacy: "Your name, favorites, playlists, and downloads stay private on this phone.",
  aboutCredit: "Built by Natnael Badigo",
  tourWelcomeTitle: "Welcome to Qedus Zema",
  tourWelcomeSubtitle: "Your offline song book and audio player. What should we call you?",
  tourSkip: "Skip",
  tourNext: "Next",
  tourBack: "Back",
  tourFinish: "Get started",
  tourFeaturesTitle: "How it works",
  tourFeature1: "Search titles, lyrics, or translations — same-sounding Amharic letters match automatically.",
  tourFeature2: "Play recordings from any song. Hold Previous or Next to jump 5 seconds.",
  tourFeature3: "All lyrics work offline. Download recordings to listen without internet.",
  tourFeature4: "Save favorites and build playlists for practice. Everything stays on your phone.",
  tourInstallTitle: "Add to your Home Screen",
  tourInstallAndroid: "Android (Chrome): tap the ⋮ menu at the top right, then choose “Install app” or “Add to Home screen”.",
  tourInstallIphone: "iPhone (Safari): tap the Share button at the bottom, then choose “Add to Home Screen”.",
  versionsLabel: "Versions",
  versionsCount: (count) => `${count} versions`,
  melodyLabel: "Melody",
  tabAdd: "Add",
  addTabTitle: "Add & Drafts",
  addLocalOnlyNote: "Drafts are auto-saved on this phone only. Nothing is published yet.",
  newMuzmur: "New song",
  moveIntoVersion: "Move song as version",
  draftsHeading: "Drafts on this phone",
  draftsEmptyTitle: "No drafts yet",
  draftsEmptyHint: "Tap “New song” or edit an existing song. Changes auto-save here.",
  untitledDraft: "Untitled draft",
  draftKindNew: "New",
  draftKindEdit: "Edit",
  draftKindMerged: "Merged",
  draftKindDelete: "Delete",
  selectDrafts: "Select",
  selectAll: "Select all",
  deselectAll: "Clear",
  discardSelected: (n) => (n > 0 ? `Discard (${n})` : "Discard"),
  confirmDiscardSelected: (n) =>
    n === 1
      ? "Discard this draft? Unsaved changes on this phone will be removed."
      : `Discard ${n} selected drafts? Unsaved changes on this phone will be removed.`,
  publishSelected: (count) => `Publish (${count})`,
  publishBatchSuccessBanner: (count) =>
    `Published ${count} ${count === 1 ? "change" : "changes"}. Students will see the update shortly when online.`,
  deleteQueuedBanner: (title) =>
    `Removed “${title}” locally. Publish from Drafts when ready.`,
  undoDelete: "Undo delete",
  confirmDeleteDraft: (title) => `Delete draft “${title}”?`,
  draftSavedOnPhone: "Saved on this phone",
  draftSaving: "Saving…",
  editorNewTitle: "New song",
  editorEditTitle: "Edit song",
  editMuzmur: "Edit",
  previewAsStudent: "Preview",
  backToEditor: "Back to editor",
  previewBanner: "Student preview",
  fieldTitleLabel: "Title",
  fieldTitlePlaceholder: "e.g. በእንተ ማርያም",
  fieldVersionLabel: "Version tab label",
  fieldVersionLabelPlaceholder: "e.g. ቁ 1",
  fieldVersionTitleLabel: "Version subtitle",
  fieldVersionTitlePlaceholder: "Leave blank to use main title",
  fieldMelodyLabel: "Melody",
  fieldMelodyPlaceholder: "e.g. በአርያም ዜማ",
  fieldLengthLabel: "Length",
  lengthAuto: (resolved, lines) => `Auto (${resolved} · ${lines} lines)`,
  fieldRefrainLabel: "Refrain",
  fieldRefrainPlaceholder: "Paste or type refrain lines (one half-line per line)…",
  fieldVerseLabel: (index) => `Verse ${index} (አዝ፡-)`,
  fieldVersePlaceholder: "Type verse lines…",
  fieldTranslationLabel: "Translation",
  fieldTranslationPlaceholder: "Optional Amharic translation…",
  optionalTag: "Optional",
  removeSection: "Remove",
  removeVersion: "Remove version",
  confirmRemoveVersion: (label) => `Remove version “${label}”?`,
  splitVersion: "Split to separate song",
  confirmSplitVersion: (label) => `Split “${label}” into its own separate song draft?`,
  manualRefrain: "Refrain",
  manualVerse: "Verse",
  manualTranslation: "Translation",
  manualAddVersion: "Add version",
  lightAutoFormat: "Light auto format",
  autoFormatDoneTitle: "Auto-format applied",
  autoFormatNoChanges: "Already tidy — no formatting changes needed.",
  autoFormatTrimmed: (count) => `Trimmed extra spaces / empty lines (${count})`,
  autoFormatRepeats: (count) => `Tidied repeat marks (${count})`,
  autoFormatAz: (count) => `Detected አዝ and split verses (${count})`,
  autoFormatTranslation: "Detected translation section",
  undo: "Undo",
  dismiss: "Dismiss",
  recordingSection: "Recording from phone",
  chooseAudioFile: "Choose audio file",
  recordFromMic: "Record audio",
  stopRecording: "Stop recording",
  recordingLive: (seconds) => `Recording… ${seconds}s`,
  micPermissionError: "Microphone permission was denied. You can still choose an audio file from your phone.",
  micUnsupportedError: "In-app recording is not supported on this browser. Choose an audio file from your phone instead.",
  removeRecording: "Remove recording",
  existingRecordingTag: "Existing audio",
  phoneRecordingTag: "From phone",
  moveSheetTitle: "Move song as a version",
  moveSheetSubtitle: "Move an existing song inside another as a version tab. Favorites and playlists stay linked.",
  moveSourceLabel: "1. Song to move",
  moveTargetLabel: "2. Move into (target song)",
  moveSearchPlaceholder: "Search songs…",
  moveVersionLabelInput: "Version tab label",
  movePreserveNote: "Favorites and playlists stay linked automatically.",
  moveConfirmButton: "Move as version",
  moveSuccessBanner: (source, target) => `Moved “${source}” into “${target}” as a version. Favorites & playlists kept.`,
  localMovesHeading: "Recently moved versions",
  undoMove: "Undo move",
  openTarget: "Open",
  moveThisIntoAnother: "Move this song into another as a version",
  pullExistingAsVersion: "Move another song into this as a version",
  adminSection: "Admin",
  adminLockedBadge: "Locked",
  adminUnlockedBadge: "Unlocked",
  adminIntro: "Unlock with a GitHub fine-grained token to add, edit, or delete songs from this phone. Stored only on this phone.",
  adminSetupTitle: "How to create a fine-grained token on GitHub",
  adminStep1: "Open GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.",
  adminStep2: "Give it a name and expiration date.",
  adminStep3: "Under Repository access, choose “Only select repositories” and select this app’s repositories.",
  adminStep4: "Under Permissions → Repository permissions, set Contents to “Read and write”.",
  adminStep5: "Generate the token, copy it, and paste it below.",
  adminTokenLabel: "GitHub fine-grained token",
  adminTokenPlaceholder: "github_pat_…",
  adminRepoLabel: "GitHub repository (owner/repo)",
  adminAdvancedOptions: "Separate audio repository (optional)",
  adminAudioRepoLabel: "Audio repository (owner/repo)",
  adminAudioRepoPlaceholder: "Leave blank to use the same repository",
  adminAudioBaseUrlLabel: "Audio public URL base",
  adminAudioBaseUrlPlaceholder: "e.g. https://owner.github.io/audio-repo/audio/",
  adminVerifyUnlock: "Verify & Unlock",
  adminVerifying: "Checking with GitHub…",
  adminConnectedRepo: (repo) => `Connected to ${repo}`,
  adminStorageUsage: (sizeMB) => `Audio repository size: ${sizeMB.toFixed(1)} MB / 1000 MB`,
  adminRemoveKey: "Remove admin key",
  confirmRemoveAdminKey: "Remove the stored GitHub token from this phone? Admin controls will be hidden immediately.",
  audioRepoWarning: (sizeMB) => `Audio storage is almost full (${sizeMB.toFixed(1)} MB of 1000 MB). Add a new audio repository in Admin settings soon.`,
  audioStashTitle: "Audio storage",
  audioStashHint: "Add extra GitHub repositories when audio storage gets full. Shared with all admins, and older recordings keep playing normally.",
  audioStashMainRepo: "Main audio storage",
  audioStashActiveBadge: "Active",
  audioStashSetActive: "Use for uploads",
  audioStashRemove: "Remove",
  audioStashAddTitle: "Add audio repository",
  audioStashAddBtn: "Add & use",
  audioStashAdding: "Verifying & saving…",
  audioStashSaving: "Saving…",
  audioStashNoAccess: "Token has no access",
  audioStashSizeLabel: (sizeMB) => `${sizeMB.toFixed(1)} MB / 1000 MB`,
  confirmRemoveAudioStash: (repo) => `Remove ${repo} from audio storage?\n\nExisting recordings there will still play normally; new uploads will just use another location.`,
  publishToGitHub: "Publish",
  saveDraftBtn: "Save draft",
  publishingInSeconds: (sec) => `Publishing in ${sec}s…`,
  deleteThisVersion: "Delete this version",
  confirmDeleteVersion: (label, title) =>
    `Delete only "${label}" from "${title}"? Other versions will stay untouched.`,
  addToPlaylistsOptional: "Add to playlists (optional)",
  publishing: "Publishing…",
  publishStageChecking: "Checking for newer changes…",
  publishStageLoadingFfmpeg: "Preparing audio…",
  publishStageCompressing: (percent, detail) =>
    detail
      ? `Preparing audio ${detail}… ${percent}%`
      : `Preparing audio… ${percent}%`,
  publishStageUploading: "Publishing…",
  publishStageDone: "Published! Updates will appear shortly.",
  publishSuccessBanner: (title) => `Published “${title}”. Students will see the update shortly when online.`,
  publishErrorHint: "Your draft is still saved on this phone. Fix the issue and tap Try again.",
  deleteMuzmur: "Delete",
  deletingMuzmur: "Deleting…",
  confirmDeleteMuzmur: (title) => `Permanently delete “${title}”?\n\nStudents will get this update automatically when online.`,
  deleteSuccessBanner: (title) => `Deleted “${title}”. Updates will appear shortly.`,
  publishReadyNote: "Drafts auto-save on this phone. Tap “Publish” when ready.",
  scanPhoto: "Scan photo",
  pasteFromApp: "Paste text",
  scanPanelTitle: "Scan photo (Amharic & Ge'ez)",
  scanDraftOnlyNote: "Saved as a draft on this phone — nothing is published automatically.",
  scanCameraWarning: "Note: Camera scanning is less reliable and usually needs more manual editing. Use clear, well-lit photos or paste text when available.",
  fullscreenEdit: "Full-screen edit",
  scanTakePhoto: "Camera",
  scanChooseGallery: "Gallery",
  scanAddMoreHint: "Add one or more photos of the lyrics page. Rotate or crop before scanning for better accuracy.",
  scanEmptyHint: "Take a photo or choose photos from your gallery to read Amharic and Ge'ez text on your phone.",
  scanPhotoLabel: (index) => `Photo ${index}`,
  scanRotateLeft: "Rotate left",
  scanRotateRight: "Rotate right",
  scanCropToggle: "Crop",
  scanCropDone: "Done cropping",
  scanCropReset: "Reset crop",
  scanCropHint: "Drag the corners or box to select only the lyrics.",
  scanRemovePhoto: "Remove photo",
  scanRunCurrent: "Read this photo",
  scanRunAll: (count) => `Read all ${count} photos`,
  scanRunning: "Reading…",
  scanStagePreparing: "Preparing photo…",
  scanStageLoadingEngine: "Preparing text scanner…",
  scanStageLoadingLang: "Preparing Amharic & Ge'ez reader…",
  scanStageRecognizing: "Reading Amharic & Ge'ez text…",
  scanConfidence: (pct) => `Accuracy: ~${pct}% — please review`,
  scanTextLabel: "Scanned & editable text",
  scanTextPlaceholder: "Scanned text appears here beside the photo so you can fix any characters before inserting into your draft…",
  scanCombinedBadge: (count) => `${count} photos combined`,
  scanApplyRefrain: "Put in Refrain",
  scanAppendRefrain: "Append to Refrain",
  scanApplyVerse: "Add as Verse",
  scanApplyTranslation: "Put in Translation",
  scanAppliedNotice: "Inserted into draft (saved on phone only).",
  scanClose: "Close scanner",
  scanErrorGeneric: "Could not read this photo. Check your internet connection and try again.",
  pastePanelTitle: "Paste text from another app",
  pastePanelHint: "Copy lyrics from Telegram, WhatsApp, or Notes and paste below. Saved as a draft only.",
  pasteReadClipboard: "Paste from clipboard",
  pasteClipboardBlocked: "Tap inside the box below and choose Paste.",
  pasteTextareaPlaceholder: "Long-press here and tap Paste…",
  pasteApplyAutoFormat: "Put in Refrain & auto-format",
  filterButton: "Filter",
  filterTitle: "Filter songs",
  filterLengthHeading: "Length",
  filterCategoryHeading: "Categories",
  categoryAll: "All",
  categoryWithAudio: "With audio",
  categoryLyricsOnly: "Lyrics only",
  categoryDownloaded: "Downloaded",
  categoryHasTranslation: "Has translation",
  moreActions: "More options",
  openLyrics: "Open lyrics",
  editorToolsTitle: "Editor tools",
  versionDetailsToggle: "Melody, length & version details",
  settingsProfileSub: "Your name & greeting",
  settingsAppearanceSub: "Language, theme, text size",
  settingsDownloadsSub: "Offline audio & storage",
  settingsHelpSub: "Guides, tour & about",
  settingsAdminSub: "Publishing & admin key",
  syncedLyricsBadge: "Synced",
  syncFollowLyrics: "Follow lyrics",
  syncTapLineHint: "Tap any line to jump",
  syncOpenRecorder: "Tap-to-Sync lyrics",
  syncCuesCount: (count) => (count === 1 ? "1 mark" : `${count} marks`),
  syncRecorderTitle: "Tap-to-Sync Lyrics",
  syncRecorderSubtitle: "Play the audio and tap when each line begins.",
  syncTapNext: "Tap next line",
  syncTapRefrain: "Refrain",
  syncInterlude: "Pause",
  syncClearAll: "Clear all",
  confirmClearSync: "Clear all synced timings for this version?",
  syncAllDone: "End of lyrics — tap Refrain or any line to sync again",
  syncNeedAudioAndLyrics: "Add audio and lyrics first to sync them.",
  syncSpacebarHint: "Tip: Press Space while playing to mark each line",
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
  clearFilters: "ዳግም አስጀምር",
  showFilteredCount: (count) => `${count} መዝሙሮችን አሳይ`,
  muzmurCount: (shown, total) =>
    shown === total ? `${total} መዝሙሮች` : `${shown} ከ ${total} መዝሙሮች`,
  loadMore: (remaining) => `ተጨማሪ አሳይ (${remaining} ቀሪ)`,
  shareLyrics: "ግጥሙን አጋራ / ቅዳ",
  shareSync: "የተመሳሰለ ግጥም አጋራ",
  copiedSyncLink: "የማመሳሰያ ሊንክ ተቀድቷል!",
  syncLyricsAction: "ግጥም አመሳስል",
  importSyncTitle: "የተመሳሰለ ግጥም ይቀመጥ?",
  importSyncMessage: (title: string) =>
    `ለ«${title}» የተመሳሰለ ግጥም ተጋርቷል። ወደ መሣሪያዎ ይቀመጥ?`,
  importSyncConfirm: "አስቀምጥ",
  playerMoreOptions: "ተጨማሪ አማራጮች",
  playerLyricsBtn: "ግጥም",
  toggleOn: "በርቷል",
  toggleOff: "ጠፍቷል",
  copiedLyrics: "ተቀድቷል!",
  themeAuto: "ራስ-ሰር",
  themeLight: "ብሩህ",
  themeDark: "ጨለማ",
  themeRose: "ሮዝ",
  themeMidnight: "ሰማያዊ",
  themeLabel: "ገጽታ",
  amharicFontLabel: "የአማርኛ ፊደል",
  fontDefault: "መደበኛ",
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
  volumeLabel: "የድምፅ መጠን",
  mute: "ድምፅ ዝጋ",
  unmute: "ድምፅ ክፈት",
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
  playlistsTabBuiltIn: "የመተግበሪያው",
  playlistsTabMine: "የእኔ ዝርዝሮች",
  playlistsEmptyTitle: "ምንም ዝርዝር የለም",
  playlistsEmptyHint: "ለልምምድ ወይም ለአገልግሎት መዝሙሮችን ለመሰብሰብ ዝርዝር ይፍጠሩ።",
  newPlaylist: "አዲስ ዝርዝር",
  playlistNameLabel: "የዝርዝሩ ስም",
  playlistNamePlaceholder: "ለምሳሌ፡ የእሁድ ልምምድ",
  create: "ፍጠር",
  save: "አስቀምጥ",
  rename: "ስም ቀይር",
  delete: "አጥፋ",
  discardDraftChanges: "ለውጡን ተው",
  deleteDraft: "ረቂቁን አጥፋ",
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
  greetingEyebrow: "ሰላም",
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
  aboutPrivacy: "ስምዎ፣ ተወዳጆችዎ፣ ዝርዝሮችዎ እና ማውረዶችዎ በዚህ ስልክ ላይ ብቻ በሚስጥር ይቀመጣሉ።",
  aboutCredit: "በናትናኤል ባዲጎ የተሠራ",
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
  tabAdd: "ጨምር",
  addTabTitle: "ጨምር እና ረቂቆች",
  addLocalOnlyNote: "ረቂቆች በዚህ ስልክ ላይ ብቻ በራስ-ሰር ይቀመጣሉ። ገና አልታተሙም።",
  newMuzmur: "አዲስ መዝሙር",
  moveIntoVersion: "መዝሙርን እንደ ዓይነት አዛውር",
  draftsHeading: "በዚህ ስልክ ላይ ያሉ ረቂቆች",
  draftsEmptyTitle: "ምንም ረቂቅ የለም",
  draftsEmptyHint: "«አዲስ መዝሙር» ይንኩ ወይም ያለውን መዝሙር ያስተካክሉ። ለውጦች እዚህ በራስ-ሰር ይቀመጣሉ።",
  untitledDraft: "ርዕስ የሌለው ረቂቅ",
  draftKindNew: "አዲስ",
  draftKindEdit: "ማስተካከያ",
  draftKindMerged: "የተዋሃደ",
  draftKindDelete: "ማጥፋት",
  selectDrafts: "ምረጥ",
  selectAll: "ሁሉንም ምረጥ",
  deselectAll: "አጽዳ",
  discardSelected: (n) => (n > 0 ? `አስወግድ (${n})` : "አስወግድ"),
  confirmDiscardSelected: (n) =>
    n === 1
      ? "ይህን ረቂቅ ይሰረዝ? በዚህ ስልክ ላይ ያለው ያልታተመ ለውጥ ይጠፋል።"
      : `የተመረጡትን ${n} ረቂቆች ይሰረዙ? በዚህ ስልክ ላይ ያሉት ያልታተሙ ለውጦች ይጠፋሉ።`,
  publishSelected: (count) => `አትም (${count})`,
  publishBatchSuccessBanner: (count) =>
    `${count} ለውጦች ታትመዋል። ተማሪዎች ኢንተርኔት ሲኖራቸው በቅርቡ ያገኙታል።`,
  deleteQueuedBanner: (title) =>
    `«${title}» በዚህ ስልክ ላይ ተነስቷል። ዝግጁ ሲሆኑ ከረቂቆች ያትሙ።`,
  undoDelete: "ማጥፋቱን መልስ",
  confirmDeleteDraft: (title) => `ረቂቁ «${title}» ይጥፋ?`,
  draftSavedOnPhone: "በዚህ ስልክ ላይ ተቀምጧል",
  draftSaving: "በማስቀመጥ ላይ…",
  editorNewTitle: "አዲስ መዝሙር",
  editorEditTitle: "መዝሙር አስተካክል",
  editMuzmur: "አስተካክል",
  previewAsStudent: "ቅድመ-ዕይታ",
  backToEditor: "ወደ አርታዒ ተመለስ",
  previewBanner: "የተማሪ ቅድመ-ዕይታ",
  fieldTitleLabel: "ርዕስ",
  fieldTitlePlaceholder: "ለምሳሌ፡ በእንተ ማርያም",
  fieldVersionLabel: "የዓይነት ስም",
  fieldVersionLabelPlaceholder: "ለምሳሌ፡ ቁ 1",
  fieldVersionTitleLabel: "የዓይነት ንዑስ ርዕስ",
  fieldVersionTitlePlaceholder: "ዋናውን ርዕስ ለመጠቀም ባዶ ይተዉ",
  fieldMelodyLabel: "ዜማ",
  fieldMelodyPlaceholder: "ለምሳሌ፡ በአርያም ዜማ",
  fieldLengthLabel: "ርዝመት",
  lengthAuto: (resolved, lines) => `ራስ-ሰር (${resolved} · ${lines} መስመር)`,
  fieldRefrainLabel: "አዝማች",
  fieldRefrainPlaceholder: "የአዝማች መስመሮችን ይጻፉ ወይም ይለጥፉ…",
  fieldVerseLabel: (index) => `ቁጥር ${index} (አዝ፡-)`,
  fieldVersePlaceholder: "የቁጥር መስመሮችን ይጻፉ…",
  fieldTranslationLabel: "ትርጉም",
  fieldTranslationPlaceholder: "አማራጭ የአማርኛ ትርጉም…",
  optionalTag: "አማራጭ",
  removeSection: "አውጣ",
  removeVersion: "ዓይነት አውጣ",
  confirmRemoveVersion: (label) => `ዓይነት «${label}» ይውጣ?`,
  splitVersion: "ወደ ራሱ መዝሙር ለይ",
  confirmSplitVersion: (label) => `«${label}» ወደ ራሱ መዝሙር ረቂቅ ይለይ?`,
  manualRefrain: "አዝማች",
  manualVerse: "ቁጥር",
  manualTranslation: "ትርጉም",
  manualAddVersion: "ዓይነት ጨምር",
  lightAutoFormat: "ቀላል ቅርጸት አስተካክል",
  autoFormatDoneTitle: "ቅርጸት ተስተካክሏል",
  autoFormatNoChanges: "አስቀድሞ ንጹህ ነው — ምንም ለውጥ አላስፈለገም።",
  autoFormatTrimmed: (count) => `ትርፍ ክፍተቶች እና ባዶ መስመሮች ጸዱ (${count})`,
  autoFormatRepeats: (count) => `የድግግሞሽ ምልክቶች ተስተካከሉ (${count})`,
  autoFormatAz: (count) => `አዝ ተገኝቶ ቁጥሮች ተለዩ (${count})`,
  autoFormatTranslation: "የትርጉም ክፍል ተለየ",
  undo: "ቀልብስ",
  dismiss: "ዝጋ",
  recordingSection: "ከስልክ ቅጂ",
  chooseAudioFile: "የድምፅ ፋይል ምረጥ",
  recordFromMic: "ድምፅ ቅዳ",
  stopRecording: "መቅዳት አቁም",
  recordingLive: (seconds) => `በመቅዳት ላይ… ${seconds} ሰ`,
  micPermissionError: "የማይክሮፎን ፈቃድ አልተሰጠም። ከስልክዎ የድምፅ ፋይል መምረጥ ይችላሉ።",
  micUnsupportedError: "በዚህ አሳሽ ውስጥ ቀጥታ መቅዳት አይሰራም። ከስልክዎ የድምፅ ፋይል ይምረጡ።",
  removeRecording: "ቅጂ አውጣ",
  existingRecordingTag: "ያለ ድምፅ",
  phoneRecordingTag: "ከስልክ",
  moveSheetTitle: "መዝሙርን እንደ ዓይነት አዛውር",
  moveSheetSubtitle: "ያለውን መዝሙር በሌላ መዝሙር ውስጥ እንደ ዓይነት ያስገቡ። ተወዳጆች እና ዝርዝሮች እንደተጠበቁ ይቆያሉ።",
  moveSourceLabel: "1. የሚዛወረው መዝሙር",
  moveTargetLabel: "2. የሚገባበት መዝሙር",
  moveSearchPlaceholder: "መዝሙሮችን ይፈልጉ…",
  moveVersionLabelInput: "የዓይነት ስም",
  movePreserveNote: "ተወዳጆች እና ዝርዝሮች እንደተጠበቁ ይቆያሉ።",
  moveConfirmButton: "እንደ ዓይነት አዛውር",
  moveSuccessBanner: (source, target) => `«${source}» ወደ «${target}» እንደ ዓይነት ተዛውሯል። ተወዳጆች እና ዝርዝሮች ተጠብቀዋል።`,
  localMovesHeading: "በቅርቡ የተዛወሩ ዓይነቶች",
  undoMove: "መልስ",
  openTarget: "ክፈት",
  moveThisIntoAnother: "ይህን መዝሙር ወደ ሌላ እንደ ዓይነት አዛውር",
  pullExistingAsVersion: "ሌላ መዝሙር ወደዚህ እንደ ዓይነት አስገባ",
  adminSection: "አስተዳዳሪ",
  adminLockedBadge: "ተቆልፏል",
  adminUnlockedBadge: "ተከፍቷል",
  adminIntro: "ከዚህ ስልክ መዝሙሮችን ለመጨመር፣ ለማስተካከል ወይም ለማጥፋት የGitHub fine-grained token ያስገቡ። በዚህ ስልክ ላይ ብቻ ይቀመጣል።",
  adminSetupTitle: "በGitHub ላይ fine-grained token እንዴት እንደሚፈጠር",
  adminStep1: "GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token ይክፈቱ።",
  adminStep2: "ስም እና የማለቂያ ቀን ይስጡት።",
  adminStep3: "በRepository access ስር «Only select repositories» ይምረጡና የዚህን መተግበሪያ ሪፖዚቶሪዎች ይምረጡ።",
  adminStep4: "በPermissions → Repository permissions ስር Contents ን «Read and write» ያድርጉ።",
  adminStep5: "ቶከኑን ይፍጠሩ፣ ይቅዱና ከታች ያስገቡ።",
  adminTokenLabel: "የGitHub fine-grained token",
  adminTokenPlaceholder: "github_pat_…",
  adminRepoLabel: "የGitHub ሪፖዚቶሪ (owner/repo)",
  adminAdvancedOptions: "የተለየ የድምፅ ሪፖዚቶሪ (አማራጭ)",
  adminAudioRepoLabel: "የድምፅ ሪፖዚቶሪ (owner/repo)",
  adminAudioRepoPlaceholder: "ተመሳሳይ ሪፖዚቶሪ ለመጠቀም ባዶ ይተውት",
  adminAudioBaseUrlLabel: "የድምፅ ህዝባዊ አድራሻ (URL)",
  adminAudioBaseUrlPlaceholder: "ለምሳሌ https://owner.github.io/audio-repo/audio/",
  adminVerifyUnlock: "አረጋግጥና ክፈት",
  adminVerifying: "ከGitHub ጋር በማረጋገጥ ላይ…",
  adminConnectedRepo: (repo) => `ከ ${repo} ጋር ተገናኝቷል`,
  adminStorageUsage: (sizeMB) => `የድምፅ ሪፖዚቶሪ መጠን፦ ${sizeMB.toFixed(1)} MB / 1000 MB`,
  adminRemoveKey: "የአስተዳዳሪ ቁልፍ አጥፋ",
  confirmRemoveAdminKey: "በዚህ ስልክ ላይ የተቀመጠው የGitHub ቶከን ይጥፋ? የአስተዳዳሪ መቆጣጠሪያዎች ወዲያውኑ ይደበቃሉ።",
  audioRepoWarning: (sizeMB) => `የድምፅ ማከማቻው ሊሞላ ተቃርቧል (${sizeMB.toFixed(1)} MB ከ1000 MB)። በአስተዳዳሪ ቅንብሮች ውስጥ አዲስ የድምፅ ማከማቻ ያክሉ።`,
  audioStashTitle: "የድምፅ ማከማቻ",
  audioStashHint: "የድምፅ ማከማቻው ሲሞላ ተጨማሪ የGitHub ሪፖዚቶሪዎችን ያክሉ። ሁሉም አስተዳዳሪዎች ይጋሩታል፤ የቆዩ ድምፆችም መጫወታቸውን ይቀጥላሉ።",
  audioStashMainRepo: "ዋና የድምፅ ማከማቻ",
  audioStashActiveBadge: "ንቁ",
  audioStashSetActive: "ለመስቀል ተጠቀም",
  audioStashRemove: "አስወግድ",
  audioStashAddTitle: "የድምፅ ሪፖዚቶሪ አክል",
  audioStashAddBtn: "አክልና ተጠቀም",
  audioStashAdding: "በማረጋገጥና በማስቀመጥ ላይ…",
  audioStashSaving: "በማስቀመጥ ላይ…",
  audioStashNoAccess: "ቶከኑ ፈቃድ የለውም",
  audioStashSizeLabel: (sizeMB) => `${sizeMB.toFixed(1)} MB / 1000 MB`,
  confirmRemoveAudioStash: (repo) => `${repo} ከድምፅ ማከማቻ ዝርዝር ይወገድ?\n\nበዚያ ሪፖዚቶሪ ውስጥ ያሉ የቆዩ ድምፆች መጫወታቸውን ይቀጥላሉ፤ አዳዲስ ድምፆች ብቻ ወደዚያ አይሰቀሉም።`,
  publishToGitHub: "አትም",
  saveDraftBtn: "ረቂቅ አስቀምጥ",
  publishingInSeconds: (sec) => `በ${sec} ሰከንድ ውስጥ ይታተማል…`,
  deleteThisVersion: "ይህን ቅጂ ብቻ ሰርዝ",
  confirmDeleteVersion: (label, title) =>
    `ከ"${title}" ውስጥ "${label}" ብቻ ይሰረዝ? ሌሎች ቅጂዎች እንደተጠበቁ ይቆያሉ።`,
  addToPlaylistsOptional: "ወደ ዝርዝር ጨምር (አማራጭ)",
  publishing: "በማተም ላይ…",
  publishStageChecking: "አዳዲስ ለውጦችን በማረጋገጥ ላይ…",
  publishStageLoadingFfmpeg: "ድምፅ በማዘጋጀት ላይ…",
  publishStageCompressing: (percent, detail) =>
    detail
      ? `ድምፅ ${detail} በማዘጋጀት ላይ… ${percent}%`
      : `ድምፅ በማዘጋጀት ላይ… ${percent}%`,
  publishStageUploading: "በማተም ላይ…",
  publishStageDone: "ታትሟል! ለውጡ በቅርቡ ይታያል።",
  publishSuccessBanner: (title) => `«${title}» ታትሟል። ተማሪዎች ኢንተርኔት ሲኖራቸው በቅርቡ ያገኙታል።`,
  publishErrorHint: "ረቂቅዎ በዚህ ስልክ ላይ ተቀምጧል። ችግሩን አስተካክለው እንደገና ይሞክሩ።",
  deleteMuzmur: "አጥፋ",
  deletingMuzmur: "በማጥፋት ላይ…",
  confirmDeleteMuzmur: (title) => `«${title}» በቋሚነት ይጥፋ?\n\nተማሪዎች ኢንተርኔት ሲኖራቸው ለውጡን በራስ-ሰር ያገኛሉ።`,
  deleteSuccessBanner: (title) => `«${title}» ጠፍቷል። ለውጡ በቅርቡ ይታያል።`,
  publishReadyNote: "ረቂቆች በዚህ ስልክ ላይ በራስ-ሰር ይቀመጣሉ። ዝግጁ ሲሆኑ «አትም» ይጫኑ።",
  scanPhoto: "ፎቶ ስካን",
  pasteFromApp: "ጽሑፍ ለጥፍ",
  scanPanelTitle: "ፎቶ ስካን (አማርኛ እና ግዕዝ)",
  scanDraftOnlyNote: "ውጤቱ በዚህ ስልክ ላይ እንደ ረቂቅ ብቻ ይቀመጣል — በራስ-ሰር አይታተምም።",
  scanCameraWarning: "ማሳሰቢያ፦ በካሜራ መቃኘት አስተማማኝነቱ አነስተኛ ሲሆን ብዙ የእጅ ማስተካከያ ያስፈልገዋል። ግልጽ ብርሃን ያለው ፎቶ ይጠቀሙ ወይም ከቻሉ ጽሑፉን ይለጥፉ።",
  fullscreenEdit: "ሙሉ ስክሪን አርትዕ",
  scanTakePhoto: "ካሜራ",
  scanChooseGallery: "ጋለሪ",
  scanAddMoreHint: "አንድ ወይም ከዚያ በላይ የግጥም ፎቶዎችን ያክሉ። ለተሻለ ውጤት ከማንበብዎ በፊት ያዙሩ ወይም ይቁረጡ።",
  scanEmptyHint: "በስልክዎ ላይ አማርኛ እና ግዕዝ ጽሑፍ ለማንበብ ፎቶ ያንሱ ወይም ከጋለሪ ይምረጡ።",
  scanPhotoLabel: (index) => `ፎቶ ${index}`,
  scanRotateLeft: "ወደ ግራ አዙር",
  scanRotateRight: "ወደ ቀኝ አዙር",
  scanCropToggle: "ቁረጥ",
  scanCropDone: "መቁረጥ ተጠናቀቀ",
  scanCropReset: "መቁረጥ መልስ",
  scanCropHint: "ግጥሙን ብቻ ለመምረጥ ጠርዞቹን ይጎትቱ።",
  scanRemovePhoto: "ፎቶ አውጣ",
  scanRunCurrent: "ይህን ፎቶ አንብብ",
  scanRunAll: (count) => `ሁሉንም ${count} ፎቶዎች አንብብ`,
  scanRunning: "በማንበብ ላይ…",
  scanStagePreparing: "ፎቶ በማዘጋጀት ላይ…",
  scanStageLoadingEngine: "የጽሑፍ መቃኛ በማዘጋጀት ላይ…",
  scanStageLoadingLang: "የአማርኛ እና ግዕዝ አንባቢ በማዘጋጀት ላይ…",
  scanStageRecognizing: "የአማርኛ እና ግዕዝ ጽሑፍ በማንበብ ላይ…",
  scanConfidence: (pct) => `ትክክለኛነት፦ ~${pct}% — እባክዎ ያረጋግጡ`,
  scanTextLabel: "የተነበበ እና የሚስተካከል ጽሑፍ",
  scanTextPlaceholder: "የተነበበው ጽሑፍ ከፎቶው ጎን እዚህ ይታያል፤ ወደ ረቂቅ ከማስገባትዎ በፊት ፊደላትን ማስተካከል ይችላሉ…",
  scanCombinedBadge: (count) => `${count} ፎቶዎች ተጣምረዋል`,
  scanApplyRefrain: "ወደ አዝማች አስገባ",
  scanAppendRefrain: "በአዝማች ላይ ጨምር",
  scanApplyVerse: "እንደ ቁጥር ጨምር",
  scanApplyTranslation: "ወደ ትርጉም አስገባ",
  scanAppliedNotice: "ወደ ረቂቅ ገብቷል (በስልክ ላይ ብቻ ተቀምጧል)።",
  scanClose: "ስካነር ዝጋ",
  scanErrorGeneric: "ይህን ፎቶ ማንበብ አልተቻለም። ኢንተርኔትዎን ያረጋግጡና እንደገና ይሞክሩ።",
  pastePanelTitle: "ከሌላ መተግበሪያ የተቀዳ ጽሑፍ ለጥፍ",
  pastePanelHint: "ከTelegram፣ WhatsApp ወይም Notes የቀዱትን ግጥም ከታች ይለጥፉ። እንደ ረቂቅ ብቻ ይቀመጣል።",
  pasteReadClipboard: "ከቅንጥብ ሰሌዳ ለጥፍ",
  pasteClipboardBlocked: "ከታች ባለው ሳጥን ውስጥ ነክተው «Paste / ለጥፍ» ይምረጡ።",
  pasteTextareaPlaceholder: "እዚህ ተጭነው ይያዙና «ለጥፍ» ይንኩ…",
  pasteApplyAutoFormat: "ወደ አዝማች አስገባና ቅርጸት አስተካክል",
  filterButton: "ማጣሪያ",
  filterTitle: "መዝሙሮችን አጣራ",
  filterLengthHeading: "ርዝመት",
  filterCategoryHeading: "ምድቦች",
  categoryAll: "ሁሉም",
  categoryWithAudio: "ድምፅ ያለው",
  categoryLyricsOnly: "ግጥም ብቻ",
  categoryDownloaded: "የወረደ",
  categoryHasTranslation: "ትርጉም ያለው",
  moreActions: "ተጨማሪ አማራጮች",
  openLyrics: "ግጥም ክፈት",
  editorToolsTitle: "የአርታዒ መሣሪያዎች",
  versionDetailsToggle: "ዜማ፣ ርዝመት እና የቅጂ ዝርዝር",
  settingsProfileSub: "ስምዎ እና ሰላምታ",
  settingsAppearanceSub: "ቋንቋ፣ ገጽታ፣ የጽሑፍ መጠን",
  settingsDownloadsSub: "ከመስመር ውጭ ድምፅ እና ማከማቻ",
  settingsHelpSub: "መመሪያ፣ ጉብኝት እና ስለ መተግበሪያው",
  settingsAdminSub: "ማተም እና የአስተዳዳሪ ቁልፍ",
  syncedLyricsBadge: "የተመሳሰለ",
  syncFollowLyrics: "ወደ አሁኑ መስመር",
  syncTapLineHint: "ለመዝለል መስመሩን ይንኩ",
  syncOpenRecorder: "ግጥም ከድምፅ ጋር አመሳስል",
  syncCuesCount: (count) => `${count} ምልክቶች`,
  syncRecorderTitle: "ግጥም ከድምፅ ጋር ማመሳሰል",
  syncRecorderSubtitle: "ድምፁን ያጫውቱና እያንዳንዱ መስመር ሲጀምር ይንኩ።",
  syncTapNext: "ቀጣዩን መስመር ምልክት አድርግ",
  syncTapRefrain: "አዝማች",
  syncInterlude: "ዕረፍት",
  syncClearAll: "ሁሉንም አጽዳ",
  confirmClearSync: "ለዚህ ቅጂ የተቀመጡትን የማመሳሰያ ምልክቶች በሙሉ ይሰረዙ?",
  syncAllDone: "የግጥሙ መጨረሻ — አዝማች ወይም ሌላ መስመር ይምረጡ",
  syncNeedAudioAndLyrics: "ለማመሳሰል መጀመሪያ ድምፅ እና ግጥም ያስገቡ።",
  syncSpacebarHint: "ምክር፦ ሲጫወት Space በመጫን ምልክት ማድረግ ይችላሉ",
};

export const translations: Record<Language, Strings> = { en, am };
