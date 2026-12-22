import { useCallback, useEffect, useMemo, useState } from "preact/hooks";
import type { Catalog, Language, LengthFilter, Muzmur, TabId, ThemeMode } from "./types";
import { translations } from "./i18n";
import {
  buildSearchableText,
  normalizeAmharicForSearch,
  sortMuzmursAmharic,
} from "./utils/amharic";
import {
  getCachedCatalog,
  requestPersistentStorage,
  saveCachedCatalog,
} from "./utils/db";
import { TopBar } from "./components/TopBar";
import { BottomNav } from "./components/BottomNav";
import { MuzmurList } from "./components/MuzmurList";
import { LyricsView } from "./components/LyricsView";
import { FavoritesView } from "./components/FavoritesView";
import { PlaylistsView } from "./components/PlaylistsView";
import { SettingsView } from "./components/SettingsView";
import { AddToPlaylistSheet } from "./components/AddToPlaylistSheet";
import { OnboardingTour } from "./components/OnboardingTour";
import { MiniPlayer } from "./components/MiniPlayer";
import { FullPlayer } from "./components/FullPlayer";
import { usePlayer } from "./hooks/usePlayer";
import { useDownloads } from "./hooks/useDownloads";
import { useUserData } from "./hooks/useUserData";

const STORAGE_THEME = "qz_theme";
const STORAGE_LANG = "qz_lang";
const STORAGE_FONT_SIZE = "qz_font_size";
const STORAGE_REDUCE_TRANSPARENCY = "qz_reduce_transparency";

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

