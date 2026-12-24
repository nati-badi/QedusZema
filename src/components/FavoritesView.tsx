import { useState } from "preact/hooks";
import type { Muzmur, MuzmurVersion, PlayerTrack } from "../types";
import type { Strings } from "../i18n";
import type { DownloadsState } from "../hooks/useDownloads";
import { getAllPlayableTracks, getVersions } from "../utils/muzmur";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";

interface FavoritesViewProps {
  t: Strings;
  favorites: Muzmur[];
  onSelectMuzmur: (m: Muzmur) => void;
  onToggleFavorite: (m: Muzmur) => void;
  onPlayAll: (tracks: PlayerTrack[]) => void;
  onPlayVersion: (m: Muzmur, v: MuzmurVersion) => void;
  onOpenAddToPlaylist: (m: Muzmur, v: MuzmurVersion) => void;
  downloads: DownloadsState;
}

export function FavoritesView({
  t,
  favorites,
  onSelectMuzmur,
  onToggleFavorite,
  onPlayAll,
  onPlayVersion,
  onOpenAddToPlaylist,
  downloads,
}: FavoritesViewProps) {
  const [menuTarget, setMenuTarget] = useState<{
    muzmur: Muzmur;
    version: MuzmurVersion;
  } | null>(null);

  const playableTracks = getAllPlayableTracks(favorites);
  const hasPlayable = playableTracks.length > 0;

  const buildMenuItems = (): ActionSheetItem[] => {
    if (!menuTarget) return [];
    const { muzmur, version } = menuTarget;
    const dlItem = { id: version.id, audio: version.audio };
    const isDl = downloads.isDownloaded(dlItem);
    const activeDl = downloads.activeDownloads[version.id];

    const items: ActionSheetItem[] = [];
    if (version.audio) {
      items.push({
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
    items.push({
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
      items.push({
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
          if (activeDl) downloads.cancelDownload(version.id);
          else if (isDl) void downloads.deleteDownload(dlItem);
          else void downloads.downloadItem(dlItem);
          setMenuTarget(null);
        },
      });
    }
    return items;
  };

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
        <ul class="muzmur-group-card" role="list">
          {favorites.map((m) => {
            const versions = getVersions(m);
            const defaultVersion = versions[0];
            const hasAudio = versions.some((v) => Boolean(v.audio));
            return (
              <li key={m.id} class="muzmur-group-item">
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
                <div class="muzmur-group-actions">
                  <button
                    type="button"
                    class="row-heart-btn active"
                    onClick={() => onToggleFavorite(m)}
                    aria-label={t.favoriteRemove}
                  >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" aria-hidden="true">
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
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <circle cx="5" cy="12" r="2" />
                      <circle cx="12" cy="12" r="2" />
                      <circle cx="19" cy="12" r="2" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ActionSheet
        isOpen={Boolean(menuTarget)}
        title={menuTarget?.muzmur.title ?? ""}
        closeLabel={t.cancel}
        onClose={() => setMenuTarget(null)}
        items={buildMenuItems()}
      />
    </main>
  );
}
