import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { Muzmur, MuzmurVersion, Playlist } from "../types";
import type { Strings } from "../i18n";
import { getVersions } from "../utils/muzmur";
import { useSheetSwipeDismiss } from "../hooks/useSheetSwipeDismiss";
import { useBackButton } from "../hooks/useBackButton";
import { PlaylistCover } from "./PlaylistCover";

export interface PlaylistSheetTarget {
  muzmur: Muzmur;
  version: MuzmurVersion;
}

interface AddToPlaylistSheetProps {
  t: Strings;
  target: PlaylistSheetTarget | null;
  playlists: Playlist[];
  builtInPlaylists?: Playlist[];
  originalBuiltInPlaylists?: Playlist[];
  isAdmin?: boolean;
  onClose: () => void;
  onToggleInPlaylist: (playlistId: string, versionId: string, muzmurId?: string) => void;
  onCreatePlaylist: (name: string, initialVersionId?: string) => Playlist | null;
}

export function AddToPlaylistSheet({
  t,
  target,
  playlists,
  builtInPlaylists = [],
  originalBuiltInPlaylists = [],
  isAdmin = false,
  onClose,
  onToggleInPlaylist,
  onCreatePlaylist,
}: AddToPlaylistSheetProps) {
  const [newName, setNewName] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [tab, setTab] = useState<"mine" | "builtin">("mine");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const sheetSwipe = useSheetSwipeDismiss(Boolean(target), onClose);
  useBackButton(Boolean(target), onClose, "playlist-sheet");

  // Exclude folder-only parent built-in playlists that just group sub-playlists
  const selectableBuiltIns = useMemo(() => {
    const parentIds = new Set(
      builtInPlaylists.map((p) => p.parentId).filter((id): id is string => Boolean(id))
    );
    return builtInPlaylists.filter((p) => !parentIds.has(p.id));
  }, [builtInPlaylists]);

  useEffect(() => {
    if (!target) {
      setShowCreate(false);
      setNewName("");
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, onClose]);

  useEffect(() => {
    if (showCreate) {
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [showCreate]);

  if (!target) return null;

  const { muzmur, version } = target;
  const isMulti = getVersions(muzmur).length > 1;
  const subtitle = isMulti
    ? `${muzmur.title} · ${version.label}`
    : muzmur.title;

  const visiblePlaylists = tab === "builtin" ? selectableBuiltIns : playlists;

  const handleCreate = (e: Event) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName, version.id);
    setNewName("");
    setShowCreate(false);
    setTab("mine");
  };

  return (
    <div
      class="player-backdrop"
      style={sheetSwipe.backdropStyle}
      role="dialog"
      aria-modal="true"
      aria-label={t.addToPlaylist}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={sheetSwipe.sheetRef}
        class={`modal-sheet ${sheetSwipe.sheetClassName}`}
        style={sheetSwipe.sheetStyle}
        onClickCapture={sheetSwipe.onClickCapture}
      >
        <div class="sheet-grabber" aria-hidden="true" />
        <div class="modal-sheet-header">
          <div class="action-sheet-heading">
            <h3 class="modal-sheet-title">{t.addToPlaylist}</h3>
            <p class="modal-sheet-subtitle">{subtitle}</p>
          </div>
          <button
            type="button"
            class={`sheet-new-pill ${showCreate ? "active" : ""}`}
            onClick={() => setShowCreate((v) => !v)}
            aria-expanded={showCreate}
          >
            {showCreate ? t.cancel : `+ ${t.newPlaylist}`}
          </button>
        </div>

        {showCreate && (
          <form class="inline-form sheet-create-form" onSubmit={handleCreate}>
            <label class="sr-only" for="quick-playlist-name">
              {t.playlistNameLabel}
            </label>
            <input
              ref={inputRef}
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
        )}

        {selectableBuiltIns.length > 0 && (
          <div class="sheet-playlist-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "mine"}
              class={`text-size-seg-btn ${tab === "mine" ? "active" : ""}`}
              onClick={() => setTab("mine")}
            >
              {t.playlistsTabMine} ({playlists.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "builtin"}
              class={`text-size-seg-btn ${tab === "builtin" ? "active" : ""}`}
              onClick={() => setTab("builtin")}
            >
              {t.playlistsTabBuiltIn} ({selectableBuiltIns.length})
            </button>
          </div>
        )}

        {visiblePlaylists.length > 0 ? (
          <ul class="sheet-playlist-list" role="list">
            {visiblePlaylists.map((pl) => {
              const checked =
                pl.muzmurIds.includes(version.id) ||
                pl.muzmurIds.includes(muzmur.id);
              const origBuiltIn =
                tab === "builtin"
                  ? originalBuiltInPlaylists.find((p) => p.id === pl.id)
                  : undefined;
              const isLockedBuiltIn =
                !isAdmin &&
                Boolean(
                  origBuiltIn &&
                    (origBuiltIn.muzmurIds.includes(version.id) ||
                      origBuiltIn.muzmurIds.includes(muzmur.id))
                );
              return (
                <li key={pl.id}>
                  <button
                    type="button"
                    class={`sheet-playlist-row ${checked ? "checked" : ""} ${
                      isLockedBuiltIn ? "is-locked" : ""
                    }`}
                    disabled={isLockedBuiltIn}
                    onClick={() => onToggleInPlaylist(pl.id, version.id, muzmur.id)}
                    aria-pressed={checked}
                  >
                    <PlaylistCover cover={pl.cover} id={pl.id} size="sm" />
                    <span class="sheet-playlist-meta">
                      <span class="sheet-playlist-name">{pl.name}</span>
                      <span class="sheet-playlist-count">
                        {t.playlistCount(pl.muzmurIds.length)}
                      </span>
                    </span>
                    <span class="sheet-playlist-check" aria-hidden="true">
                      {checked && (
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="3"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <div class="sheet-playlist-empty">
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => setShowCreate(true)}
            >
              + {t.newPlaylist}
            </button>
          </div>
        )}

        <button type="button" class="primary-btn sheet-done-btn" onClick={onClose}>
          {t.done}
        </button>
      </div>
    </div>
  );
}
