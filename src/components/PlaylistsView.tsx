import { useMemo, useRef, useState } from "preact/hooks";
import type { Muzmur, MuzmurVersion, PlayerTrack, Playlist } from "../types";
import type { Strings } from "../i18n";
import { findVersionById, getVersions, toPlayerTrack } from "../utils/muzmur";

interface PlaylistsViewProps {
  t: Strings;
  playlists: Playlist[];
  muzmurs: Muzmur[];
  onCreatePlaylist: (name: string) => Playlist | null;
  onRenamePlaylist: (id: string, name: string) => void;
  onDeletePlaylist: (id: string) => void;
  onRemoveFromPlaylist: (playlistId: string, muzmurId: string) => void;
  onReorderInPlaylist: (playlistId: string, fromIndex: number, toIndex: number) => void;
  onSelectMuzmur: (m: Muzmur, versionId?: string) => void;
  onPlayAll: (tracks: PlayerTrack[]) => void;
}

interface ResolvedPlaylistEntry {
  storedId: string;
  muzmur: Muzmur;
  version: MuzmurVersion;
}

export function PlaylistsView({
  t,
  playlists,
  muzmurs,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onRemoveFromPlaylist,
  onReorderInPlaylist,
  onSelectMuzmur,
  onPlayAll,
}: PlaylistsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [reorderMode, setReorderMode] = useState(false);

  // Pointer-based drag & reorder state (works on mobile touch & desktop mouse)
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const overIndexRef = useRef<number | null>(null);

  const selectedPlaylist = useMemo(
    () => (selectedId ? playlists.find((p) => p.id === selectedId) ?? null : null),
    [playlists, selectedId]
  );

  const handleCreate = (e: Event) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName);
    setNewName("");
  };

  const handleRenameSubmit = (e: Event) => {
    e.preventDefault();
    if (!renamingId || !renameValue.trim()) return;
    onRenamePlaylist(renamingId, renameValue);
    setRenamingId(null);
    setRenameValue("");
  };

  const handleDelete = (pl: Playlist) => {
    if (window.confirm(t.confirmDeletePlaylist(pl.name))) {
      onDeletePlaylist(pl.id);
      if (selectedId === pl.id) setSelectedId(null);
    }
  };

  const handleDragStart = (idx: number, e: PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragIndexRef.current = idx;
    overIndexRef.current = idx;
    setDragIndex(idx);
    setOverIndex(idx);
  };

  const handleDragMove = (e: PointerEvent) => {
    if (dragIndexRef.current === null || !listRef.current) return;
    const rows = Array.from(listRef.current.children) as HTMLElement[];
    const y = e.clientY;
    let target = dragIndexRef.current;

    for (let i = 0; i < rows.length; i++) {
      const rect = rows[i].getBoundingClientRect();
      const mid = rect.top + rect.height / 2;
      if (y < mid) {
        target = i;
        break;
      }
      target = i;
    }

    if (target !== overIndexRef.current) {
      overIndexRef.current = target;
      setOverIndex(target);
    }
  };

  const handleDragEnd = (playlistId: string) => {
    const from = dragIndexRef.current;
    const to = overIndexRef.current;
    dragIndexRef.current = null;
    overIndexRef.current = null;
    setDragIndex(null);
    setOverIndex(null);

    if (from !== null && to !== null && from !== to) {
      onReorderInPlaylist(playlistId, from, to);
    }
  };

  if (selectedPlaylist) {
    const items: ResolvedPlaylistEntry[] = [];
    for (const storedId of selectedPlaylist.muzmurIds) {
      const found = findVersionById(muzmurs, storedId);
      if (found) {
        items.push({ storedId, muzmur: found.muzmur, version: found.version });
      }
    }

    const playableTracks = items
      .map((entry) => toPlayerTrack(entry.muzmur, entry.version))
      .filter((tr): tr is PlayerTrack => Boolean(tr));

    return (
      <main class="page-container">
        <div class="playlist-detail-top">
          <button
            type="button"
            class="icon-text-btn"
            onClick={() => {
              setSelectedId(null);
              setReorderMode(false);
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <span>{t.playlistsTitle}</span>
          </button>

          <div class="playlist-detail-actions">
            {items.length > 1 && (
              <button
                type="button"
                class={`dl-action-btn ${reorderMode ? "primary" : ""}`}
                onClick={() => setReorderMode((v) => !v)}
                aria-pressed={reorderMode}
              >
                {reorderMode ? t.done : t.reorder}
              </button>
            )}
            <button
              type="button"
              class="dl-action-btn"
              onClick={() => {
                setRenamingId(selectedPlaylist.id);
                setRenameValue(selectedPlaylist.name);
              }}
            >
              {t.rename}
            </button>
            <button
              type="button"
              class="dl-action-btn danger"
              onClick={() => handleDelete(selectedPlaylist)}
            >
              {t.delete}
            </button>
          </div>
        </div>

        {renamingId === selectedPlaylist.id ? (
          <form class="inline-form" onSubmit={handleRenameSubmit}>
            <label class="sr-only" for="rename-playlist-input">
              {t.playlistNameLabel}
            </label>
            <input
              id="rename-playlist-input"
              type="text"
              class="text-input"
              value={renameValue}
              onInput={(e) => setRenameValue(e.currentTarget.value)}
            />
            <button type="submit" class="primary-btn compact" disabled={!renameValue.trim()}>
              {t.save}
            </button>
            <button
              type="button"
              class="secondary-btn compact"
              onClick={() => setRenamingId(null)}
            >
              {t.cancel}
            </button>
          </form>
        ) : (
          <div class="section-header">
            <div>
              <h2 class="section-title">{selectedPlaylist.name}</h2>
              <span class="meta-note">{t.playlistCount(items.length)}</span>
            </div>
            <div class="playlist-play-actions">
              {playableTracks.length > 0 && (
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
          </div>
        )}

        {items.length === 0 ? (
          <div class="empty-state">
            <p class="empty-hint">{t.playlistEmptyHint}</p>
          </div>
        ) : (
          <ul class="muzmur-list" role="list" ref={listRef}>
            {items.map((entry, idx) => {
              const { storedId, muzmur: m, version: v } = entry;
              const isMulti = getVersions(m).length > 1;
              const isDragging = dragIndex === idx;
              const isDropTarget =
                dragIndex !== null && overIndex === idx && dragIndex !== idx;

              return (
                <li
                  key={`${storedId}_${idx}`}
                  class={`playlist-item-row ${isDragging ? "dragging" : ""} ${isDropTarget ? "drop-target" : ""}`}
                >
                  <button
                    type="button"
                    class="drag-handle"
                    aria-label={t.reorder}
                    onPointerDown={(e) => handleDragStart(idx, e)}
                    onPointerMove={handleDragMove}
                    onPointerUp={() => handleDragEnd(selectedPlaylist.id)}
                    onPointerCancel={() => handleDragEnd(selectedPlaylist.id)}
                    onKeyDown={(e) => {
                      if (e.key === "ArrowUp" && idx > 0) {
                        e.preventDefault();
                        onReorderInPlaylist(selectedPlaylist.id, idx, idx - 1);
                      } else if (e.key === "ArrowDown" && idx < items.length - 1) {
                        e.preventDefault();
                        onReorderInPlaylist(selectedPlaylist.id, idx, idx + 1);
                      }
                    }}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <circle cx="9" cy="6" r="1.6" />
                      <circle cx="15" cy="6" r="1.6" />
                      <circle cx="9" cy="12" r="1.6" />
                      <circle cx="15" cy="12" r="1.6" />
                      <circle cx="9" cy="18" r="1.6" />
                      <circle cx="15" cy="18" r="1.6" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    class="muzmur-row"
                    onClick={() => onSelectMuzmur(m, v.id)}
                  >
                    <div class="muzmur-row-main">
                      <span class="muzmur-title-line">
                        <span class="muzmur-title">{v.title || m.title}</span>
                        {isMulti && (
                          <span class="version-badge">{v.label}</span>
                        )}
                      </span>
                      {v.refrain[0] && (
                        <span class="muzmur-preview">{v.refrain[0]}</span>
                      )}
                    </div>
                  </button>
                  {reorderMode ? (
                    <div class="reorder-btn-group">
                      <button
                        type="button"
                        class="mini-icon-btn"
                        disabled={idx === 0}
                        onClick={() => onReorderInPlaylist(selectedPlaylist.id, idx, idx - 1)}
                        aria-label={t.moveUp}
                        title={t.moveUp}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        class="mini-icon-btn"
                        disabled={idx === items.length - 1}
                        onClick={() => onReorderInPlaylist(selectedPlaylist.id, idx, idx + 1)}
                        aria-label={t.moveDown}
                        title={t.moveDown}
                      >
                        ↓
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      class="mini-icon-btn danger"
                      onClick={() => onRemoveFromPlaylist(selectedPlaylist.id, storedId)}
                      aria-label={t.removeFromPlaylist}
                      title={t.removeFromPlaylist}
                    >
                      ×
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    );
  }

  return (
    <main class="page-container">
      <div class="section-header">
        <h2 class="section-title">{t.playlistsTitle}</h2>
      </div>

      <form class="form-field create-playlist-form" onSubmit={handleCreate}>
        <label class="field-label" for="new-playlist-input">
          {t.playlistNameLabel}
        </label>
        <div class="inline-form">
          <input
            id="new-playlist-input"
            type="text"
            class="text-input"
            value={newName}
            onInput={(e) => setNewName(e.currentTarget.value)}
            placeholder={t.playlistNamePlaceholder}
            enterkeyhint="done"
          />
          <button type="submit" class="primary-btn compact" disabled={!newName.trim()}>
            {t.newPlaylist}
          </button>
        </div>
      </form>

      {playlists.length === 0 ? (
        <div class="empty-state">
          <p class="empty-title">{t.playlistsEmptyTitle}</p>
          <p class="empty-hint">{t.playlistsEmptyHint}</p>
        </div>
      ) : (
        <ul class="muzmur-list" role="list">
          {playlists.map((pl) => (
            <li key={pl.id}>
              <button
                type="button"
                class="muzmur-row"
                onClick={() => setSelectedId(pl.id)}
              >
                <div class="muzmur-row-main">
                  <span class="muzmur-title">{pl.name}</span>
                  <span class="muzmur-preview">
                    {t.playlistCount(pl.muzmurIds.length)}
                  </span>
                </div>
                <svg class="row-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
