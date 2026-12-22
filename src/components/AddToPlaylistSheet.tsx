import { useEffect, useState } from "preact/hooks";
import type { Muzmur, Playlist } from "../types";
import type { Strings } from "../i18n";

interface AddToPlaylistSheetProps {
  t: Strings;
  muzmur: Muzmur | null;
  playlists: Playlist[];
  onClose: () => void;
  onToggleInPlaylist: (playlistId: string, muzmurId: string) => void;
  onCreatePlaylist: (name: string, initialMuzmurId?: string) => Playlist | null;
}

export function AddToPlaylistSheet({
  t,
  muzmur,
  playlists,
  onClose,
  onToggleInPlaylist,
  onCreatePlaylist,
}: AddToPlaylistSheetProps) {
  const [newName, setNewName] = useState("");

  useEffect(() => {
    if (!muzmur) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [muzmur, onClose]);

  if (!muzmur) return null;

  const handleCreate = (e: Event) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName, muzmur.id);
    setNewName("");
  };

  return (
    <div
      class="player-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t.addToPlaylist}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="modal-sheet">
        <div class="sheet-grabber" aria-hidden="true" />
        <div class="modal-sheet-header">
          <h3 class="modal-sheet-title">{t.addToPlaylist}</h3>
          <button
            type="button"
            class="sheet-icon-btn"
            onClick={onClose}
            aria-label={t.cancel}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <p class="modal-sheet-subtitle">{muzmur.title}</p>

        {playlists.length > 0 && (
          <ul class="sheet-playlist-list" role="list">
            {playlists.map((pl) => {
              const checked = pl.muzmurIds.includes(muzmur.id);
              return (
                <li key={pl.id}>
                  <button
                    type="button"
                    class={`sheet-playlist-row ${checked ? "checked" : ""}`}
                    onClick={() => onToggleInPlaylist(pl.id, muzmur.id)}
                    aria-pressed={checked}
                  >
                    <span class="sheet-playlist-check" aria-hidden="true">
                      {checked ? "✓" : "+"}
                    </span>
                    <span class="sheet-playlist-name">{pl.name}</span>
                    <span class="sheet-playlist-count">
                      {t.playlistCount(pl.muzmurIds.length)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <form class="inline-form" onSubmit={handleCreate}>
          <label class="sr-only" for="quick-playlist-name">
            {t.playlistNameLabel}
          </label>
          <input
            id="quick-playlist-name"
            type="text"
            class="text-input"
            value={newName}
            onInput={(e) => setNewName(e.currentTarget.value)}
            placeholder={t.playlistNamePlaceholder}
          />
          <button
            type="submit"
            class="primary-btn compact"
            disabled={!newName.trim()}
          >
            {t.create}
          </button>
        </form>
      </div>
    </div>
  );
}
