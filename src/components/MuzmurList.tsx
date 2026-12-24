import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import type {
  CategoryFilter,
  LengthFilter,
  Muzmur,
  MuzmurVersion,
} from "../types";
import type { Strings } from "../i18n";
import type { DownloadsState } from "../hooks/useDownloads";
import { getVersions } from "../utils/muzmur";
import { normalizeAmharicForSearch } from "../utils/amharic";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";

export interface MuzmurListItem {
  muzmur: Muzmur;
  matchedVersionId?: string;
  previewLine?: string;
}

interface MuzmurListProps {
  t: Strings;
  items: MuzmurListItem[];
  totalCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  lengthFilter: LengthFilter;
  onLengthFilterChange: (f: LengthFilter) => void;
  categoryFilter: CategoryFilter;
  onCategoryFilterChange: (c: CategoryFilter) => void;
  onSelectMuzmur: (m: Muzmur, versionId?: string) => void;
  isFavorite: (m: Muzmur) => boolean;
  onToggleFavorite: (m: Muzmur) => void;
  onPlayVersion: (m: Muzmur, v: MuzmurVersion) => void;
  onOpenAddToPlaylist: (m: Muzmur, v: MuzmurVersion) => void;
  downloads: DownloadsState;
  profileName: string;
  isAdmin?: boolean;
  onEditMuzmur?: (m: Muzmur) => void;
  onMoveMuzmur?: (m: Muzmur) => void;
  onDeleteMuzmur?: (m: Muzmur) => Promise<void>;
}

const PAGE_SIZE = 50;

const ETHIOPIC_FAMILIES = [
  "ሀ", "ለ", "መ", "ረ", "ሰ", "ሸ", "ቀ", "በ", "ተ", "ነ",
  "አ", "ከ", "ወ", "ዘ", "የ", "ደ", "ገ", "ጠ", "ጨ", "ጸ", "ፈ",
];

function getEthiopicFamily(title: string): string | null {
  const norm = normalizeAmharicForSearch(title);
  if (!norm) return null;
  const code = norm.charCodeAt(0);
  if (code < 0x1200 || code > 0x135a) return null;
  const base = code - ((code - 0x1200) % 8);
  return String.fromCharCode(base);
}

