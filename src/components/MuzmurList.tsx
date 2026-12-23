import { useEffect, useRef, useState } from "preact/hooks";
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
  const [letterFilter, setLetterFilter] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const [menuTarget, setMenuTarget] = useState<{
    muzmur: Muzmur;
    version: MuzmurVersion;
  } | null>(null);

  // Reset letter filter when user types a search query
  useEffect(() => {
    if (searchQuery.trim()) setLetterFilter(null);
  }, [searchQuery]);

  // Reset batch size whenever search or filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [searchQuery, lengthFilter, categoryFilter, letterFilter]);

  const activeItems = letterFilter
    ? items.filter((it) => getEthiopicFamily(it.muzmur.title) === letterFilter)
    : items;

  const hasMore = visibleCount < activeItems.length;
  const remainingCount = activeItems.length - visibleCount;
  const visibleItems = hasMore ? activeItems.slice(0, visibleCount) : activeItems;

  // Automatically load the next batch as the user scrolls near the bottom
  useEffect(() => {
    if (!hasMore) return;
    const sentinel = loadMoreRef.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) =>
            Math.min(prev + PAGE_SIZE, activeItems.length)
          );
        }
      },
      { rootMargin: "320px 0px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, activeItems.length]);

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
        <p class="greeting-line">{t.greeting(profileName)}</p>
      )}

      <div class="controls-block">
        <div class="search-filter-bar">
          <div class="search-box">
            <svg
              class="search-icon"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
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
              class="search-input"
              value={searchQuery}
              onInput={(e) => onSearchChange(e.currentTarget.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchPlaceholder}
            />
            {searchQuery && (
              <button
                type="button"
                class="search-clear"
                onClick={() => onSearchChange("")}
                aria-label={t.clearSearch}
              >
                ×
              </button>
            )}
          </div>

          <button
            type="button"
            class={`filter-trigger-btn ${activeFilterCount > 0 ? "active" : ""}`}
            onClick={() => setFilterOpen(true)}
            aria-label={t.filterButton}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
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
        {!searchQuery.trim() && items.length > 30 && (
          <div class="alpha-jump-bar" role="navigation" aria-label="ሀ-ፐ">
            <button
              type="button"
              class={`alpha-pill ${letterFilter === null ? "active" : ""}`}
              onClick={() => setLetterFilter(null)}
            >
              {t.filterAll}
            </button>
            {ETHIOPIC_FAMILIES.map((ch) => (
              <button
                key={ch}
                type="button"
                class={`alpha-pill ${letterFilter === ch ? "active" : ""}`}
                onClick={() =>
                  setLetterFilter((prev) => (prev === ch ? null : ch))
                }
              >
                {ch}
              </button>
            ))}
          </div>
        )}
      </div>

      {activeItems.length === 0 ? (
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
              setLetterFilter(null);
            }}
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <>
          <ul class="muzmur-list" role="list">
            {visibleItems.map(({ muzmur: m, matchedVersionId, previewLine }) => {
              const fav = isFavorite(m);
              const versions = getVersions(m);
              const hasAudio = versions.some((v) => Boolean(v.audio));
              const versionCount = versions.length;
              const showPreview = Boolean(searchQuery.trim() && previewLine);
              const defaultVersion =
                (matchedVersionId
                  ? versions.find((v) => v.id === matchedVersionId)
                  : null) ?? versions[0];

              return (
                <li key={m.id} class="muzmur-row-wrap">
                  <button
                    type="button"
                    class="muzmur-row"
                    onClick={() => onSelectMuzmur(m, matchedVersionId)}
                  >
                    <div class="muzmur-row-main">
                      <span class="muzmur-title">{m.title}</span>
                      {showPreview && (
                        <span class="muzmur-preview">{previewLine}</span>
                      )}
                    </div>
                    {(versionCount > 1 || hasAudio) && (
                      <div class="muzmur-row-badges" aria-hidden="true">
                        {hasAudio && (
                          <span class="row-badge row-badge-audio" title={t.categoryWithAudio}>
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                              <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                            </svg>
                          </span>
                        )}
                        {versionCount > 1 && (
                          <span class="row-badge row-badge-versions" title={t.versionsLabel}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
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
                  <button
                    type="button"
                    class={`row-heart-btn ${fav ? "active" : ""}`}
                    onClick={() => onToggleFavorite(m)}
                    aria-label={fav ? t.favoriteRemove : t.favoriteAdd}
                    aria-pressed={fav}
                  >
                    <svg
                      width="20"
                      height="20"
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
                      setMenuTarget({ muzmur: m, version: defaultVersion })
                    }
                    aria-label={`${t.moreActions}: ${m.title}`}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <circle cx="5" cy="12" r="2" />
                      <circle cx="12" cy="12" r="2" />
                      <circle cx="19" cy="12" r="2" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ul>
          {hasMore && (
            <div ref={loadMoreRef} class="load-more-wrap">
              <button
                type="button"
                class="secondary-btn load-more-btn"
                onClick={() =>
                  setVisibleCount((prev) =>
                    Math.min(prev + PAGE_SIZE, items.length)
                  )
                }
              >
                {t.loadMore(remainingCount)}
              </button>
            </div>
          )}
        </>
      )}

      {/* Filter Bottom Sheet */}
      <ActionSheet
        isOpen={filterOpen}
        title={t.filterTitle}
        closeLabel={t.done}
        onClose={() => setFilterOpen(false)}
      >
        <div class="filter-sheet-body">
          <div class="filter-sheet-group">
            <span class="field-label">{t.filterLengthHeading}</span>
            <div class="filter-chip-grid" role="group" aria-label={t.filterLengthHeading}>
              {lengthOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  class={`filter-pill ${lengthFilter === opt.id ? "active" : ""}`}
                  aria-pressed={lengthFilter === opt.id}
                  onClick={() => onLengthFilterChange(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div class="filter-sheet-group">
            <span class="field-label">{t.filterCategoryHeading}</span>
            <div class="filter-chip-grid" role="group" aria-label={t.filterCategoryHeading}>
              {categoryOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  class={`filter-pill ${categoryFilter === opt.id ? "active" : ""}`}
                  aria-pressed={categoryFilter === opt.id}
                  onClick={() => onCategoryFilterChange(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div class="filter-sheet-footer">
            <button
              type="button"
              class="secondary-btn"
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
              class="primary-btn"
              onClick={() => setFilterOpen(false)}
            >
              {t.done}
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
