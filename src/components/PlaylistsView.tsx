import { useMemo, useRef, useState } from "preact/hooks";
import type { Muzmur, MuzmurVersion, PlayerTrack, Playlist } from "../types";
import type { Strings } from "../i18n";
import { findVersionById, getVersions, toPlayerTrack } from "../utils/muzmur";
import { TopBar } from "./TopBar";
import { ActionSheet, type ActionSheetItem } from "./ActionSheet";
import { AlphaIndexRail, getAlphaGroupKey } from "./AlphaIndexRail";
import { PlaylistCover } from "./PlaylistCover";
import { useBackButton } from "../hooks/useBackButton";
import { confirmAction } from "./ConfirmDialog";
import { getSuggestedFeastPlaylist } from "../utils/ethiopianCalendar";

interface PlaylistsViewProps {
  t: Strings;
  playlists: Playlist[];
  muzmurs: Muzmur[];
  selectedPlaylistId: string | null;
  onSelectPlaylistId: (id: string | null) => void;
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
  selectedPlaylistId,
  onSelectPlaylistId,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onRemoveFromPlaylist,
  onReorderInPlaylist,
  onSelectMuzmur,
  onPlayAll,
}: PlaylistsViewProps) {
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [playlistTab, setPlaylistTab] = useState<"builtin" | "mine">("builtin");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [reorderMode, setReorderMode] = useState(false);
  const [detailMenuOpen, setDetailMenuOpen] = useState(false);
  const [rowMenuEntry, setRowMenuEntry] = useState<ResolvedPlaylistEntry | null>(null);

  useBackButton(reorderMode, () => setReorderMode(false), "playlist-reorder");
  useBackButton(
    Boolean(renamingId),
    () => {
      setRenamingId(null);
      setRenameValue("");
    },
    "playlist-rename"
  );

  // Pointer-based drag & reorder state (works on mobile touch & desktop mouse)
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const dragIndexRef = useRef<number | null>(null);
  const overIndexRef = useRef<number | null>(null);

  const selectedPlaylist = useMemo(
    () =>
      selectedPlaylistId
        ? playlists.find((p) => p.id === selectedPlaylistId) ?? null
        : null,
    [playlists, selectedPlaylistId]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, Playlist[]>();
    for (const pl of playlists) {
      if (!pl.parentId) continue;
      const list = map.get(pl.parentId) ?? [];
      list.push(pl);
      map.set(pl.parentId, list);
    }
    return map;
  }, [playlists]);

  const topLevelPlaylists = useMemo(
    () => playlists.filter((p) => !p.parentId),
    [playlists]
  );

  const builtInTopLevel = useMemo(
    () => topLevelPlaylists.filter((p) => p.builtIn),
    [topLevelPlaylists]
  );

  const userTopLevel = useMemo(
    () => topLevelPlaylists.filter((p) => !p.builtIn),
    [topLevelPlaylists]
  );

  const visibleTopLevel =
    playlistTab === "builtin" ? builtInTopLevel : userTopLevel;

  const feastSuggestion = useMemo(
    () => getSuggestedFeastPlaylist(playlists),
    [playlists]
  );

  const handleCreate = (e: Event) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreatePlaylist(newName);
    setNewName("");
    setCreateSheetOpen(false);
    setPlaylistTab("mine");
  };

  const handleRenameSubmit = (e: Event) => {
    e.preventDefault();
    if (!renamingId || !renameValue.trim()) return;
    onRenamePlaylist(renamingId, renameValue);
    setRenamingId(null);
    setRenameValue("");
  };

  const handleDelete = async (pl: Playlist) => {
    if (await confirmAction({ message: t.confirmDeletePlaylist(pl.name), confirmLabel: t.delete, danger: true })) {
      onDeletePlaylist(pl.id);
      if (selectedPlaylistId === pl.id) onSelectPlaylistId(null);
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
    const childPlaylists = childrenByParent.get(selectedPlaylist.id) ?? [];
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

    const detailMenuItems: ActionSheetItem[] = [];
    if (items.length > 1) {
      detailMenuItems.push({
        id: "reorder",
        label: t.reorder,
        icon: (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="3" y1="6" x2="21" y2="6" />
            <line x1="3" y1="12" x2="21" y2="12" />
            <line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        ),
        onClick: () => {
          setDetailMenuOpen(false);
          setReorderMode(true);
        },
      });
    }
    detailMenuItems.push({
      id: "rename",
      label: t.rename,
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      ),
      onClick: () => {
        setDetailMenuOpen(false);
        setRenamingId(selectedPlaylist.id);
        setRenameValue(selectedPlaylist.name);
      },
    });

    const detailDangerItems: ActionSheetItem[] = [
      {
        id: "delete",
        label: t.delete,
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
          setDetailMenuOpen(false);
          handleDelete(selectedPlaylist);
        },
      },
    ];

    return (
      <>
        <TopBar
          t={t}
          showBack={true}
          title={selectedPlaylist.name}
          onBack={() => {
            if (reorderMode) {
              setReorderMode(false);
              return;
            }
            if (renamingId) {
              setRenamingId(null);
              setRenameValue("");
              return;
            }
            onSelectPlaylistId(selectedPlaylist.parentId ?? null);
          }}
          rightActions={
            selectedPlaylist.builtIn ? undefined : reorderMode ? (
              <button
                type="button"
                class="primary-btn compact"
                onClick={() => setReorderMode(false)}
              >
                {t.done}
              </button>
            ) : (
              <button
                type="button"
                class="top-bar-icon-btn"
                onClick={() => setDetailMenuOpen(true)}
                aria-label={t.moreActions}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <circle cx="5" cy="12" r="2" />
                  <circle cx="12" cy="12" r="2" />
                  <circle cx="19" cy="12" r="2" />
                </svg>
              </button>
            )
          }
        />

        <main class="page-container">
          {renamingId === selectedPlaylist.id ? (
            <form class="inline-form rename-form" onSubmit={handleRenameSubmit}>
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
            <div class="playlist-detail-hero">
              <PlaylistCover
                cover={selectedPlaylist.cover}
                id={selectedPlaylist.id}
                size="lg"
                isFolder={childPlaylists.length > 0}
              />
              <div class="playlist-detail-hero-info">
                <span class="meta-note">
                  {childPlaylists.length > 0
                    ? `${childPlaylists.length} ንዑስ · ${t.playlistCount(items.length)}`
                    : t.playlistCount(items.length)}
                </span>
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

          {childPlaylists.length > 0 && (
            <section class="subplaylists-section">
              <ul class="muzmur-group-card" role="list">
                {childPlaylists.map((sub) => (
                  <li key={sub.id} class="muzmur-group-item">
                    <button
                      type="button"
                      class="muzmur-row playlist-row-with-cover"
                      onClick={() => onSelectPlaylistId(sub.id)}
                    >
                      <PlaylistCover cover={sub.cover} id={sub.id} size="sm" />
                      <div class="muzmur-row-main">
                        <span class="muzmur-title">{sub.name}</span>
                        <span class="muzmur-preview">
                          {t.playlistCount(sub.muzmurIds.length)}
                        </span>
                      </div>
                      <svg class="row-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M9 18l6-6-6-6" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {items.length === 0 && childPlaylists.length === 0 ? (
            <div class="empty-state">
              <p class="empty-hint">{t.playlistEmptyHint}</p>
            </div>
          ) : (() => {
            const plLetters: string[] = [];
            const plLetterIdx = new Map<string, number>();
            items.forEach((entry, i) => {
              const title =
                selectedPlaylist.builtIn || entry.storedId === entry.muzmur.id
                  ? entry.muzmur.title
                  : entry.version.title || entry.muzmur.title;
              const key = getAlphaGroupKey(title);
              if (!plLetterIdx.has(key)) {
                plLetterIdx.set(key, i);
                plLetters.push(key);
              }
            });
            const canShowPlRail =
              !reorderMode && items.length >= 30 && plLetters.length >= 3;

            return (
              <>
                <ul
                  class={`muzmur-group-card ${canShowPlRail ? "has-index-rail" : ""}`}
                  role="list"
                  ref={listRef}
                >
              {items.map((entry, idx) => {
                const { storedId, muzmur: m, version: v } = entry;
                const versions = getVersions(m);
                const versionCount = versions.length;
                const isGroupEntry = selectedPlaylist.builtIn || storedId === m.id;
                const hasAudio = isGroupEntry
                  ? versions.some((ver) => Boolean(ver.audio))
                  : Boolean(v.audio);
                const isDragging = dragIndex === idx;
                const isDropTarget =
                  dragIndex !== null && overIndex === idx && dragIndex !== idx;

                return (
                  <li
                    key={`${storedId}_${idx}`}
                    class={`muzmur-group-item playlist-item-row ${isDragging ? "dragging" : ""} ${isDropTarget ? "drop-target" : ""}`}
                  >
                    {reorderMode && (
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
                    )}
                    <button
                      type="button"
                      class="muzmur-row"
                      onClick={() =>
                        onSelectMuzmur(m, isGroupEntry ? undefined : v.id)
                      }
                    >
                      <div class="muzmur-row-main">
                        <span class="muzmur-title-line">
                          <span class="muzmur-title">
                            {isGroupEntry ? m.title : v.title || m.title}
                          </span>
                          {!isGroupEntry && versionCount > 1 && (
                            <span class="version-badge">{v.label}</span>
                          )}
                        </span>
                      </div>
                      {(hasAudio || (isGroupEntry && versionCount > 1)) && (
                        <div class="muzmur-row-badges" aria-hidden="true">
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
                          {isGroupEntry && versionCount > 1 && (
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
                      {reorderMode ? (
                        <div class="reorder-btn-group">
                          <button
                            type="button"
                            class="mini-icon-btn"
                            disabled={idx === 0}
                            onClick={() => onReorderInPlaylist(selectedPlaylist.id, idx, idx - 1)}
                            aria-label={t.moveUp}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            class="mini-icon-btn"
                            disabled={idx === items.length - 1}
                            onClick={() => onReorderInPlaylist(selectedPlaylist.id, idx, idx + 1)}
                            aria-label={t.moveDown}
                          >
                            ↓
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          class="row-more-btn"
                          onClick={() => setRowMenuEntry(entry)}
                          aria-label={`${t.moreActions}: ${v.title || m.title}`}
                        >
                          <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <circle cx="5" cy="12" r="2" />
                            <circle cx="12" cy="12" r="2" />
                            <circle cx="19" cy="12" r="2" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
                {canShowPlRail && (
                  <AlphaIndexRail
                    letters={plLetters}
                    onSelectLetter={(letter) => {
                      const idx = plLetterIdx.get(letter);
                      if (idx === undefined) return;
                      const el = listRef.current?.children[idx] as
                        | HTMLElement
                        | undefined;
                      if (el) {
                        const top =
                          el.getBoundingClientRect().top + window.scrollY - 72;
                        window.scrollTo({
                          top: Math.max(0, top),
                          behavior: "auto",
                        });
                      }
                    }}
                  />
                )}
              </>
            );
          })()}

          <ActionSheet
            isOpen={detailMenuOpen}
            title={selectedPlaylist.name}
            closeLabel={t.cancel}
            onClose={() => setDetailMenuOpen(false)}
            items={detailMenuItems}
            dangerItems={detailDangerItems}
          />

          <ActionSheet
            isOpen={Boolean(rowMenuEntry)}
            title={rowMenuEntry ? rowMenuEntry.version.title || rowMenuEntry.muzmur.title : ""}
            closeLabel={t.cancel}
            onClose={() => setRowMenuEntry(null)}
            items={
              rowMenuEntry
                ? [
                    {
                      id: "open",
                      label: t.openLyrics,
                      icon: (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      ),
                      onClick: () => {
                        const target = rowMenuEntry;
                        setRowMenuEntry(null);
                        onSelectMuzmur(target.muzmur, target.version.id);
                      },
                    },
                  ]
                : []
            }
            dangerItems={
              rowMenuEntry
                ? [
                    {
                      id: "remove",
                      label: t.removeFromPlaylist,
                      danger: true,
                      icon: (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        </svg>
                      ),
                      onClick: () => {
                        const target = rowMenuEntry;
                        setRowMenuEntry(null);
                        onRemoveFromPlaylist(selectedPlaylist.id, target.storedId);
                      },
                    },
                  ]
                : []
            }
          />
        </main>
      </>
    );
  }

  return (
    <main class="page-container">
      <div class="section-header">
        <h2 class="section-title">{t.playlistsTitle}</h2>
        <button
          type="button"
          class="primary-btn compact"
          onClick={() => setCreateSheetOpen(true)}
        >
          {t.newPlaylist}
        </button>
      </div>

      <div class="filter-segmented-track playlist-tabs-track" role="tablist" aria-label={t.playlistsTitle}>
        <button
          type="button"
          role="tab"
          aria-selected={playlistTab === "builtin"}
          class={`filter-segmented-btn ${playlistTab === "builtin" ? "active" : ""}`}
          onClick={() => setPlaylistTab("builtin")}
        >
          {t.playlistsTabBuiltIn} ({builtInTopLevel.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={playlistTab === "mine"}
          class={`filter-segmented-btn ${playlistTab === "mine" ? "active" : ""}`}
          onClick={() => setPlaylistTab("mine")}
        >
          {t.playlistsTabMine} ({userTopLevel.length})
        </button>
      </div>

      {playlistTab === "builtin" && feastSuggestion && (
        <button
          type="button"
          class="feast-banner"
          onClick={() => onSelectPlaylistId(feastSuggestion.playlist.id)}
        >
          <div class="feast-banner-meta">
            <span class="feast-banner-date">
              {feastSuggestion.ethDate.monthNameAm} {feastSuggestion.ethDate.day} ·{" "}
              {feastSuggestion.ethDate.monthNameEn} {feastSuggestion.ethDate.day}
            </span>
            <span class="feast-banner-title">{feastSuggestion.labelAm}</span>
            <span class="feast-banner-sub">{feastSuggestion.playlist.name}</span>
          </div>
          <svg
            class="row-chevron"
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
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
      )}

      {visibleTopLevel.length === 0 ? (
        <div class="empty-state">
          <p class="empty-title">{t.playlistsEmptyTitle}</p>
          <p class="empty-hint">{t.playlistsEmptyHint}</p>
        </div>
      ) : (
        <ul class="muzmur-group-card" role="list">
          {visibleTopLevel.map((pl) => {
            const subs = childrenByParent.get(pl.id) ?? [];
            const subSongCount = subs.reduce((sum, s) => sum + s.muzmurIds.length, 0);
            const totalCount = pl.muzmurIds.length + subSongCount;
            return (
              <li key={pl.id} class="muzmur-group-item">
                <button
                  type="button"
                  class="muzmur-row playlist-row-with-cover"
                  onClick={() => onSelectPlaylistId(pl.id)}
                >
                  <PlaylistCover
                    cover={pl.cover}
                    id={pl.id}
                    size="md"
                    isFolder={subs.length > 0}
                  />
                  <div class="muzmur-row-main">
                    <span class="muzmur-title">{pl.name}</span>
                    <span class="muzmur-preview">
                      {subs.length > 0
                        ? `${subs.length} ንዑስ · ${t.playlistCount(totalCount)}`
                        : t.playlistCount(pl.muzmurIds.length)}
                    </span>
                  </div>
                  <svg class="row-chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <ActionSheet
        isOpen={createSheetOpen}
        title={t.newPlaylist}
        closeLabel={t.cancel}
        onClose={() => setCreateSheetOpen(false)}
      >
        <form class="form-field create-playlist-sheet-form" onSubmit={handleCreate}>
          <label class="field-label" for="new-playlist-input">
            {t.playlistNameLabel}
          </label>
          <input
            id="new-playlist-input"
            type="text"
            class="text-input"
            value={newName}
            onInput={(e) => setNewName(e.currentTarget.value)}
            placeholder={t.playlistNamePlaceholder}
            enterkeyhint="done"
          />
          <button type="submit" class="primary-btn" disabled={!newName.trim()}>
            {t.create}
          </button>
        </form>
      </ActionSheet>
    </main>
  );
}