export function MuzmurList({
  t,
  items,
  totalCount,
  searchQuery,
  onSearchChange,
  lengthFilter,
  onLengthFilterChange,
  categoryFilter,
  onCategoryFilterChange,
  onSelectMuzmur,
  isFavorite,
  onToggleFavorite,
  onPlayVersion,
  onOpenAddToPlaylist,
  downloads,
  profileName,
  isAdmin = false,
  onEditMuzmur,
  onMoveMuzmur,
  onDeleteMuzmur,
}: MuzmurListProps) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [menuTarget, setMenuTarget] = useState<{
    muzmur: Muzmur;
    version: MuzmurVersion;
  } | null>(null);

  // One UI fast-scroll index rail state
  const railRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});
  const hideTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);
  const pendingJumpRef = useRef<string | null>(null);
  const [railVisible, setRailVisible] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [activeLetter, setActiveLetter] = useState<string | null>(null);
  const [bubbleLetter, setBubbleLetter] = useState<string | null>(null);
  const [bubbleY, setBubbleY] = useState<number>(0);

  // Reset batch size whenever search or filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, lengthFilter, categoryFilter]);

  const isSearching = searchQuery.trim().length > 0;

  // Group and order items by Ethiopic family when not searching (One UI Contacts style)
  const { orderedItems, indexLetters, letterStartIndex } = useMemo(() => {
    if (isSearching || items.length <= 30) {
      return {
        orderedItems: items,
        indexLetters: [] as string[],
        letterStartIndex: new Map<string, number>(),
      };
    }

    const buckets = new Map<string, MuzmurListItem[]>();
    const other: MuzmurListItem[] = [];

    for (const it of items) {
      const fam = getEthiopicFamily(it.muzmur.title);
      if (fam && ETHIOPIC_FAMILIES.includes(fam)) {
        let arr = buckets.get(fam);
        if (!arr) {
          arr = [];
          buckets.set(fam, arr);
        }
        arr.push(it);
      } else {
        other.push(it);
      }
    }

    const ordered: MuzmurListItem[] = [];
    const letters: string[] = [];
    const startMap = new Map<string, number>();

    for (const fam of ETHIOPIC_FAMILIES) {
      const arr = buckets.get(fam);
      if (arr && arr.length > 0) {
        letters.push(fam);
        startMap.set(fam, ordered.length);
        ordered.push(...arr);
      }
    }

    if (other.length > 0) {
      letters.push("#");
      startMap.set("#", ordered.length);
      ordered.push(...other);
    }

    return {
      orderedItems: ordered,
      indexLetters: letters,
      letterStartIndex: startMap,
    };
  }, [items, isSearching]);

  const canShowRail =
    !isSearching &&
    !searchFocused &&
    !filterOpen &&
    !menuTarget &&
    indexLetters.length >= 2;

  const hasMore = visibleCount < orderedItems.length;
  const remainingCount = orderedItems.length - visibleCount;
  const visibleItems = hasMore
    ? orderedItems.slice(0, visibleCount)
    : orderedItems;

  const scheduleRailHide = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setRailVisible(false);
    }, 1800);
  }, []);

  const wakeRail = useCallback(() => {
    setRailVisible(true);
    scheduleRailHide();
  }, [scheduleRailHide]);

  // Hide rail immediately when any hiding condition triggers
  useEffect(() => {
    if (!canShowRail) {
      setRailVisible(false);
      setIsScrubbing(false);
      setBubbleLetter(null);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    }
  }, [canShowRail]);

  // Show rail on scroll & track active section letter (One UI auto-show/auto-hide)
  useEffect(() => {
    if (!canShowRail) return;

    const handleScroll = () => {
      setRailVisible(true);
      if (!isScrubbing) {
        scheduleRailHide();
      }

      // Find the section header closest to the top of the viewport
      const headerOffset = 90;
      let current: string | null = indexLetters[0] ?? null;
      for (const letter of indexLetters) {
        const el = sectionRefs.current[letter];
        if (!el) continue;
        const top = el.getBoundingClientRect().top;
        if (top <= headerOffset) {
          current = letter;
        } else {
          break;
        }
      }
      if (current) setActiveLetter(current);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [canShowRail, indexLetters, isScrubbing, scheduleRailHide]);

  const scrollToLetter = useCallback(
    (letter: string) => {
      const startIdx = letterStartIndex.get(letter);
      if (startIdx === undefined) return;

      // Expand visibleCount if the target section hasn't been rendered yet
      if (startIdx >= visibleCount) {
        pendingJumpRef.current = letter;
        setVisibleCount(Math.min(startIdx + PAGE_SIZE, orderedItems.length));
        return;
      }

      const el = sectionRefs.current[letter];
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
      }
    },
    [letterStartIndex, visibleCount, orderedItems.length]
  );

  // Complete a deferred jump once visibleCount expands and renders the section header
  useEffect(() => {
    const target = pendingJumpRef.current;
    if (!target) return;
    const el = sectionRefs.current[target];
    if (el) {
      pendingJumpRef.current = null;
      const top = el.getBoundingClientRect().top + window.scrollY - 72;
      window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
    }
  }, [visibleCount]);

  const pickLetterFromClientY = useCallback(
    (clientY: number) => {
      const rail = railRef.current;
      if (!rail || indexLetters.length === 0) return;
      const rect = rail.getBoundingClientRect();
      const clampedY = Math.max(rect.top, Math.min(rect.bottom, clientY));
      const ratio = (clampedY - rect.top) / Math.max(1, rect.height);
      const idx = Math.min(
        indexLetters.length - 1,
        Math.max(0, Math.floor(ratio * indexLetters.length))
      );
      const letter = indexLetters[idx];
      setBubbleY(clampedY);

      if (letter !== activeLetter || !isScrubbing) {
        setActiveLetter(letter);
        setBubbleLetter(letter);
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          try {
            navigator.vibrate(6);
          } catch {
            // ignore unsupported
          }
        }
        scrollToLetter(letter);
      }
    },
    [indexLetters, activeLetter, isScrubbing, scrollToLetter]
  );

  const handleRailPointerDown = (e: PointerEvent) => {
    if (!canShowRail) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    setRailVisible(true);
    setIsScrubbing(true);
    pickLetterFromClientY(e.clientY);
  };

  const handleRailPointerMove = (e: PointerEvent) => {
    if (!isScrubbing) return;
    e.preventDefault();
    pickLetterFromClientY(e.clientY);
  };

  const handleRailPointerUp = () => {
    if (!isScrubbing) return;
    setIsScrubbing(false);
    bubbleTimerRef.current = window.setTimeout(() => {
      setBubbleLetter(null);
    }, 180);
    scheduleRailHide();
  };

  // Automatically load the next batch as the user scrolls near the bottom
  useEffect(() => {
    if (!hasMore) return;
    const sentinel = loadMoreRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) =>
            Math.min(prev + PAGE_SIZE, orderedItems.length)
          );
        }
      },
      { rootMargin: "320px 0px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, orderedItems.length]);

  const lengthOptions: { id: LengthFilter; label: string }[] = [
    { id: "all", label: t.filterAll },
    { id: "short", label: t.filterShort },
    { id: "long", label: t.filterLong },
  ];

  const categoryOptions: { id: CategoryFilter; label: string }[] = [
    { id: "all", label: t.categoryAll },
    { id: "with-audio", label: t.categoryWithAudio },
    { id: "lyrics-only", label: t.categoryLyricsOnly },
    { id: "downloaded", label: t.categoryDownloaded },
    { id: "has-translation", label: t.categoryHasTranslation },
  ];

  const activeFilterCount =
    (lengthFilter !== "all" ? 1 : 0) + (categoryFilter !== "all" ? 1 : 0);

  const lengthChipLabel =
    lengthFilter === "short"
      ? t.filterShort
      : lengthFilter === "long"
      ? t.filterLong
      : null;

  const categoryChipLabel =
    categoryOptions.find((c) => c.id === categoryFilter && c.id !== "all")
      ?.label ?? null;

  const buildRowMenu = (): {
    items: ActionSheetItem[];
    dangerItems: ActionSheetItem[];
  } => {
    if (!menuTarget) return { items: [], dangerItems: [] };
    const { muzmur, version } = menuTarget;
    const dlItem = { id: version.id, audio: version.audio };
    const isDl = downloads.isDownloaded(dlItem);
    const activeDl = downloads.activeDownloads[version.id];

    const menuItems: ActionSheetItem[] = [];

    if (version.audio) {
      menuItems.push({
        id: "play",
        label: t.play,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <path d="M8 5.14v14l11-7-11-7z" />
          </svg>
        ),
        onClick: () => {
          onPlayVersion(muzmur, version);
          setMenuTarget(null);
        },
      });
    }

    menuItems.push({
      id: "playlist",
      label: t.addToPlaylist,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      ),
      onClick: () => {
        setMenuTarget(null);
        onOpenAddToPlaylist(muzmur, version);
      },
    });

    if (version.audio) {
      menuItems.push({
        id: "download",
        label: activeDl
          ? t.downloading(Math.round(activeDl.progress * 100))
          : isDl
          ? t.removeDownload
          : t.download,
        active: isDl,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
        ),
        onClick: () => {
          if (activeDl) {
            downloads.cancelDownload(version.id);
          } else if (isDl) {
            void downloads.deleteDownload(dlItem);
          } else {
            void downloads.downloadItem(dlItem);
          }
          setMenuTarget(null);
        },
      });
    }

    if (isAdmin && onEditMuzmur) {
      menuItems.push({
        id: "edit",
        label: t.editMuzmur,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
        ),
        onClick: () => {
          setMenuTarget(null);
          onEditMuzmur(muzmur);
        },
      });
    }

    if (isAdmin && onMoveMuzmur) {
      menuItems.push({
        id: "move",
        label: t.moveIntoVersion,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M16 3h5v5" />
            <path d="M4 20L21 3" />
            <path d="M21 16v5h-5" />
            <path d="M15 15l6 6" />
          </svg>
        ),
        onClick: () => {
          setMenuTarget(null);
          onMoveMuzmur(muzmur);
        },
      });
    }

    const dangerItems: ActionSheetItem[] = [];
    if (isAdmin && onDeleteMuzmur) {
      dangerItems.push({
        id: "delete",
        label: t.deleteMuzmur,
        danger: true,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6" />
            <path d="M14 11v6" />
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
          </svg>
        ),
        onClick: () => {
          setMenuTarget(null);
          if (window.confirm(t.confirmDeleteMuzmur(muzmur.title))) {
            void onDeleteMuzmur(muzmur);
          }
        },
      });
    }

    return { items: menuItems, dangerItems };
  };

  const rowMenu = buildRowMenu();

  return (
    <main class="page-container">
      {profileName && (
        <div class="greeting-block">
          <span class="greeting-eyebrow">{t.greetingEyebrow}</span>
          <span class="greeting-name">{profileName}</span>
        </div>
      )}

      <div class="controls-block">
        <div class={`command-search-card ${searchFocused ? "focused" : ""}`}>
          <div class="command-search-inner">
            <svg
              class="command-search-icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="M21 21l-4.35-4.35" />
            </svg>
            <input
              type="text"
              inputMode="search"
              enterKeyHint="search"
              class="command-search-input"
              value={searchQuery}
              onInput={(e) => onSearchChange(e.currentTarget.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
            />
            {searchQuery && (
              <button
                type="button"
                class="command-search-clear"
                onClick={() => onSearchChange("")}
                aria-label={t.clearSearch}
              >
                ×
              </button>
            )}
            <button
              type="button"
              class={`command-filter-btn ${activeFilterCount > 0 ? "active" : ""}`}
              onClick={() => setFilterOpen(true)}
              aria-label={t.filterButton}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="7" y1="12" x2="17" y2="12" />
                <line x1="10" y1="18" x2="14" y2="18" />
              </svg>
              <span>{t.filterButton}</span>
              {activeFilterCount > 0 && (
                <span class="filter-count-badge">{activeFilterCount}</span>
              )}
            </button>
          </div>
          <div class="command-search-accent" aria-hidden="true" />
        </div>

        {(activeFilterCount > 0 || searchQuery) && (
          <div class="active-filters-row">
            {lengthChipLabel && (
              <button
                type="button"
                class="active-filter-chip"
                onClick={() => onLengthFilterChange("all")}
                aria-label={`${t.clearFilters}: ${lengthChipLabel}`}
              >
                <span>{lengthChipLabel}</span>
                <span class="chip-close" aria-hidden="true">×</span>
              </button>
            )}
            {categoryChipLabel && (
              <button
                type="button"
                class="active-filter-chip"
                onClick={() => onCategoryFilterChange("all")}
                aria-label={`${t.clearFilters}: ${categoryChipLabel}`}
              >
                <span>{categoryChipLabel}</span>
                <span class="chip-close" aria-hidden="true">×</span>
              </button>
            )}
            <span class="result-count">
              {t.muzmurCount(items.length, totalCount)}
            </span>
          </div>
        )}
      </div>

      {orderedItems.length === 0 ? (
        <div class="empty-state">
          <p class="empty-title">{t.noResultsTitle}</p>
          <p class="empty-hint">{t.noResultsHint}</p>
          <button
            type="button"
            class="primary-btn"
            onClick={() => {
              onSearchChange("");
              onLengthFilterChange("all");
              onCategoryFilterChange("all");
            }}
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <>
          {(() => {
            const groups: Array<{
              letter: string | null;
              items: MuzmurListItem[];
            }> = [];

            if (indexLetters.length >= 2) {
              for (const item of visibleItems) {
                const fam = getEthiopicFamily(item.muzmur.title);
                const bucket =
                  fam && ETHIOPIC_FAMILIES.includes(fam) ? fam : "#";
                const last = groups[groups.length - 1];
                if (last && last.letter === bucket) {
                  last.items.push(item);
                } else {
                  groups.push({ letter: bucket, items: [item] });
                }
              }
            } else {
              groups.push({ letter: null, items: visibleItems });
            }

            return (
              <div
                class={`muzmur-groups ${canShowRail ? "has-index-rail" : ""}`}
              >
                {groups.map((group, gIdx) => (
                  <section
                    key={group.letter ?? `group-${gIdx}`}
                    class="muzmur-group"
                  >
                    {group.letter && (
                      <div
                        ref={(el) => {
                          sectionRefs.current[group.letter!] = el;
                        }}
                        class="alpha-section-header"
                        aria-hidden="true"
                      >
                        <span class="alpha-section-letter">{group.letter}</span>
                        <span class="alpha-section-count">
                          {group.items.length}
                        </span>
                      </div>
                    )}
                    <ul class="muzmur-group-card" role="list">
                      {group.items.map(
                        ({ muzmur: m, matchedVersionId, previewLine }) => {
                          const fav = isFavorite(m);
                          const versions = getVersions(m);
                          const hasAudio = versions.some((v) =>
                            Boolean(v.audio)
                          );
                          const versionCount = versions.length;
                          const showPreview = Boolean(
                            searchQuery.trim() && previewLine
                          );
                          const defaultVersion =
                            (matchedVersionId
                              ? versions.find((v) => v.id === matchedVersionId)
                              : null) ?? versions[0];

                          return (
                            <li key={m.id} class="muzmur-group-item">
                              <button
                                type="button"
                                class="muzmur-row"
                                onClick={() =>
                                  onSelectMuzmur(m, matchedVersionId)
                                }
                              >
                                <div class="muzmur-row-main">
                                  <span class="muzmur-title">{m.title}</span>
                                  {showPreview && (
                                    <span class="muzmur-preview">
                                      {previewLine}
                                    </span>
                                  )}
                                </div>
                                {(versionCount > 1 || hasAudio) && (
                                  <div
                                    class="muzmur-row-badges"
                                    aria-hidden="true"
                                  >
                                    {hasAudio && (
                                      <span
                                        class="row-badge row-badge-audio"
                                        title={t.categoryWithAudio}
                                      >
                                        <svg
                                          width="12"
                                          height="12"
                                          viewBox="0 0 14 14"
                                          fill="currentColor"
                                        >
                                          <rect x="1.5" y="5" width="2.4" height="5.5" rx="1.2" opacity="0.7" />
                                          <rect x="5.8" y="2" width="2.4" height="10" rx="1.2" />
                                          <rect x="10.1" y="4" width="2.4" height="7" rx="1.2" opacity="0.85" />
                                        </svg>
                                      </span>
                                    )}
                                    {versionCount > 1 && (
                                      <span
                                        class="row-badge row-badge-versions"
                                        title={t.versionsLabel}
                                      >
                                        <svg
                                          width="11"
                                          height="11"
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="currentColor"
                                          stroke-width="2.2"
                                          stroke-linecap="round"
                                          stroke-linejoin="round"
                                        >
                                          <polygon points="12 2 2 7 12 12 22 7 12 2" />
                                          <polyline points="2 17 12 22 22 17" />
                                          <polyline points="2 12 12 17 22 12" />
                                        </svg>
                                        <span>{versionCount}</span>
                                      </span>
                                    )}
                                  </div>
                                )}
                              </button>
                              <div class="muzmur-group-actions">
                                <button
                                  type="button"
                                  class={`row-heart-btn ${fav ? "active" : ""}`}
                                  onClick={() => onToggleFavorite(m)}
                                  aria-label={
                                    fav ? t.favoriteRemove : t.favoriteAdd
                                  }
                                  aria-pressed={fav}
                                >
                                  <svg
                                    width="19"
                                    height="19"
                                    viewBox="0 0 24 24"
                                    fill={fav ? "currentColor" : "none"}
                                    stroke="currentColor"
                                    stroke-width="2"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    aria-hidden="true"
                                  >
                                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  class="row-more-btn"
                                  onClick={() =>
                                    setMenuTarget({
                                      muzmur: m,
                                      version: defaultVersion,
                                    })
                                  }
                                  aria-label={`${t.moreActions}: ${m.title}`}
                                >
                                  <svg
                                    width="19"
                                    height="19"
                                    viewBox="0 0 24 24"
                                    fill="currentColor"
                                    aria-hidden="true"
                                  >
                                    <circle cx="5" cy="12" r="2" />
                                    <circle cx="12" cy="12" r="2" />
                                    <circle cx="19" cy="12" r="2" />
                                  </svg>
                                </button>
                              </div>
                            </li>
                          );
                        }
                      )}
                    </ul>
                  </section>
                ))}
              </div>
            );
          })()}
          {hasMore && (
            <div ref={loadMoreRef} class="load-more-wrap">
              <button
                type="button"
                class="secondary-btn load-more-btn"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(prev + PAGE_SIZE, orderedItems.length)
                  )
                }
              >
                {t.loadMore(remainingCount)}
              </button>
            </div>
          )}

          {/* Samsung One UI style right-edge fast-scroll index rail */}
          {canShowRail && (
            <div
              class={`alpha-rail-wrap ${
                railVisible || isScrubbing ? "visible" : ""
              } ${isScrubbing ? "scrubbing" : ""}`}
              onPointerEnter={wakeRail}
            >
              <div
                ref={railRef}
                class="alpha-rail"
                role="navigation"
                aria-label="ሀ-ፈ"
                onPointerDown={handleRailPointerDown}
                onPointerMove={handleRailPointerMove}
                onPointerUp={handleRailPointerUp}
                onPointerCancel={handleRailPointerUp}
              >
                {indexLetters.map((ch) => (
                  <span
                    key={ch}
                    class={`alpha-rail-letter ${
                      activeLetter === ch ? "active" : ""
                    }`}
                  >
                    {ch}
                  </span>
                ))}
              </div>
            </div>
          )}

          {bubbleLetter && (
            <div
              class={`alpha-preview-bubble ${isScrubbing ? "active" : ""}`}
              style={{ top: `${bubbleY}px` }}
              aria-hidden="true"
            >
              {bubbleLetter}
            </div>
          )}
        </>
      )}

      {/* Filter Bottom Sheet */}
      <ActionSheet
        isOpen={filterOpen}
        title={t.filterTitle}
        closeLabel={t.done}
        hideCloseButton
        onClose={() => setFilterOpen(false)}
      >
        <div class="filter-sheet-accent" aria-hidden="true" />
        <div class="filter-sheet-body">
          <div class="filter-sheet-group">
            <span class="filter-sheet-eyebrow">{t.filterLengthHeading}</span>
            <div class="filter-segmented-track" role="group" aria-label={t.filterLengthHeading}>
              {lengthOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  class={`filter-segmented-btn ${lengthFilter === opt.id ? "active" : ""}`}
                  aria-pressed={lengthFilter === opt.id}
                  onClick={() => onLengthFilterChange(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div class="filter-sheet-group">
            <span class="filter-sheet-eyebrow">{t.filterCategoryHeading}</span>
            <div class="filter-chip-grid" role="group" aria-label={t.filterCategoryHeading}>
              {categoryOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  class={`filter-icon-chip ${categoryFilter === opt.id ? "active" : ""}`}
                  aria-pressed={categoryFilter === opt.id}
                  onClick={() => onCategoryFilterChange(opt.id)}
                >
                  {opt.id === "with-audio" && (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M9 18V5l12-2v13" />
                      <circle cx="6" cy="18" r="3" />
                      <circle cx="18" cy="16" r="3" />
                    </svg>
                  )}
                  {opt.id === "lyrics-only" && (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <line x1="4" y1="7" x2="20" y2="7" />
                      <line x1="4" y1="12" x2="16" y2="12" />
                      <line x1="4" y1="17" x2="12" y2="17" />
                    </svg>
                  )}
                  {opt.id === "downloaded" && (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  )}
                  {opt.id === "has-translation" && (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M5 8l6 6" />
                      <path d="M4 14l6-6 2-3" />
                      <path d="M2 5h12" />
                      <path d="M7 2h1" />
                      <path d="M22 22l-5-10-5 10" />
                      <path d="M14 18h6" />
                    </svg>
                  )}
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div class="filter-sheet-footer">
            <button
              type="button"
              class="filter-reset-btn"
              disabled={activeFilterCount === 0}
              onClick={() => {
                onLengthFilterChange("all");
                onCategoryFilterChange("all");
              }}
            >
              {t.clearFilters}
            </button>
            <button
              type="button"
              class="filter-apply-btn"
              onClick={() => setFilterOpen(false)}
            >
              {t.showFilteredCount(items.length)}
            </button>
          </div>
        </div>
      </ActionSheet>

      {/* Row ⋯ Action Sheet */}
      <ActionSheet
        isOpen={Boolean(menuTarget)}
        title={menuTarget?.muzmur.title ?? ""}
        closeLabel={t.cancel}
        onClose={() => setMenuTarget(null)}
        items={rowMenu.items}
        dangerItems={rowMenu.dangerItems}
      />
    </main>
  );
}
