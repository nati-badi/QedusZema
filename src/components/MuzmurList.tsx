import type { LengthFilter, Muzmur } from "../types";
import type { Strings } from "../i18n";
import type { DownloadsState } from "../hooks/useDownloads";

interface MuzmurListProps {
  t: Strings;
  muzmurs: Muzmur[];
  totalCount: number;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  lengthFilter: LengthFilter;
  onLengthFilterChange: (f: LengthFilter) => void;
  onSelectMuzmur: (m: Muzmur) => void;
  downloads: DownloadsState;
}

export function MuzmurList({
  t,
  muzmurs,
  totalCount,
  searchQuery,
  onSearchChange,
  lengthFilter,
  onLengthFilterChange,
  onSelectMuzmur,
  downloads,
}: MuzmurListProps) {
  const filters: { id: LengthFilter; label: string }[] = [
    { id: "all", label: t.filterAll },
    { id: "short", label: t.filterShort },
    { id: "long", label: t.filterLong },
  ];

  return (
    <main class="page-container">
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
            type="search"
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
          <span class="result-count">{t.muzmurCount(muzmurs.length, totalCount)}</span>
        </div>
      </div>

      {muzmurs.length === 0 ? (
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
          {muzmurs.map((m) => {
            const downloaded = downloads.isDownloaded(m);
            const activeDl = downloads.activeDownloads[m.id];

            return (
              <li key={m.id}>
                <button
                  type="button"
                  class="muzmur-row"
                  onClick={() => onSelectMuzmur(m)}
                >
                  <div class="muzmur-row-main">
                    <span class="muzmur-title">{m.title}</span>
                    {m.refrain[0] && (
                      <span class="muzmur-preview">{m.refrain[0]}</span>
                    )}
                  </div>
                  <div class="muzmur-row-meta">
                    {activeDl ? (
                      <span class="dl-status-pill downloading">
                        {Math.round(activeDl.progress * 100)}%
                      </span>
                    ) : downloaded ? (
                      <span
                        class="dl-status-icon downloaded"
                        title={t.downloaded}
                        aria-label={t.downloaded}
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.5"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                      </span>
                    ) : null}
                    <span class={`length-badge ${m.length}`}>
                      {m.length === "short" ? t.shortLabel : t.longLabel}
                    </span>
                    <svg
                      class="row-chevron"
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
                      <path d="M9 18l6-6-6-6" />
                    </svg>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
