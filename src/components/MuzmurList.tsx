import type { LengthFilter, Muzmur } from "../types";
import type { Strings } from "../i18n";
import { getMuzmurLengths, getVersions } from "../utils/muzmur";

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
  onSelectMuzmur: (m: Muzmur, versionId?: string) => void;
  isFavorite: (m: Muzmur) => boolean;
  onToggleFavorite: (m: Muzmur) => void;
  profileName: string;
}

export function MuzmurList({
  t,
  items,
  totalCount,
  searchQuery,
  onSearchChange,
  lengthFilter,
  onLengthFilterChange,
  onSelectMuzmur,
  isFavorite,
  onToggleFavorite,
  profileName,
}: MuzmurListProps) {
  const filters: { id: LengthFilter; label: string }[] = [
    { id: "all", label: t.filterAll },
    { id: "short", label: t.filterShort },
    { id: "long", label: t.filterLong },
  ];

  return (
    <main class="page-container">
      {profileName && (
        <p class="greeting-line">{t.greeting(profileName)}</p>
      )}
      <div class="controls-block">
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

        <div class="filter-row" role="tablist" aria-label="Length filter">
          {filters.map((f) => {
            const active = lengthFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                class={`filter-pill ${active ? "active" : ""}`}
                onClick={() => onLengthFilterChange(f.id)}
              >
                {f.label}
              </button>
            );
          })}
          <span class="result-count">{t.muzmurCount(items.length, totalCount)}</span>
        </div>
      </div>

      {items.length === 0 ? (
        <div class="empty-state">
          <p class="empty-title">{t.noResultsTitle}</p>
          <p class="empty-hint">{t.noResultsHint}</p>
          <button
            type="button"
            class="primary-btn"
            onClick={() => {
              onSearchChange("");
              onLengthFilterChange("all");
            }}
          >
            {t.clearFilters}
          </button>
        </div>
      ) : (
        <ul class="muzmur-list" role="list">
          {items.map(({ muzmur: m, matchedVersionId, previewLine }) => {
            const fav = isFavorite(m);
            const versions = getVersions(m);
            const lengths = getMuzmurLengths(m);
            const preview = previewLine ?? m.refrain[0];

            return (
              <li key={m.id} class="muzmur-row-wrap">
                <button
                  type="button"
                  class="muzmur-row"
                  onClick={() => onSelectMuzmur(m, matchedVersionId)}
                >
                  <div class="muzmur-row-main">
                    <span class="muzmur-title">{m.title}</span>
                    {preview && (
                      <span class="muzmur-preview">{preview}</span>
                    )}
                  </div>
                  <div class="muzmur-row-meta">
                    {versions.length > 1 && (
                      <span class="version-count-badge">
                        {t.versionsCount(versions.length)}
                      </span>
                    )}
                    {lengths.map((len) => (
                      <span key={len} class={`length-badge ${len}`}>
                        {len === "short" ? t.shortLabel : t.longLabel}
                      </span>
                    ))}
                  </div>
                </button>
                <button
                  type="button"
                  class={`row-heart-btn ${fav ? "active" : ""}`}
                  onClick={() => onToggleFavorite(m)}
                  aria-label={fav ? t.favoriteRemove : t.favoriteAdd}
                  title={fav ? t.favoriteRemove : t.favoriteAdd}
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
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
