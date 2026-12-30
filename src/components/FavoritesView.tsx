import { useCallback, useMemo, useRef } from "preact/hooks";
import type { Muzmur, PlayerTrack } from "../types";
import type { Strings } from "../i18n";
import { getAllPlayableTracks, getVersions } from "../utils/muzmur";
import { AlphaIndexRail, getAlphaGroupKey } from "./AlphaIndexRail";

interface FavoritesViewProps {
  t: Strings;
  favorites: Muzmur[];
  onSelectMuzmur: (m: Muzmur) => void;
  onPlayAll: (tracks: PlayerTrack[]) => void;
}

export function FavoritesView({
  t,
  favorites,
  onSelectMuzmur,
  onPlayAll,
}: FavoritesViewProps) {
  const playableTracks = getAllPlayableTracks(favorites);
  const hasPlayable = playableTracks.length > 0;
  const itemRefs = useRef<Record<string, HTMLLIElement | null>>({});

  const { indexLetters, firstIndexByLetter } = useMemo(() => {
    const letters: string[] = [];
    const map = new Map<string, string>();
    for (const m of favorites) {
      const key = getAlphaGroupKey(m.title);
      if (!map.has(key)) {
        map.set(key, m.id);
        letters.push(key);
      }
    }
    return { indexLetters: letters, firstIndexByLetter: map };
  }, [favorites]);

  const handleSelectLetter = useCallback(
    (letter: string) => {
      const id = firstIndexByLetter.get(letter);
      if (!id) return;
      const el = itemRefs.current[id];
      if (el) {
        const top = el.getBoundingClientRect().top + window.scrollY - 72;
        window.scrollTo({ top: Math.max(0, top), behavior: "auto" });
      }
    },
    [firstIndexByLetter]
  );

  const canShowRail = favorites.length >= 30 && indexLetters.length >= 3;

  return (
    <main class="page-container">
      <div class="section-header">
        <h2 class="section-title">{t.favoritesTitle}</h2>
        {hasPlayable && (
          <button
            type="button"
            class="lyrics-play-btn"
            onClick={() => onPlayAll(playableTracks)}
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
        <ul
          class={`muzmur-group-card ${canShowRail ? "has-index-rail" : ""}`}
          role="list"
        >
          {favorites.map((m) => {
            const versions = getVersions(m);
            const hasAudio = versions.some((v) => Boolean(v.audio));
            return (
              <li
                key={m.id}
                ref={(el) => {
                  itemRefs.current[m.id] = el;
                }}
                class="muzmur-group-item"
              >
                <button
                  type="button"
                  class="muzmur-row"
                  onClick={() => onSelectMuzmur(m)}
                >
                  <div class="muzmur-row-main">
                    <span class="muzmur-title">{m.title}</span>
                  </div>
                  {hasAudio && (
                    <div class="muzmur-row-badges" aria-hidden="true">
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
                    </div>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {canShowRail && (
        <AlphaIndexRail
          letters={indexLetters}
          onSelectLetter={handleSelectLetter}
        />
      )}
    </main>
  );
}
