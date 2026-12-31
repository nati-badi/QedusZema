import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type {
  AmharicFont,
  Catalog,
  CategoryFilter,
  Language,
  LengthFilter,
  Muzmur,
  MuzmurDraft,
  MuzmurVersion,
  PlayerTrack,
  Playlist,
  PublishProgress,
  TabId,
  ThemeMode,
} from "./types";
import { translations } from "./i18n";
import {
  buildVersionSearchableText,
  ethiopicToLatin,
  findHighlightRanges,
  isLatinQuery,
  normalizeAmharicForSearch,
  normalizeLatinPhonetic,
  sortMuzmursAmharic,
  toFuzzyLatinPhonetic,
} from "./utils/amharic";
import {
  findVersionById,
  getVersions,
  muzmurMatchesLength,
  normalizeCatalogMuzmurs,
  toPlayerTrack,
} from "./utils/muzmur";
import {
  getCachedCatalog,
  requestPersistentStorage,
  saveCachedCatalog,
} from "./utils/db";
import {
  createBlankDraft,
  muzmurToDeleteDraft,
  muzmurToDraft,
} from "./utils/autoFormat";
import { applyLocalDrafts, applyLocalVersionMoves } from "./utils/versionMove";
import { TopBar } from "./components/TopBar";
import { BottomNav } from "./components/BottomNav";
import { MuzmurList, type MuzmurListItem } from "./components/MuzmurList";
import { LyricsView } from "./components/LyricsView";
import { FavoritesView } from "./components/FavoritesView";
import { PlaylistsView } from "./components/PlaylistsView";
import { SettingsView, type SettingsSectionId } from "./components/SettingsView";
import { AddView } from "./components/AddView";
import { MuzmurEditor } from "./components/MuzmurEditor";
import { MoveVersionSheet } from "./components/MoveVersionSheet";
import { ConfirmDialogHost, confirmAction } from "./components/ConfirmDialog";
import { decodeSyncPayload } from "./utils/syncShare";
import {
  AddToPlaylistSheet,
  type PlaylistSheetTarget,
} from "./components/AddToPlaylistSheet";
import { MorphPlayer } from "./components/MorphPlayer";
import { usePlayer } from "./hooks/usePlayer";
import { useDownloads } from "./hooks/useDownloads";
import { useUserData } from "./hooks/useUserData";
import { useDrafts } from "./hooks/useDrafts";
import { useAdmin } from "./hooks/useAdmin";
import { useBackButton } from "./hooks/useBackButton";
import { usePullToRefresh } from "./hooks/usePullToRefresh";
import { haptic } from "./utils/haptics";
import {
  publishDraftsBatchToGitHub,
  publishDraftToGitHub,
} from "./utils/githubPublish";

const STORAGE_THEME = "qz_theme";
const STORAGE_AM_FONT = "qz_am_font";
const STORAGE_LANG = "qz_lang";
const STORAGE_FONT_SIZE = "qz_font_size";
const STORAGE_RECENT_MUZMURS = "qz_recent_muzmurs";
const STORAGE_RECENT_SEARCHES = "qz_recent_searches";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function readStoredStringList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
    }
  } catch {
    // Ignore
  }
  return [];
}

interface SelectedRoute {
  id: string;
  versionId: string | null;
}

function parseMuzmurHash(hash: string): SelectedRoute | null {
  const match = hash.match(/^#\/muzmur\/([^/]+)(?:\/(.+))?$/);
  if (!match) return null;
  return {
    id: decodeURIComponent(match[1]),
    versionId: match[2] ? decodeURIComponent(match[2]) : null,
  };
}

function buildMuzmurHash(muzmur: Muzmur, versionId?: string | null): string {
  const versions = getVersions(muzmur);
  if (versionId && versions.length > 1) {
    return `#/muzmur/${encodeURIComponent(muzmur.id)}/${encodeURIComponent(versionId)}`;
  }
  return `#/muzmur/${encodeURIComponent(muzmur.id)}`;
}

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const val = localStorage.getItem(key) as T | null;
    if (val && allowed.includes(val)) return val;
  } catch {
    // Ignore storage errors
  }
  return fallback;
}

function readStoredFontSize(): number {
  try {
    const raw = localStorage.getItem(STORAGE_FONT_SIZE);
    const num = raw ? Number(raw) : NaN;
    if (Number.isFinite(num) && num >= 15 && num <= 28) return num;
  } catch {
    // Ignore
  }
  return 19;
}

function shouldIgnoreTabSwipeTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  if (
    target.closest(
      '.mini-player, .alpha-rail, input, textarea, select, [role="slider"], [contenteditable="true"], [role="dialog"], .action-sheet, .modal-backdrop'
    )
  ) {
    return true;
  }
  let el: Element | null = target;
  while (el && el !== document.body) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const style = window.getComputedStyle(el);
      if (style.overflowX === "auto" || style.overflowX === "scroll") {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

export function App() {
  const [language, setLanguage] = useState<Language>(() =>
    readStored(STORAGE_LANG, ["en", "am"] as const, "en")
  );
  const [theme, setTheme] = useState<ThemeMode>(() =>
    readStored(
      STORAGE_THEME,
      ["auto", "light", "dark", "rose", "midnight"] as const,
      "auto"
    )
  );
  const [amharicFont, setAmharicFont] = useState<AmharicFont>(() =>
    readStored(
      STORAGE_AM_FONT,
      ["default", "balderasu", "nokia", "chiret"] as const,
      "default"
    )
  );
  const [fontSize, setFontSize] = useState<number>(readStoredFontSize);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const [rawMuzmurs, setRawMuzmurs] = useState<Muzmur[]>([]);
  const [builtInPlaylists, setBuiltInPlaylists] = useState<Playlist[]>([]);
  const [builtInChanges, setBuiltInChanges] = useState<
    Record<string, { added: string[]; removed: string[] }>
  >(() => {
    try {
      const raw = localStorage.getItem("qz_builtin_playlist_changes");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return parsed as Record<string, { added: string[]; removed: string[] }>;
        }
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>("playlists");
  const [searchQuery, setSearchQuery] = useState("");
  const [recentMuzmurIds, setRecentMuzmurIds] = useState<string[]>(() =>
    readStoredStringList(STORAGE_RECENT_MUZMURS)
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readStoredStringList(STORAGE_RECENT_SEARCHES)
  );
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [lengthFilter, setLengthFilter] = useState<LengthFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [settingsSection, setSettingsSection] =
    useState<SettingsSectionId | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null
  );
  const [selectedRoute, setSelectedRoute] = useState<SelectedRoute | null>(() =>
    parseMuzmurHash(window.location.hash)
  );
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playlistSheetTarget, setPlaylistSheetTarget] =
    useState<PlaylistSheetTarget | null>(null);
  const [editingDraft, setEditingDraft] = useState<MuzmurDraft | null>(null);
  const [editingInitialVersionId, setEditingInitialVersionId] = useState<string | null>(null);
  const [moveSheetState, setMoveSheetState] = useState<{
    open: boolean;
    sourceId?: string | null;
    targetId?: string | null;
  }>({ open: false });
  const [moveNotice, setMoveNotice] = useState<string | null>(null);
  const [deletingMuzmur, setDeletingMuzmur] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [tabSwipeDir, setTabSwipeDir] = useState<"left" | "right" | null>(null);
  const lastCatalogCheckRef = useRef<number>(0);
  const tabTouchStartRef = useRef<{
    x: number;
    y: number;
    time: number;
  } | null>(null);
  const tabScrollRef = useRef<Partial<Record<TabId, number>>>({});
  const lyricsReturnScrollRef = useRef<number | null>(null);
  const playlistReturnScrollRef = useRef<number | null>(null);
  const prevHadLyricsRef = useRef(false);
  const prevPlaylistIdRef = useRef<string | null>(null);

  const t = translations[language];
  const draftsState = useDrafts();
  const admin = useAdmin(isOnline);

  // Immediately hide all admin screens if the admin key is removed
  useEffect(() => {
    if (admin.ready && !admin.isAdmin) {
      if (activeTab === "add") setActiveTab("muzmurs");
      if (editingDraft) setEditingDraft(null);
      if (moveSheetState.open) setMoveSheetState({ open: false });
    }
  }, [admin.ready, admin.isAdmin, activeTab, editingDraft, moveSheetState.open]);

  // Drop stale local version moves once the live catalog no longer has their source/target
  useEffect(() => {
    if (!draftsState.ready || rawMuzmurs.length === 0 || draftsState.localMoves.length === 0) {
      return;
    }
    const validIds = new Set(rawMuzmurs.map((m) => m.id));
    draftsState.pruneStaleMoves(validIds);
  }, [draftsState.ready, rawMuzmurs, draftsState.localMoves.length, draftsState.pruneStaleMoves]);

  const userData = useUserData();

  const muzmurs = useMemo(() => {
    const withMoves = applyLocalVersionMoves(rawMuzmurs, draftsState.localMoves);
    const withDrafts = admin.isAdmin
      ? applyLocalDrafts(withMoves, draftsState.drafts)
      : withMoves;
    const syncKeys = Object.keys(userData.userSyncedLyrics);
    const withUserSync =
      syncKeys.length === 0
        ? withDrafts
        : withDrafts.map((m) => {
            const hasTopMatch = userData.userSyncedLyrics[m.id];
            const hasVersionMatch = m.versions?.some(
              (v) => userData.userSyncedLyrics[v.id]
            );
            if (!hasTopMatch && !hasVersionMatch) return m;
            return {
              ...m,
              syncedLyrics: hasTopMatch ?? m.syncedLyrics,
              versions: m.versions?.map((v) =>
                userData.userSyncedLyrics[v.id]
                  ? { ...v, syncedLyrics: userData.userSyncedLyrics[v.id] }
                  : v
              ),
            };
          });
    return sortMuzmursAmharic(withUserSync);
  }, [rawMuzmurs, draftsState.localMoves, draftsState.drafts, admin.isAdmin, userData.userSyncedLyrics]);

  const player = usePlayer(muzmurs, t.appName);
  const downloads = useDownloads(muzmurs, isOnline);

  // Request persistent storage so the browser keeps cached audio & data
  useEffect(() => {
    void requestPersistentStorage();
  }, []);

  // Capture Android/Desktop PWA install prompt
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const handleInstallApp = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  }, [installPrompt]);

  const recentMuzmurs = useMemo(() => {
    if (recentMuzmurIds.length === 0 || muzmurs.length === 0) return [];
    const byId = new Map(muzmurs.map((m) => [m.id, m]));
    const list: Muzmur[] = [];
    for (const id of recentMuzmurIds) {
      const m = byId.get(id);
      if (m) list.push(m);
    }
    return list;
  }, [muzmurs, recentMuzmurIds]);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(STORAGE_RECENT_SEARCHES);
    } catch {
      // Ignore
    }
  }, []);

  // Track online / offline state
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Apply theme to document root & meta theme-color
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {
      // Ignore
    }

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved =
        theme === "auto" ? (media.matches ? "dark" : "light") : theme;
      document.documentElement.setAttribute("data-theme", resolved);
      document.documentElement.style.colorScheme =
        resolved === "dark" || resolved === "midnight" ? "dark" : "light";
      const themeHex =
        resolved === "dark"
          ? "#121110"
          : resolved === "midnight"
          ? "#0D131D"
          : resolved === "rose"
          ? "#FDF5F7"
          : "#F7F4EE";
      document.documentElement.style.backgroundColor = themeHex;
      document.body.style.backgroundColor = themeHex;
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement("meta");
        meta.setAttribute("name", "theme-color");
        document.head.appendChild(meta);
      }
      meta.removeAttribute("media");
      meta.setAttribute("content", themeHex);
    };

    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  // Persist language & update html lang attribute
  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(STORAGE_LANG, language);
    } catch {
      // Ignore
    }
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.amFont = amharicFont;
    try {
      localStorage.setItem(STORAGE_AM_FONT, amharicFont);
    } catch {
      // Ignore
    }
  }, [amharicFont]);

  // Persist lyrics font size
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FONT_SIZE, String(fontSize));
    } catch {
      // Ignore
    }
  }, [fontSize]);

  // Persist & apply reduce transparency setting
  // Sync external hash navigation (e.g. pasting a shared #/muzmur/... URL)
  useEffect(() => {
    const onHashChange = () => {
      const next = parseMuzmurHash(window.location.hash);
      setSelectedRoute((prev) => {
        if (!prev && !next) return prev;
        if (prev && next && prev.id === next.id && prev.versionId === next.versionId) {
          return prev;
        }
        return next;
      });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  const loadCatalog = useCallback(async (quiet = false) => {
    let hasCached = false;
    if (!quiet) {
      setLoading(true);
      setError(false);
      const cached = await getCachedCatalog();
      if (cached && Array.isArray(cached.muzmurs) && cached.muzmurs.length > 0) {
        setRawMuzmurs(sortMuzmursAmharic(normalizeCatalogMuzmurs(cached.muzmurs)));
        setBuiltInPlaylists(cached.playlists ?? []);
        setLoading(false);
        hasCached = true;
      }
    }

    try {
      const res = await fetch(`${import.meta.env.BASE_URL}catalog.json`, {
        cache: "no-cache",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: Catalog = await res.json();
      lastCatalogCheckRef.current = Date.now();
      setRawMuzmurs(sortMuzmursAmharic(normalizeCatalogMuzmurs(data.muzmurs ?? [])));
      setBuiltInPlaylists(data.playlists ?? []);
      setError(false);
      void saveCachedCatalog(data);
    } catch {
      if (!hasCached && !quiet) {
        setError(true);
      }
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog(false);
  }, [loadCatalog]);

  // Quietly check for catalog updates whenever the device comes back online
  useEffect(() => {
    if (isOnline && muzmurs.length > 0) {
      void loadCatalog(true);
    }
  }, [isOnline, loadCatalog]);

  // Also quietly check for catalog updates when students return to the app while online
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (!navigator.onLine) return;
      if (Date.now() - lastCatalogCheckRef.current < 30_000) return;
      void loadCatalog(true);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, [loadCatalog]);

  const showBanner = useCallback((msg: string, durationMs = 6000) => {
    setMoveNotice(msg);
    window.setTimeout(() => {
      setMoveNotice((prev) => (prev === msg ? null : prev));
    }, durationMs);
  }, []);

  const schedulePostPublishRefresh = useCallback(() => {
    // GitHub Actions rebuilds catalog.json and deploys Pages in ~30-90s
    for (const delay of [35_000, 70_000, 110_000]) {
      window.setTimeout(() => {
        if (navigator.onLine) {
          void loadCatalog(true);
        }
      }, delay);
    }
  }, [loadCatalog]);

  const handlePublishDraft = useCallback(
    async (draft: MuzmurDraft, onProgress: (p: PublishProgress) => void) => {
      if (!admin.config) {
        throw new Error("Admin is locked. Unlock Admin in Settings first.");
      }

      const result = await publishDraftToGitHub({
        config: admin.config,
        draft,
        loadAudioBlob: draftsState.loadDraftAudioBlob,
        onProgress,
      });

      admin.setAudioRepoSize(result.audioRepoSizeMB);

      // Add to any selected playlists on publish
      const publishedMuzmurId = draft.sourceMuzmurId ?? result.assignedIds[0];
      if (publishedMuzmurId && draft.targetPlaylistIds && draft.targetPlaylistIds.length > 0) {
        for (const plId of draft.targetPlaylistIds) {
          const pl = userData.playlists.find((p) => p.id === plId);
          if (pl && !pl.muzmurIds.includes(publishedMuzmurId)) {
            userData.toggleMuzmurInPlaylist(plId, publishedMuzmurId);
          }
        }
      }

      // Remove published draft & any merged local moves for this target
      await draftsState.deleteDraft(draft.id);
      if (draft.sourceMuzmurId) {
        await draftsState.clearMovesForTarget(draft.sourceMuzmurId);
      }

      setEditingDraft(null);
      setActiveTab("muzmurs");
      if (selectedRoute) {
        setSelectedRoute(null);
      }

      showBanner(t.publishSuccessBanner(draft.title.trim()));
      schedulePostPublishRefresh();
    },
    [
      admin,
      draftsState,
      selectedRoute,
      showBanner,
      t,
      schedulePostPublishRefresh,
    ]
  );

  const handlePublishDraftsBatch = useCallback(
    async (
      draftsToPublish: MuzmurDraft[],
      onProgress: (p: PublishProgress) => void
    ) => {
      if (!admin.config) {
        throw new Error("Admin is locked. Unlock Admin in Settings first.");
      }

      const result = await publishDraftsBatchToGitHub({
        config: admin.config,
        drafts: draftsToPublish,
        loadAudioBlob: draftsState.loadDraftAudioBlob,
        onProgress,
      });

      admin.setAudioRepoSize(result.audioRepoSizeMB);

      // Remove published drafts & any merged local moves for their targets
      const deletedIds = new Set<string>();
      for (const d of draftsToPublish) {
        await draftsState.deleteDraft(d.id);
        if (d.sourceMuzmurId) {
          await draftsState.clearMovesForTarget(d.sourceMuzmurId);
          if (d.kind === "delete") deletedIds.add(d.sourceMuzmurId);
        }
      }

      if (deletedIds.size > 0) {
        setRawMuzmurs((prev) => prev.filter((item) => !deletedIds.has(item.id)));
      }

      if (draftsToPublish.length === 1) {
        const single = draftsToPublish[0];
        showBanner(
          single.kind === "delete"
            ? t.deleteSuccessBanner(single.title.trim())
            : t.publishSuccessBanner(single.title.trim())
        );
      } else {
        showBanner(t.publishBatchSuccessBanner(draftsToPublish.length));
      }

      schedulePostPublishRefresh();
    },
    [admin, draftsState, showBanner, t, schedulePostPublishRefresh]
  );

  const handleDeleteMuzmur = useCallback(
    async (m: Muzmur) => {
      if (!admin.isAdmin || deletingMuzmur) return;
      setDeleteError(null);
      setDeletingMuzmur(true);
      try {
        // If this is a local-only "new" draft, just remove the draft directly
        const localNewDraft = draftsState.drafts.find(
          (d) => d.kind === "new" && d.id === m.id
        );
        if (localNewDraft) {
          await draftsState.deleteDraft(localNewDraft.id);
        } else {
          // Remove any pending edit draft for this song and queue a local delete draft
          const existingEdit = draftsState.drafts.find(
            (d) => d.kind === "edit" && d.sourceMuzmurId === m.id
          );
          if (existingEdit) {
            await draftsState.deleteDraft(existingEdit.id);
          }
          const rawTarget =
            rawMuzmurs.find((item) => item.id === m.id) ?? m;
          const deleteDraft = muzmurToDeleteDraft(rawTarget);
          await draftsState.saveDraft(deleteDraft);
        }

        setSelectedRoute(null);
        showBanner(t.deleteQueuedBanner(m.title));
      } catch (err) {
        setDeleteError(
          err instanceof Error ? err.message : "Could not delete song."
        );
      } finally {
        setDeletingMuzmur(false);
      }
    },
    [admin.isAdmin, deletingMuzmur, draftsState, rawMuzmurs, showBanner, t]
  );

  // Auto-download audio on first play when online
  const handlePlayVersion = useCallback(
    (m: Muzmur, v: MuzmurVersion) => {
      const track = toPlayerTrack(m, v);
      if (!track) return;
      player.playTrack(track);
      const dlItem = { id: v.id, audio: v.audio };
      if (isOnline && v.audio && !downloads.isDownloaded(dlItem)) {
        void downloads.downloadItem(dlItem);
      }
    },
    [player, isOnline, downloads]
  );

  const handlePlayAll = useCallback(
    (tracks: PlayerTrack[], options?: { shuffle?: boolean }) => {
      if (tracks.length === 0) return;
      player.playQueue(tracks, undefined, options);
      const first = tracks[0];
      const dlItem = { id: first.versionId, audio: first.audio };
      if (isOnline && !downloads.isDownloaded(dlItem)) {
        void downloads.downloadItem(dlItem);
      }
    },
    [player, isOnline, downloads]
  );

  const isMuzmurFavorite = useCallback(
    (m: Muzmur) => {
      if (userData.isFavorite(m.id)) return true;
      return getVersions(m).some((v) => userData.isFavorite(v.id));
    },
    [userData]
  );

  const toggleMuzmurFavorite = useCallback(
    (m: Muzmur) => {
      haptic("success");
      const relatedIds = getVersions(m)
        .map((v) => v.id)
        .filter((id) => id !== m.id);
      userData.toggleFavorite(m.id, relatedIds);
    },
    [userData]
  );

  const favoriteMuzmurs = useMemo(() => {
    const byId = new Map(muzmurs.map((m) => [m.id, m]));
    const seen = new Set<string>();
    const list: Muzmur[] = [];
    for (const id of userData.favoriteIds) {
      const direct = byId.get(id);
      const resolved = direct ?? findVersionById(muzmurs, id)?.muzmur ?? null;
      if (resolved && !seen.has(resolved.id)) {
        seen.add(resolved.id);
        list.push(resolved);
      }
    }
    return list;
  }, [muzmurs, userData.favoriteIds]);

  // Precompute normalized search strings (Ethiopic + Latin phonetic) per version once when catalog loads
  const versionSearchIndex = useMemo(() => {
    const map = new Map<
      string,
      {
        version: MuzmurVersion;
        haystack: string;
        latinHaystack: string;
        fuzzyLatinHaystack: string;
      }[]
    >();
    for (const m of muzmurs) {
      map.set(
        m.id,
        getVersions(m).map((v) => {
          const haystack = buildVersionSearchableText(m.title, v);
          const latinHaystack = ethiopicToLatin(haystack);
          const fuzzyLatinHaystack = toFuzzyLatinPhonetic(latinHaystack);
          return {
            version: v,
            haystack,
            latinHaystack,
            fuzzyLatinHaystack,
          };
        })
      );
    }
    return map;
  }, [muzmurs]);

  const filteredItems = useMemo<MuzmurListItem[]>(() => {
    const trimmedQuery = searchQuery.trim();
    const latinMode = isLatinQuery(trimmedQuery);
    const normalizedQuery = normalizeAmharicForSearch(trimmedQuery);
    const latinQuery = latinMode ? normalizeLatinPhonetic(trimmedQuery) : "";
    const fuzzyLatinQuery =
      latinMode && latinQuery.length >= 3
        ? toFuzzyLatinPhonetic(latinQuery)
        : "";
    const hasQuery = latinMode ? Boolean(latinQuery) : Boolean(normalizedQuery);
    const items: MuzmurListItem[] = [];

    for (const m of muzmurs) {
      if (!muzmurMatchesLength(m, lengthFilter)) continue;

      const versions = getVersions(m);
      if (categoryFilter === "with-audio") {
        if (!versions.some((v) => Boolean(v.audio))) continue;
      } else if (categoryFilter === "lyrics-only") {
        if (versions.some((v) => Boolean(v.audio))) continue;
      } else if (categoryFilter === "downloaded") {
        if (!versions.some((v) => downloads.isDownloaded({ id: v.id, audio: v.audio }))) {
          continue;
        }
      } else if (categoryFilter === "has-translation") {
        if (!versions.some((v) => Boolean(v.translation && v.translation.length > 0))) {
          continue;
        }
      }

      if (!hasQuery) {
        if (lengthFilter !== "all") {
          const matchingVersion = versions.find(
            (v) => v.length === lengthFilter
          );
          items.push({
            muzmur: m,
            matchedVersionId: matchingVersion?.id,
            previewLine: matchingVersion?.refrain[0],
          });
        } else {
          items.push({ muzmur: m });
        }
        continue;
      }

      const entries = versionSearchIndex.get(m.id) ?? [];
      const matches = entries.filter((e) => {
        if (latinMode) {
          if (e.latinHaystack.includes(latinQuery)) return true;
          if (fuzzyLatinQuery && e.fuzzyLatinHaystack.includes(fuzzyLatinQuery)) {
            return true;
          }
          return false;
        }
        return e.haystack.includes(normalizedQuery);
      });
      if (matches.length === 0) continue;

      const best =
        (lengthFilter !== "all"
          ? matches.find((e) => e.version.length === lengthFilter)
          : null) ?? matches[0];

      // Pick the first lyric/translation line that matches the query so users see context
      const candidateLines = [
        ...best.version.refrain,
        ...best.version.verses.flat(),
        ...(best.version.translation ?? []),
      ];
      const matchedLine =
        candidateLines.find(
          (line) => findHighlightRanges(line, trimmedQuery).length > 0
        ) ?? best.version.refrain[0];

      items.push({
        muzmur: m,
        matchedVersionId: best.version.id,
        previewLine: matchedLine,
      });
    }

    return items;
  }, [muzmurs, versionSearchIndex, searchQuery, lengthFilter, categoryFilter, downloads]);

  const resolvedSelection = useMemo(() => {
    if (!selectedRoute) return null;
    const direct = muzmurs.find((m) => m.id === selectedRoute.id);
    if (direct) {
      const versions = getVersions(direct);
      const validVersion = selectedRoute.versionId
        ? versions.find((v) => v.id === selectedRoute.versionId) ?? versions[0]
        : versions[0];
      return { muzmur: direct, versionId: validVersion.id };
    }
    // Backwards compatibility: if an old link pointed to a version ID that is now inside a group
    const byVersion = findVersionById(muzmurs, selectedRoute.id);
    if (byVersion) {
      return { muzmur: byVersion.muzmur, versionId: byVersion.version.id };
    }
    return null;
  }, [muzmurs, selectedRoute]);

  const handledImportSyncRef = useRef(false);
  useEffect(() => {
    if (handledImportSyncRef.current || !userData.ready || muzmurs.length === 0) return;
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("importSync");
    if (!raw) return;
    handledImportSyncRef.current = true;

    // Clean the URL so refreshing doesn't re-prompt
    params.delete("importSync");
    const nextSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${window.location.hash}`;
    window.history.replaceState(null, "", cleanUrl);

    const payload = decodeSyncPayload(raw);
    if (!payload) return;
    const found = muzmurs.find((m) => m.id === payload.muzmurId);
    if (!found) return;

    void (async () => {
      const ok = await confirmAction({
        title: t.importSyncTitle,
        message: t.importSyncMessage(found.title),
        confirmLabel: t.importSyncConfirm,
        cancelLabel: t.cancel,
      });
      if (!ok) return;
      userData.saveUserSyncedLyrics(payload.versionId, payload.cues);
      openMuzmur(found, payload.versionId);
    })();
  }, [userData.ready, muzmurs, t, userData.saveUserSyncedLyrics]);

  const openMuzmur = (m: Muzmur, versionId?: string) => {
    const targetVersionId = versionId ?? null;
    const wasOpen = Boolean(selectedRoute);
    if (!wasOpen) {
      lyricsReturnScrollRef.current = window.scrollY;
    }
    setRecentMuzmurIds((prev) => {
      const next = [m.id, ...prev.filter((id) => id !== m.id)].slice(0, 6);
      try {
        localStorage.setItem(STORAGE_RECENT_MUZMURS, JSON.stringify(next));
      } catch {
        // Ignore
      }
      return next;
    });
    const q = searchQuery.trim();
    if (q.length >= 2) {
      setRecentSearches((prev) => {
        const next = [q, ...prev.filter((s) => s !== q)].slice(0, 6);
        try {
          localStorage.setItem(STORAGE_RECENT_SEARCHES, JSON.stringify(next));
        } catch {
          // Ignore
        }
        return next;
      });
    }
    setDeleteError(null);
    setSelectedRoute({ id: m.id, versionId: targetVersionId });
    if (wasOpen) {
      // Switching to another song while LyricsView is already open replaces the
      // URL in place so Back still takes the user one step back to the previous screen.
      const nextHash = buildMuzmurHash(m, targetVersionId);
      try {
        window.history.replaceState(window.history.state, "", nextHash);
      } catch {
        // Ignore
      }
    }
    window.scrollTo({ top: 0 });
  };

  // Restore list scroll position when returning from LyricsView (via UI back or system back)
  useEffect(() => {
    const hasLyrics = Boolean(resolvedSelection);
    if (prevHadLyricsRef.current && !hasLyrics && lyricsReturnScrollRef.current !== null) {
      const y = lyricsReturnScrollRef.current;
      lyricsReturnScrollRef.current = null;
      requestAnimationFrame(() => window.scrollTo({ top: y }));
    }
    prevHadLyricsRef.current = hasLyrics;
  }, [resolvedSelection]);

  const handleSelectPlaylistId = useCallback((id: string | null) => {
    if (id !== null && selectedPlaylistId === null) {
      playlistReturnScrollRef.current = window.scrollY;
      window.scrollTo({ top: 0 });
    }
    setSelectedPlaylistId(id);
  }, [selectedPlaylistId]);

  // Restore playlists scroll position when returning from a playlist detail
  useEffect(() => {
    if (
      prevPlaylistIdRef.current !== null &&
      selectedPlaylistId === null &&
      playlistReturnScrollRef.current !== null
    ) {
      const y = playlistReturnScrollRef.current;
      playlistReturnScrollRef.current = null;
      requestAnimationFrame(() => window.scrollTo({ top: y }));
    }
    prevPlaylistIdRef.current = selectedPlaylistId;
  }, [selectedPlaylistId]);

  const effectiveBuiltInPlaylists = useMemo(
    () =>
      builtInPlaylists.map((pl) => {
        const diff = builtInChanges[pl.id];
        if (!diff) return pl;
        const removedSet = new Set(diff.removed ?? []);
        const merged = pl.muzmurIds.filter((id) => !removedSet.has(id));
        for (const id of diff.added ?? []) {
          if (!merged.includes(id)) merged.push(id);
        }
        return { ...pl, muzmurIds: merged };
      }),
    [builtInPlaylists, builtInChanges]
  );

  const handleToggleInAnyPlaylist = useCallback(
    (playlistId: string, versionId: string, muzmurId?: string) => {
      const origBuiltIn = builtInPlaylists.find((p) => p.id === playlistId);
      if (!origBuiltIn) {
        userData.toggleMuzmurInPlaylist(playlistId, versionId);
        return;
      }
      const matchIds = muzmurId && muzmurId !== versionId ? [versionId, muzmurId] : [versionId];
      setBuiltInChanges((prev) => {
        const cur = prev[playlistId] ?? { added: [], removed: [] };
        const inOrig = matchIds.some((id) => origBuiltIn.muzmurIds.includes(id));
        const inAdded = matchIds.some((id) => cur.added.includes(id));
        const inRemoved = matchIds.some((id) => cur.removed.includes(id));
        const currentlyChecked = (inOrig && !inRemoved) || inAdded;

        let nextAdded = cur.added.filter((id) => !matchIds.includes(id));
        let nextRemoved = cur.removed.filter((id) => !matchIds.includes(id));

        if (currentlyChecked) {
          // Remove from playlist
          if (inOrig) {
            for (const id of matchIds) {
              if (origBuiltIn.muzmurIds.includes(id) && !nextRemoved.includes(id)) {
                nextRemoved.push(id);
              }
            }
          }
        } else {
          // Add to playlist
          if (!inOrig) {
            nextAdded.push(versionId);
          }
        }

        const next = { ...prev };
        if (nextAdded.length === 0 && nextRemoved.length === 0) {
          delete next[playlistId];
        } else {
          next[playlistId] = { added: nextAdded, removed: nextRemoved };
        }
        try {
          localStorage.setItem("qz_builtin_playlist_changes", JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    [builtInPlaylists, userData]
  );

  const allPlaylists = useMemo(
    () => [...effectiveBuiltInPlaylists, ...userData.playlists],
    [effectiveBuiltInPlaylists, userData.playlists]
  );

  const activePlaylist = useMemo(
    () =>
      selectedPlaylistId
        ? allPlaylists.find((p) => p.id === selectedPlaylistId) ?? null
        : null,
    [allPlaylists, selectedPlaylistId]
  );

  const selectedRouteUrl = useMemo(() => {
    if (!selectedRoute) return undefined;
    if (resolvedSelection) {
      return buildMuzmurHash(resolvedSelection.muzmur, resolvedSelection.versionId);
    }
    return selectedRoute.versionId
      ? `#/muzmur/${encodeURIComponent(selectedRoute.id)}/${encodeURIComponent(selectedRoute.versionId)}`
      : `#/muzmur/${encodeURIComponent(selectedRoute.id)}`;
  }, [selectedRoute, resolvedSelection]);

  const closeMuzmur = useCallback(() => {
    setSelectedRoute(null);
  }, []);

  // Clean up any leftover deep-link #/muzmur/... hash once LyricsView closes
  useEffect(() => {
    if (selectedRoute) return;
    const timer = window.setTimeout(() => {
      if (parseMuzmurHash(window.location.hash)) {
        try {
          window.history.replaceState(
            window.history.state,
            "",
            window.location.pathname + window.location.search
          );
        } catch {
          // Ignore
        }
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedRoute]);

  // Integrate sub-views with the system Back button / edge-swipe back
  useBackButton(
    activeTab === "playlists" && selectedPlaylistId !== null,
    () => setSelectedPlaylistId(null),
    "playlist-root"
  );
  useBackButton(
    activeTab === "playlists" && Boolean(activePlaylist?.parentId),
    () => setSelectedPlaylistId(activePlaylist?.parentId ?? null),
    "playlist-child"
  );
  useBackButton(
    activeTab === "settings" && settingsSection !== null,
    () => setSettingsSection(null),
    "settings-section"
  );
  useBackButton(
    Boolean(selectedRoute),
    closeMuzmur,
    "lyrics",
    selectedRouteUrl
  );

  const handleSelectVersion = (versionId: string) => {
    if (!resolvedSelection) return;
    const { muzmur } = resolvedSelection;
    setSelectedRoute({ id: muzmur.id, versionId });
    const nextHash = buildMuzmurHash(muzmur, versionId);
    try {
      window.history.replaceState(window.history.state, "", nextHash);
    } catch {
      // Ignore
    }
  };

  const handleSelectTab = (tab: TabId, swipeDir: "left" | "right" | null = null) => {
    const isTopLevelCurrent =
      tab === activeTab &&
      !selectedRoute &&
      !editingDraft &&
      settingsSection === null &&
      selectedPlaylistId === null;

    if (isTopLevelCurrent) {
      haptic("light");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    haptic("light");
    if (
      !selectedRoute &&
      !editingDraft &&
      settingsSection === null &&
      selectedPlaylistId === null
    ) {
      tabScrollRef.current[activeTab] = window.scrollY;
    }

    lyricsReturnScrollRef.current = null;
    setTabSwipeDir(swipeDir);
    setActiveTab(tab);
    setEditingDraft(null);
    setSettingsSection(null);
    setSelectedPlaylistId(null);
    if (selectedRoute) {
      closeMuzmur();
    }

    const savedY = tabScrollRef.current[tab] ?? 0;
    requestAnimationFrame(() => window.scrollTo({ top: savedY }));
  };

  const visibleTabs = useMemo<TabId[]>(
    () =>
      admin.isAdmin
        ? ["muzmurs", "favorites", "playlists", "add", "settings"]
        : ["muzmurs", "favorites", "playlists", "settings"],
    [admin.isAdmin]
  );

  const canSwipeTabs =
    !loading &&
    !error &&
    !(editingDraft && admin.isAdmin) &&
    !resolvedSelection &&
    !playerOpen &&
    !playlistSheetTarget &&
    !moveSheetState.open &&
    !(activeTab === "playlists" && selectedPlaylistId !== null) &&
    !(activeTab === "settings" && settingsSection !== null);

  const canPullToRefresh =
    canSwipeTabs &&
    isOnline &&
    (activeTab === "muzmurs" || activeTab === "playlists");

  const pullRefresh = usePullToRefresh(canPullToRefresh, () =>
    loadCatalog(true)
  );

  const handleAppTouchStart = (e: TouchEvent) => {
    if (!canSwipeTabs || e.touches.length !== 1) {
      tabTouchStartRef.current = null;
      return;
    }
    if (shouldIgnoreTabSwipeTarget(e.target)) {
      tabTouchStartRef.current = null;
      return;
    }
    tabTouchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: performance.now(),
    };
  };

  const handleAppTouchEnd = (e: TouchEvent) => {
    const start = tabTouchStartRef.current;
    tabTouchStartRef.current = null;
    if (!start || !canSwipeTabs || e.changedTouches.length !== 1) return;

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const dt = Math.max(1, performance.now() - start.time);
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);

    const isHorizontalSwipe =
      absDx > absDy * 1.4 && (absDx > 56 || (absDx > 36 && absDx / dt > 0.35));
    if (!isHorizontalSwipe) return;

    const currentIdx = visibleTabs.indexOf(activeTab);
    if (currentIdx < 0) return;

    if (dx < 0 && currentIdx < visibleTabs.length - 1) {
      handleSelectTab(visibleTabs[currentIdx + 1], "left");
    } else if (dx > 0 && currentIdx > 0) {
      handleSelectTab(visibleTabs[currentIdx - 1], "right");
    }
  };

  const openEditorForMuzmur = (m: Muzmur, versionId?: string | null) => {
    const existing = draftsState.drafts.find(
      (d) =>
        (d.kind === "edit" && d.sourceMuzmurId === m.id) ||
        (d.kind === "new" && d.id === m.id)
    );
    setEditingInitialVersionId(versionId ?? null);
    setEditingDraft(existing ?? muzmurToDraft(m));
    window.scrollTo({ top: 0 });
  };

  const openNewDraftEditor = () => {
    setEditingInitialVersionId(null);
    setEditingDraft(createBlankDraft());
    window.scrollTo({ top: 0 });
  };

  const handleConfirmMoveVersion = async (
    source: Muzmur,
    target: Muzmur,
    versionLabel: string
  ) => {
    const sourceVersions = getVersions(source);
    const { draft } = await draftsState.moveMuzmurAsVersion(
      source,
      target,
      versionLabel
    );

    // If source had a group ID separate from its version IDs, remap any direct references
    const versionIds = new Set(sourceVersions.map((v) => v.id));
    if (!versionIds.has(source.id)) {
      userData.remapMuzmurReferences(
        source.id,
        target.id,
        sourceVersions[0]?.id ?? target.id
      );
    }

    // If the user was editing either the source or target, update editor to the merged target draft
    if (
      editingDraft &&
      (editingDraft.sourceMuzmurId === target.id ||
        editingDraft.sourceMuzmurId === source.id)
    ) {
      setEditingDraft(draft);
    }

    setMoveNotice(t.moveSuccessBanner(source.title, target.title));
    window.setTimeout(() => {
      setMoveNotice((prev) =>
        prev === t.moveSuccessBanner(source.title, target.title) ? null : prev
      );
    }, 5000);
  };

  const handleTopBack = () => {
    if (editingDraft) {
      setEditingDraft(null);
      return;
    }
    closeMuzmur();
  };

  const hasCustomTopBar =
    Boolean(editingDraft && admin.isAdmin) ||
    Boolean(resolvedSelection) ||
    (activeTab === "settings" && settingsSection !== null) ||
    (activeTab === "playlists" && selectedPlaylistId !== null);

  const showBottomNav = !(editingDraft && admin.isAdmin) && !resolvedSelection;

  return (
    <div
      class={`app-shell ${player.currentTrack ? "has-mini-player" : ""} ${
        !showBottomNav ? "no-bottom-nav" : ""
      }`}
      onTouchStart={handleAppTouchStart}
      onTouchEnd={handleAppTouchEnd}
      onTouchCancel={() => {
        tabTouchStartRef.current = null;
      }}
    >
      {!hasCustomTopBar && (
        <TopBar
          t={t}
          showBack={false}
          onBack={handleTopBack}
        />
      )}

      {(pullRefresh.pullDistance > 4 || pullRefresh.refreshing) && (
        <div
          class={`pull-refresh-indicator ${pullRefresh.refreshing ? "is-refreshing" : ""} ${pullRefresh.ready ? "is-ready" : ""}`}
          style={{
            transform: `translate3d(-50%, ${Math.round(pullRefresh.pullDistance)}px, 0)`,
            opacity: Math.min(1, pullRefresh.pullDistance / 36),
          }}
          aria-hidden="true"
        >
          <span
            class="pull-refresh-spinner"
            style={
              pullRefresh.refreshing
                ? undefined
                : { transform: `rotate(${Math.round(pullRefresh.pullDistance * 4)}deg)` }
            }
          />
        </div>
      )}

      {!isOnline && (
        <div class="offline-banner" role="status">
          {t.offlineBanner}
        </div>
      )}

      {moveNotice && (
        <div class="success-banner" role="status">
          {moveNotice}
        </div>
      )}

      {loading ? (
        <main class="page-container" aria-busy="true" aria-label={t.loading}>
          <div class="skeleton-list">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} class="skeleton-row">
                <div class="skeleton-line skeleton-title" />
                <div class="skeleton-line skeleton-sub" />
              </div>
            ))}
          </div>
        </main>
      ) : error ? (
        <main class="page-container">
          <div class="status-box">
            <p class="empty-hint">{t.loadError}</p>
            <button type="button" class="primary-btn" onClick={() => loadCatalog(false)}>
              {t.retry}
            </button>
          </div>
        </main>
      ) : editingDraft && admin.isAdmin ? (
        <MuzmurEditor
          t={t}
          initialDraft={editingDraft}
          initialVersionId={editingInitialVersionId}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          player={player}
          onSaveDraft={draftsState.saveDraft}
          onSaveAudioBlob={draftsState.saveDraftAudioBlob}
          onRemoveAudioBlob={draftsState.removeDraftAudioBlob}
          onLoadAudioBlob={draftsState.loadDraftAudioBlob}
          onPublishDraft={handlePublishDraft}
          audioRepoSizeMB={admin.audioRepoSizeMB}
          audioRepoWarning={admin.audioRepoWarning}
          playlists={allPlaylists}
          onClose={() => setEditingDraft(null)}
          onOpenMoveSheet={(opts) =>
            setMoveSheetState({
              open: true,
              sourceId: opts.sourceId ?? null,
              targetId: opts.targetId ?? null,
            })
          }
        />
      ) : resolvedSelection ? (
        <LyricsView
          t={t}
          muzmur={resolvedSelection.muzmur}
          activeVersionId={resolvedSelection.versionId}
          onSelectVersion={handleSelectVersion}
          onBack={closeMuzmur}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          currentPlayingVersionId={player.currentTrack?.versionId ?? null}
          isPlaying={player.isPlaying}
          currentTime={player.currentTime}
          onSeekTo={player.seekTo}
          onPlayVersion={handlePlayVersion}
          isFavorite={isMuzmurFavorite(resolvedSelection.muzmur)}
          onToggleFavorite={() => toggleMuzmurFavorite(resolvedSelection.muzmur)}
          onOpenAddToPlaylist={(muzmur, version) =>
            setPlaylistSheetTarget({ muzmur, version })
          }
          downloads={downloads}
          onSaveSyncedLyrics={userData.saveUserSyncedLyrics}
          onEdit={
            admin.isAdmin
              ? () =>
                  openEditorForMuzmur(
                    resolvedSelection.muzmur,
                    resolvedSelection.versionId
                  )
              : undefined
          }
          onDeleteVersion={
            admin.isAdmin
              ? (versionId: string) => {
                  const m = resolvedSelection.muzmur;
                  const baseDraft = muzmurToDraft(m);
                  const remaining = baseDraft.versions.filter(
                    (v) => v.id !== versionId
                  );
                  if (remaining.length === 0) return;
                  const updatedDraft: MuzmurDraft = {
                    ...baseDraft,
                    versions: remaining,
                    updatedAt: Date.now(),
                  };
                  void draftsState.saveDraft(updatedDraft).then(() => {
                    setEditingInitialVersionId(remaining[0].id);
                    setEditingDraft(updatedDraft);
                  });
                }
              : undefined
          }
          onDelete={
            admin.isAdmin
              ? () => handleDeleteMuzmur(resolvedSelection.muzmur)
              : undefined
          }
          deleting={deletingMuzmur}
          deleteError={deleteError}
          onPrevMuzmur={(() => {
            const idx = filteredItems.findIndex(
              (it) => it.muzmur.id === resolvedSelection.muzmur.id
            );
            if (idx <= 0) return undefined;
            const prev = filteredItems[idx - 1];
            return () => openMuzmur(prev.muzmur, prev.matchedVersionId);
          })()}
          onNextMuzmur={(() => {
            const idx = filteredItems.findIndex(
              (it) => it.muzmur.id === resolvedSelection.muzmur.id
            );
            if (idx < 0 || idx >= filteredItems.length - 1) return undefined;
            const next = filteredItems[idx + 1];
            return () => openMuzmur(next.muzmur, next.matchedVersionId);
          })()}
        />
      ) : (
        <div
          key={activeTab}
          class={`tab-swipe-panel ${tabSwipeDir ? `tab-swipe-${tabSwipeDir}` : ""}`}
          onAnimationEnd={() => setTabSwipeDir(null)}
        >
          {activeTab === "add" && admin.isAdmin ? (
            <AddView
              t={t}
              drafts={draftsState.drafts}
              localMoves={draftsState.localMoves}
              muzmurs={muzmurs}
              isOnline={isOnline}
              audioRepoSizeMB={admin.audioRepoSizeMB}
              audioRepoWarning={admin.audioRepoWarning}
              onCreateNewDraft={openNewDraftEditor}
              onOpenDraft={(d) => {
                if (d.kind === "delete") return;
                setEditingDraft(d);
                window.scrollTo({ top: 0 });
              }}
              onDeleteDraft={(id) => void draftsState.deleteDraft(id)}
              onPublishDrafts={handlePublishDraftsBatch}
              onUndoMove={(id) => void draftsState.undoVersionMove(id)}
              onOpenMuzmur={(m) => openMuzmur(m)}
            />
          ) : activeTab === "favorites" ? (
            <FavoritesView
              t={t}
              favorites={favoriteMuzmurs}
              onSelectMuzmur={(m) => openMuzmur(m)}
              onPlayAll={handlePlayAll}
            />
          ) : activeTab === "playlists" ? (
            <PlaylistsView
              t={t}
              playlists={[...effectiveBuiltInPlaylists, ...userData.playlists]}
              muzmurs={muzmurs}
              selectedPlaylistId={selectedPlaylistId}
              onSelectPlaylistId={handleSelectPlaylistId}
              onCreatePlaylist={userData.createPlaylist}
              onRenamePlaylist={userData.renamePlaylist}
              onDeletePlaylist={userData.deletePlaylist}
              onRemoveFromPlaylist={userData.removeMuzmurFromPlaylist}
              onReorderInPlaylist={userData.reorderMuzmurInPlaylist}
              onSelectMuzmur={openMuzmur}
              onPlayAll={handlePlayAll}
            />
          ) : activeTab === "settings" ? (
            <SettingsView
              t={t}
              activeSection={settingsSection}
              onSelectSection={setSettingsSection}
              language={language}
              onLanguageChange={setLanguage}
              theme={theme}
              onThemeChange={setTheme}
              amharicFont={amharicFont}
              onAmharicFontChange={setAmharicFont}
              fontSize={fontSize}
              onFontSizeChange={setFontSize}
              downloads={downloads}
              isOnline={isOnline}
              admin={admin}
              onExportBackup={userData.exportUserData}
              onImportBackup={userData.importUserData}
              canInstallApp={Boolean(installPrompt)}
              onInstallApp={() => void handleInstallApp()}
            />
          ) : (
            <MuzmurList
              t={t}
              items={filteredItems}
              totalCount={muzmurs.length}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              lengthFilter={lengthFilter}
              onLengthFilterChange={setLengthFilter}
              categoryFilter={categoryFilter}
              onCategoryFilterChange={setCategoryFilter}
              onSelectMuzmur={openMuzmur}
              recentMuzmurs={recentMuzmurs}
              recentSearches={recentSearches}
              onClearRecentSearches={clearRecentSearches}
            />
          )}
        </div>
      )}

      <MorphPlayer
        t={t}
        player={player}
        isOpen={playerOpen}
        bottomNavVisible={showBottomNav}
        onExpand={() => setPlayerOpen(true)}
        onClose={() => setPlayerOpen(false)}
        onOpenLyrics={(muzmurId, versionId) => {
          const found =
            muzmurs.find((m) => m.id === muzmurId) ??
            findVersionById(muzmurs, versionId)?.muzmur ??
            findVersionById(muzmurs, muzmurId)?.muzmur;
          if (found) {
            setEditingDraft(null);
            setPlayerOpen(false);
            openMuzmur(found, versionId);
          }
        }}
      />

      {showBottomNav && (
        <BottomNav
          t={t}
          activeTab={activeTab}
          onSelectTab={handleSelectTab}
          isAdmin={admin.isAdmin}
        />
      )}

      <AddToPlaylistSheet
        t={t}
        target={playlistSheetTarget}
        playlists={userData.playlists}
        builtInPlaylists={effectiveBuiltInPlaylists}
        originalBuiltInPlaylists={builtInPlaylists}
        isAdmin={admin.isAdmin}
        onClose={() => setPlaylistSheetTarget(null)}
        onToggleInPlaylist={handleToggleInAnyPlaylist}
        onCreatePlaylist={userData.createPlaylist}
      />

      <MoveVersionSheet
        t={t}
        isOpen={moveSheetState.open}
        muzmurs={muzmurs}
        initialSourceId={moveSheetState.sourceId}
        initialTargetId={moveSheetState.targetId}
        onClose={() => setMoveSheetState({ open: false })}
        onConfirmMove={handleConfirmMoveVersion}
      />

      <ConfirmDialogHost t={t} />
    </div>
  );
}