export function App() {
  const [language, setLanguage] = useState<Language>(() =>
    readStored(STORAGE_LANG, ["en", "am"] as const, "en")
  );
  const [theme, setTheme] = useState<ThemeMode>(() =>
    readStored(STORAGE_THEME, ["auto", "light", "dark"] as const, "auto")
  );
  const [fontSize, setFontSize] = useState<number>(readStoredFontSize);
  const [reduceTransparency, setReduceTransparency] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_REDUCE_TRANSPARENCY) === "true";
    } catch {
      return false;
    }
  });
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  const [muzmurs, setMuzmurs] = useState<Muzmur[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const [activeTab, setActiveTab] = useState<TabId>("muzmurs");
  const [searchQuery, setSearchQuery] = useState("");
  const [lengthFilter, setLengthFilter] = useState<LengthFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const hash = window.location.hash;
    const match = hash.match(/^#\/muzmur\/(.+)$/);
    return match ? decodeURIComponent(match[1]) : null;
  });
  const [playerOpen, setPlayerOpen] = useState(false);
  const [playlistSheetMuzmur, setPlaylistSheetMuzmur] = useState<Muzmur | null>(null);

  const t = translations[language];
  const player = usePlayer(muzmurs, t.appName);
  const downloads = useDownloads(muzmurs, isOnline);
  const userData = useUserData();

  // Request persistent storage so the browser keeps cached audio & data
  useEffect(() => {
    void requestPersistentStorage();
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
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute("content", resolved === "dark" ? "#0B1220" : "#F6FAFD");
      }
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

  // Persist lyrics font size
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FONT_SIZE, String(fontSize));
    } catch {
      // Ignore
    }
  }, [fontSize]);

  // Persist & apply reduce transparency setting
  useEffect(() => {
    document.documentElement.setAttribute(
      "data-reduce-transparency",
      reduceTransparency ? "true" : "false"
    );
    try {
      localStorage.setItem(
        STORAGE_REDUCE_TRANSPARENCY,
        reduceTransparency ? "true" : "false"
      );
    } catch {
      // Ignore
    }
  }, [reduceTransparency]);

  // Sync browser back/forward navigation with hash
  useEffect(() => {
    const onHashChange = () => {
      const match = window.location.hash.match(/^#\/muzmur\/(.+)$/);
      setSelectedId(match ? decodeURIComponent(match[1]) : null);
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
        setMuzmurs(sortMuzmursAmharic(cached.muzmurs));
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
      setMuzmurs(sortMuzmursAmharic(data.muzmurs ?? []));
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

  // Auto-download audio on first play when online
  const handlePlayMuzmur = useCallback(
    (m: Muzmur) => {
      player.playMuzmur(m);
      if (isOnline && m.audio && !downloads.isDownloaded(m)) {
        void downloads.downloadMuzmur(m);
      }
    },
    [player, isOnline, downloads]
  );

  const handlePlayAll = useCallback(
    (tracks: Muzmur[]) => {
      const playable = tracks.filter((m) => Boolean(m.audio));
      if (playable.length === 0) return;
      player.playQueue(playable);
      const first = playable[0];
      if (isOnline && first.audio && !downloads.isDownloaded(first)) {
        void downloads.downloadMuzmur(first);
      }
    },
    [player, isOnline, downloads]
  );

  const favoriteMuzmurs = useMemo(() => {
    const byId = new Map(muzmurs.map((m) => [m.id, m]));
    return userData.favoriteIds
      .map((id) => byId.get(id))
      .filter((m): m is Muzmur => Boolean(m));
  }, [muzmurs, userData.favoriteIds]);

  // Precompute normalized search strings once when catalog loads
  const searchIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of muzmurs) {
      map.set(m.id, buildSearchableText(m));
    }
    return map;
  }, [muzmurs]);

  const filteredMuzmurs = useMemo(() => {
    const normalizedQuery = normalizeAmharicForSearch(searchQuery);
    return muzmurs.filter((m) => {
      if (lengthFilter !== "all" && m.length !== lengthFilter) return false;
      if (!normalizedQuery) return true;
      const haystack = searchIndex.get(m.id) ?? "";
      return haystack.includes(normalizedQuery);
    });
  }, [muzmurs, searchIndex, searchQuery, lengthFilter]);

  const selectedMuzmur = useMemo(
    () => (selectedId ? muzmurs.find((m) => m.id === selectedId) ?? null : null),
    [muzmurs, selectedId]
  );

  const openMuzmur = (m: Muzmur) => {
    setSelectedId(m.id);
    window.location.hash = `#/muzmur/${encodeURIComponent(m.id)}`;
    window.scrollTo({ top: 0 });
  };

  const closeMuzmur = () => {
    setSelectedId(null);
    if (window.location.hash) {
      window.location.hash = "";
    }
  };

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    if (selectedId) {
      closeMuzmur();
    }
    window.scrollTo({ top: 0 });
  };

  return (
    <div class={`app-shell ${player.currentMuzmur ? "has-mini-player" : ""}`}>
      <TopBar
        t={t}
        language={language}
        onLanguageChange={setLanguage}
        theme={theme}
        onThemeChange={setTheme}
        showBack={Boolean(selectedMuzmur)}
        onBack={closeMuzmur}
      />

      {!isOnline && (
        <div class="offline-banner" role="status">
          {t.offlineBanner}
        </div>
      )}

      {loading ? (
        <main class="page-container">
          <div class="status-box">{t.loading}</div>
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
      ) : selectedMuzmur ? (
        <LyricsView
          t={t}
          muzmur={selectedMuzmur}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          isCurrentTrack={player.currentMuzmur?.id === selectedMuzmur.id}
          isPlaying={player.isPlaying}
          onPlayMuzmur={handlePlayMuzmur}
          isFavorite={userData.isFavorite(selectedMuzmur.id)}
          onToggleFavorite={() => userData.toggleFavorite(selectedMuzmur.id)}
          onOpenAddToPlaylist={() => setPlaylistSheetMuzmur(selectedMuzmur)}
        />
      ) : activeTab === "favorites" ? (
        <FavoritesView
          t={t}
          favorites={favoriteMuzmurs}
          onSelectMuzmur={openMuzmur}
          onToggleFavorite={userData.toggleFavorite}
          onPlayAll={handlePlayAll}
        />
      ) : activeTab === "playlists" ? (
        <PlaylistsView
          t={t}
          playlists={userData.playlists}
          muzmurs={muzmurs}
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
          profileName={userData.profileName}
          onSaveProfileName={userData.setProfileName}
          language={language}
          onLanguageChange={setLanguage}
          theme={theme}
          onThemeChange={setTheme}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          reduceTransparency={reduceTransparency}
          onReduceTransparencyChange={setReduceTransparency}
          onReplayTour={userData.resetTour}
        />
      ) : (
        <MuzmurList
          t={t}
          muzmurs={filteredMuzmurs}
          totalCount={muzmurs.length}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          lengthFilter={lengthFilter}
          onLengthFilterChange={setLengthFilter}
          onSelectMuzmur={openMuzmur}
          isFavorite={userData.isFavorite}
          onToggleFavorite={userData.toggleFavorite}
          profileName={userData.profileName}
        />
      )}

      <MiniPlayer
        t={t}
        player={player}
        onExpand={() => setPlayerOpen(true)}
      />

      <BottomNav
        t={t}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
      />

      <FullPlayer
        t={t}
        player={player}
        isOpen={playerOpen}
        onClose={() => setPlayerOpen(false)}
        onOpenLyrics={(id) => {
          const found = muzmurs.find((m) => m.id === id);
          if (found) openMuzmur(found);
        }}
      />

      <AddToPlaylistSheet
        t={t}
        muzmur={playlistSheetMuzmur}
        playlists={userData.playlists}
        onClose={() => setPlaylistSheetMuzmur(null)}
        onToggleInPlaylist={userData.toggleMuzmurInPlaylist}
        onCreatePlaylist={userData.createPlaylist}
      />

      {userData.ready && !userData.tourCompleted && (
        <OnboardingTour
          t={t}
          initialName={userData.profileName}
          onSaveName={userData.setProfileName}
          onComplete={userData.completeTour}
        />
      )}
    </div>
  );
}
