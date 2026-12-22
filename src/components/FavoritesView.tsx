import type { Muzmur } from "../types";
import type { Strings } from "../i18n";

interface FavoritesViewProps {
  t: Strings;
  favorites: Muzmur[];
  onSelectMuzmur: (m: Muzmur) => void;
  onToggleFavorite: (id: string) => void;
  onPlayAll: (tracks: Muzmur[]) => void;
}

export function FavoritesView({
  t,
  favorites,
  onSelectMuzmur,
  onToggleFavorite,
  onPlayAll,
}: FavoritesViewProps) {
  const hasPlayable = favorites.some((m) => Boolean(m.audio));

  return (
    <main class="page-container">
      <div class="section-header">
        <h2 class="section-title">{t.favoritesTitle}</h2>
        {hasPlayable && (
          <button
            type="button"
            class="lyrics-play-btn"
            onClick={() => onPlayAll(favorites)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M8 5.14v14l11-7-11-7z" />
            </svg>
            <span>{t.playAll}</span>
          </button>
        )}
      </div>

      {favorites.length === 0 ? (
        <div class="empty-state">
          <p class="empty-title">{t.favoritesEmptyTitle}</p>
          <p class="empty-hint">{t.favoritesEmptyHint}</p>
        </div>
      ) : (
        <ul class="muzmur-list" role="list">
          {favorites.map((m) => (
              <li key={m.id} class="muzmur-row-wrap">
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
                    <span class={`length-badge ${m.length}`}>
                      {m.length === "short" ? t.shortLabel : t.longLabel}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  class="row-heart-btn active"
                  onClick={() => onToggleFavorite(m.id)}
                  aria-label={t.favoriteRemove}
                  title={t.favoriteRemove}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                  </svg>
                </button>
              </li>
          ))}
        </ul>
      )}
    </main>
  );
}
